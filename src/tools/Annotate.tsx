// Annotate & redact: highlight, boxes, ink, text, notes and signatures. Redaction burns boxes into the page
// pixels inside the PDF worker; afterwards the text layer is checked for any text that should be gone.
import { ArrowUpRight, Circle, EyeOff, Highlighter, ImagePlus, Link2, MessageSquare, Minus, Pen, PenLine, Pencil, Redo2, Search, Square, Strikethrough, Trash2, Type, Underline, Undo2, ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { residualCounts } from '../lib/analyzer';
import { PdfCanvas } from '../components/PdfView';
import { Button, Card, Dropzone, Field, Input, Modal, Segmented } from '../components/ui';
import { InlineJob, Page, loadPdfFile, outName } from '../components/Page';
import { openPdf, pageText, type PageText, type PdfDoc, type TextBox } from '../lib/pdfjs';
import { annotationId, validateLinkUrl, type AnnotationInfo, type AnnotationSpec } from '../lib/pdf/annotate';
import type { NormBox } from '../lib/pdf/raster-core';
import { errMessage } from '../lib/util';
import { useMeasuredWidth } from '../lib/media';
import { saveOutput } from '../lib/output';
import { toast } from '../store/app';
import { enqueue } from '../store/jobs';
import { cn } from '../utils/cn';

type Tool =
  | 'highlight'
  | 'underline'
  | 'strikethrough'
  | 'rect'
  | 'ellipse'
  | 'line'
  | 'arrow'
  | 'ink'
  | 'freetext'
  | 'comment'
  | 'link'
  | 'stamp'
  | 'redact'
  | 'sign'
  | 'textedit'
  | 'imageedit';

/** Tools that write a real annotation object into the PDF. */
const OBJECT_TOOL: Record<string, AnnotationSpec['type']> = {
  highlight: 'highlight',
  underline: 'underline',
  strikethrough: 'strikethrough',
  rect: 'rect',
  ellipse: 'ellipse',
  line: 'line',
  arrow: 'arrow',
  ink: 'ink',
  freetext: 'freetext',
  comment: 'comment',
  link: 'link',
  stamp: 'stamp',
  image: 'stamp',
};

const MARK_TOOLS = [
  ['highlight', 'Highlight', Highlighter],
  ['underline', 'Underline', Underline],
  ['strikethrough', 'Strikethrough', Strikethrough],
  ['ink', 'Draw', Pen],
  ['rect', 'Rectangle', Square],
  ['ellipse', 'Ellipse', Circle],
  ['line', 'Line', Minus],
  ['arrow', 'Arrow', ArrowUpRight],
] as const;

const OBJECT_TOOLS = [
  ['freetext', 'Text', Type],
  ['comment', 'Comment', MessageSquare],
  ['link', 'Link', Link2],
  ['stamp', 'Insert image', ImagePlus],
  ['sign', 'Signature', PenLine],
  ['redact', 'Redact', EyeOff],
] as const;

interface Annot {
  id: string;
  page: number; // 0-based
  type: Exclude<Tool, 'sign'> | 'image';
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  text?: string; // for redactions: the matched text, used by the verification step
  points?: number[];
  url?: string;
  author?: string;
  createdAt?: string;
  opacity?: number;
  strokeWidth?: number;
  sig?: { bytes: Uint8Array; url: string };
  stamp?: { bytes: Uint8Array; url: string; kind: 'png' | 'jpg'; aspect: number };
  /** True when the annotation already exists inside the open PDF. */
  loaded?: boolean;
}

const COLORS = ['#fde047', '#f97316', '#ef4444', '#22c55e', '#3b82f6', '#111827'];
const PATTERNS: Array<{ id: string; label: string; re: RegExp }> = [
  { id: 'email', label: 'Email addresses', re: /[\w.+-]+@[\w-]+\.[\w.-]+/gi },
  { id: 'phone', label: 'Phone numbers', re: /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?)?\d{3}[\s.-]\d{3,4}(?:[\s.-]\d{3,4})?/g },
  { id: 'card', label: 'Card numbers', re: /\b(?:\d[ -]?){13,19}\b/g },
  { id: 'ssn', label: 'SSN-style IDs', re: /\b\d{3}-\d{2}-\d{4}\b/g },
];

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

function SignaturePad({ onSave }: { onSave: (bytes: Uint8Array, url: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [mode, setMode] = useState<'draw' | 'type'>('draw');
  const [typed, setTyped] = useState('');

  const pos = (e: ReactPointerEvent<HTMLCanvasElement>): [number, number] => {
    const c = ref.current;
    if (!c) return [0, 0];
    const r = c.getBoundingClientRect();
    return [((e.clientX - r.left) * c.width) / r.width, ((e.clientY - r.top) * c.height) / r.height];
  };

  const save = (): void => {
    let canvas = ref.current;
    if (mode === 'type') {
      canvas = document.createElement('canvas');
      canvas.width = 800;
      canvas.height = 240;
      const cx = canvas.getContext('2d');
      if (cx) {
        cx.font = 'italic 120px "Brush Script MT", "Segoe Script", cursive';
        cx.fillStyle = '#111827';
        cx.textBaseline = 'middle';
        cx.fillText(typed, 20, 120);
      }
    }
    if (!canvas) return;
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      onSave(new Uint8Array(await blob.arrayBuffer()), URL.createObjectURL(blob));
    }, 'image/png');
  };

  return (
    <div className="space-y-3">
      <Segmented
        id="sig-mode"
        label="Signature method"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'draw', label: 'Draw' },
          { value: 'type', label: 'Type' },
        ]}
      />
      {mode === 'draw' ? (
        <canvas
          ref={ref}
          width={800}
          height={240}
          aria-label="Signature pad"
          className="w-full touch-none rounded-xl border border-line bg-white"
          onPointerDown={(e) => {
            drawing.current = true;
            const c = ref.current?.getContext('2d');
            if (!c) return;
            const [x, y] = pos(e);
            c.lineWidth = 4;
            c.lineCap = 'round';
            c.strokeStyle = '#111827';
            c.beginPath();
            c.moveTo(x, y);
          }}
          onPointerMove={(e) => {
            if (!drawing.current) return;
            const c = ref.current?.getContext('2d');
            if (!c) return;
            const [x, y] = pos(e);
            c.lineTo(x, y);
            c.stroke();
          }}
          onPointerUp={() => {
            drawing.current = false;
          }}
          onPointerLeave={() => {
            drawing.current = false;
          }}
        />
      ) : (
        <Input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Type your name" aria-label="Typed signature" className="h-12 text-lg" />
      )}
      <div className="flex justify-end gap-2">
        <Button
          variant="ghost"
          onClick={() => {
            const c = ref.current?.getContext('2d');
            if (c && ref.current) c.clearRect(0, 0, ref.current.width, ref.current.height);
            setTyped('');
          }}
        >
          Clear
        </Button>
        <Button variant="primary" onClick={save} disabled={mode === 'type' && !typed.trim()}>
          Use signature
        </Button>
      </div>
    </div>
  );
}

function infoToAnnot(info: AnnotationInfo): Annot | null {
  if (!info.editable || info.type === 'other') return null;
  return {
    id: info.id,
    page: info.page,
    type: info.type,
    x: info.x,
    y: info.y,
    w: info.w,
    h: info.h,
    color: info.color ?? '#fde047',
    text: info.text,
    url: info.url,
    author: info.author,
    createdAt: info.createdAt,
    opacity: info.opacity,
    strokeWidth: info.strokeWidth,
    points: info.points,
    loaded: true,
  };
}

export default function Annotate() {
  const [file, setFile] = useState<{ name: string; size: number; bytes: Uint8Array; doc: PdfDoc } | null>(null);
  const [page, setPage] = useState(0);
  const [ratio, setRatio] = useState(1.4);
  const [tool, setTool] = useState<Tool>('highlight');
  const [color, setColor] = useState(COLORS[0]);
  const [noteText, setNoteText] = useState('Note');
  const [hist, setHist] = useState<{ past: Annot[][]; present: Annot[]; future: Annot[][] }>({ past: [], present: [], future: [] });
  const [draft, setDraft] = useState<{ x0: number; y0: number; x1: number; y1: number; points: number[] } | null>(null);
  const [sig, setSig] = useState<{ bytes: Uint8Array; url: string } | null>(null);
  const [sigOpen, setSigOpen] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [patterns, setPatterns] = useState<string[]>(['email', 'phone']);
  const [customRe, setCustomRe] = useState('');
  const [jobId, setJobId] = useState<string | null>(null);
  const [foreign, setForeign] = useState<AnnotationInfo[]>([]);
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [author, setAuthor] = useState(() => {
    try {
      return localStorage.getItem('pdfcut.annotate.author') ?? 'PDFCut';
    } catch {
      return 'PDFCut';
    }
  });
  const [flattenOn, setFlattenOn] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');
  const [stamp, setStamp] = useState<{ bytes: Uint8Array; url: string; kind: 'png' | 'jpg'; aspect: number } | null>(null);
  const stampRef = useRef<HTMLInputElement>(null);
  const replaceRef = useRef<HTMLInputElement>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [pageTextBoxes, setPageTextBoxes] = useState<PageText | null>(null);
  const [textTarget, setTextTarget] = useState<{ box: TextBox; original: string; replacement: string } | null>(null);
  const [textEdited, setTextEdited] = useState(false);
  const imageBoxRef = useRef<NormBox | null>(null);
  const imageEditRef = useRef<HTMLInputElement>(null);
  const loadSeq = useRef(0);
  // The page is drawn at the width of the column it sits in, so it always fits the screen it is on.
  const [measureRef, measured] = useMeasuredWidth();
  const overlayRef = useRef<HTMLDivElement>(null);
  const annots = hist.present;
  const pageAnnots = annots.filter((a) => a.page === page);

  const commit = useCallback((next: Annot[]): void => {
    setHist((h) => ({ past: [...h.past.slice(-99), h.present], present: next, future: [] }));
  }, []);

  const undo = useCallback((): void => {
    setHist((h) => (h.past.length === 0 ? h : { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] }));
  }, []);
  const redo = useCallback((): void => {
    setHist((h) => (h.future.length === 0 ? h : { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) }));
  }, []);

  useEffect(() => {
    const onUndo = (): void => undo();
    const onRedo = (): void => redo();
    window.addEventListener('pdfcut:undo', onUndo);
    window.addEventListener('pdfcut:redo', onRedo);
    return () => {
      window.removeEventListener('pdfcut:undo', onUndo);
      window.removeEventListener('pdfcut:redo', onRedo);
    };
  }, [undo, redo]);

  useEffect(() => {
    if (!file) return;
    let alive = true;
    void file.doc.getPage(page + 1).then((p) => {
      const v = p.getViewport({ scale: 1 });
      if (alive) setRatio(v.height / v.width);
      p.cleanup();
    });
    return () => {
      alive = false;
    };
  }, [file, page]);

  useEffect(() => {
    if (!file || tool !== 'textedit') return;
    let alive = true;
    setPageTextBoxes(null);
    setTextTarget(null);
    void file.doc
      .getPage(page + 1)
      .then(async (p) => {
        const text = await pageText(p);
        p.cleanup();
        if (alive) setPageTextBoxes(text);
      })
      .catch((e: unknown) => {
        if (alive) toast({ kind: 'error', title: 'Could not read the text layer', message: errMessage(e) });
      });
    return () => {
      alive = false;
    };
  }, [file, page, tool]);

  const load = async (files: File[]): Promise<void> => {
    const f = files[0];
    if (!f) return;
    try {
      const { bytes, doc } = await loadPdfFile(f);
      setFile({ name: f.name, size: f.size, bytes, doc });
      setHist({ past: [], present: [], future: [] });
      setPage(0);
      setForeign([]);
      setRemovedIds([]);
      setTextEdited(false);
      const seq = ++loadSeq.current;
      const reader = enqueue(`Reading annotations in ${f.name}`, async (job) => job.work<AnnotationInfo[]>('annotate.read', { bytes }), { quiet: true });
      void reader.promise
        .then((infos) => {
          if (loadSeq.current !== seq) return;
          const editable = infos.map(infoToAnnot).filter((a): a is Annot => a !== null);
          setHist((h) => ({ past: [], present: [...editable, ...h.present], future: [] }));
          setForeign(infos.filter((i) => !i.editable));
        })
        .catch((e: unknown) => {
          if (e instanceof Error && e.name === 'AbortError') return;
          toast({ kind: 'error', title: 'Could not read the existing annotations', message: errMessage(e) });
        });
    } catch (e) {
      toast({ kind: 'error', title: 'Could not open this PDF', message: errMessage(e) });
    }
  };

  const pickStamp = async (picked: File | undefined): Promise<void> => {
    if (!picked) return;
    if (picked.type !== 'image/png' && picked.type !== 'image/jpeg') {
      toast({ kind: 'error', title: 'Unsupported image', message: 'Choose a PNG or JPEG image for the stamp.' });
      return;
    }
    const bytes = new Uint8Array(await picked.arrayBuffer());
    const url = URL.createObjectURL(picked);
    const aspect = await new Promise<number>((resolve) => {
      const image = new Image();
      image.onload = () => resolve(image.naturalWidth > 0 && image.naturalHeight > 0 ? image.naturalWidth / image.naturalHeight : 1);
      image.onerror = () => resolve(1);
      image.src = url;
    });
    setStamp({ bytes, url, kind: picked.type === 'image/png' ? 'png' : 'jpg', aspect });
    setTool('stamp');
  };

  const editTarget = annots.find((a) => a.id === editingId) ?? null;
  const startEdit = (a: Annot): void => {
    setEditingId(a.id);
    setEditText(a.text ?? '');
    setEditUrl(a.url ?? '');
  };
  const saveEdit = (): void => {
    if (!editTarget) return;
    if (editTarget.type === 'link' && !validateLinkUrl(editUrl)) {
      toast({ kind: 'error', title: 'Link needs a valid address', message: 'Use an https, http, mailto or tel link.' });
      return;
    }
    commit(
      annots.map((a) => {
        if (a.id !== editTarget.id) return a;
        if (a.type === 'link') return { ...a, url: editUrl.trim() };
        return { ...a, text: editText };
      }),
    );
    setEditingId(null);
    toast({ kind: 'success', title: 'Annotation updated', message: 'Apply & save to write the change into the PDF.' });
  };
  const replaceStampImage = async (picked: File | undefined): Promise<void> => {
    if (!picked || !editTarget) return;
    if (picked.type !== 'image/png' && picked.type !== 'image/jpeg') {
      toast({ kind: 'error', title: 'Unsupported image', message: 'Choose a PNG or JPEG image for the stamp.' });
      return;
    }
    const bytes = new Uint8Array(await picked.arrayBuffer());
    const url = URL.createObjectURL(picked);
    const aspect = await new Promise<number>((resolve) => {
      const image = new Image();
      image.onload = () => resolve(image.naturalWidth > 0 && image.naturalHeight > 0 ? image.naturalWidth / image.naturalHeight : 1);
      image.onerror = () => resolve(1);
      image.src = url;
    });
    const kind = picked.type === 'image/png' ? 'png' : 'jpg';
    commit(annots.map((a) => (a.id === editTarget.id ? { ...a, stamp: { bytes, url, kind, aspect } } : a)));
    toast({ kind: 'success', title: 'Image replaced', message: 'Apply & save to write the new image into the PDF.' });
  };

  const toNorm = (e: ReactPointerEvent): [number, number] => {
    const r = overlayRef.current?.getBoundingClientRect();
    if (!r) return [0, 0];
    return [clamp01((e.clientX - r.left) / r.width), clamp01((e.clientY - r.top) / r.height)];
  };

  const onDown = (e: ReactPointerEvent<HTMLDivElement>): void => {
    const [x, y] = toNorm(e);
    if (tool === 'textedit') {
      const hit = pageTextBoxes?.boxes
        .filter((b) => {
          const bx = b.x / pageTextBoxes.width;
          const by = (pageTextBoxes.height - (b.y + b.h)) / pageTextBoxes.height;
          return x >= bx && x <= bx + b.w / pageTextBoxes.width && y >= by && y <= by + b.h / pageTextBoxes.height;
        })
        .sort((a, b) => a.w * a.h - b.w * b.h)[0];
      if (!hit) {
        toast({ kind: 'info', title: 'Click directly on text', message: 'Choose a word or line highlighted on the page.' });
        return;
      }
      setTextTarget({ box: hit, original: hit.str, replacement: hit.str });
      return;
    }
    if (tool === 'sign') {
      if (!sig) {
        setSigOpen(true);
        return;
      }
      commit([...annots, { id: annotationId(), page, type: 'image', x, y, w: 0.24, h: 0.08, color, sig, opacity: 1, strokeWidth: 2 }]);
      return;
    }
    if (tool === 'stamp') {
      if (!stamp) {
        stampRef.current?.click();
        return;
      }
      const w = 0.25;
      const h = Math.min(0.6, Math.max(0.03, w / (stamp.aspect * ratio)));
      commit([...annots, { id: annotationId(), page, type: 'stamp', x, y, w, h, color, stamp, opacity: 1, strokeWidth: 2 }]);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraft({ x0: x, y0: y, x1: x, y1: y, points: [x, y] });
  };

  const onMove = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (!draft) return;
    const [x, y] = toNorm(e);
    setDraft({ ...draft, x1: x, y1: y, points: tool === 'ink' ? [...draft.points, x, y] : draft.points });
  };

  const onUp = (): void => {
    if (!draft) return;
    setDraft(null);
    const x = Math.min(draft.x0, draft.x1);
    const y = Math.min(draft.y0, draft.y1);
    const w = Math.abs(draft.x1 - draft.x0);
    const h = Math.abs(draft.y1 - draft.y0);
    const small = w < 0.01 && h < 0.01;
    if (tool === 'imageedit') {
      if (small) return;
      imageBoxRef.current = { x, y, w, h };
      imageEditRef.current?.click();
      return;
    }
    if (tool === 'ink') {
      if (draft.points.length < 4) return;
      const xs = draft.points.filter((_, i) => i % 2 === 0);
      const ys = draft.points.filter((_, i) => i % 2 === 1);
      const bx = Math.min(...xs);
      const by = Math.min(...ys);
      commit([...annots, { id: annotationId(), page, type: 'ink', x: bx, y: by, w: Math.max(...xs) - bx, h: Math.max(...ys) - by, color, points: draft.points, opacity: 1, strokeWidth: 2 }]);
      return;
    }
    if (tool === 'line' || tool === 'arrow') {
      if (Math.hypot(draft.x1 - draft.x0, draft.y1 - draft.y0) < 0.01) return;
      commit([
        ...annots,
        {
          id: annotationId(),
          page,
          type: tool,
          x,
          y,
          w,
          h,
          color,
          points: [draft.x0, draft.y0, draft.x1, draft.y1],
          opacity: 1,
          strokeWidth: 2,
        },
      ]);
      return;
    }
    if (small && (tool === 'freetext' || tool === 'comment' || tool === 'link')) {
      const defaults = tool === 'comment' ? { w: 0.045, h: 0.032 } : tool === 'link' ? { w: 0.2, h: 0.03 } : { w: 0.26, h: 0.055 };
      if (tool === 'link') {
        const url = linkUrl.trim();
        if (!validateLinkUrl(url)) {
          toast({ kind: 'error', title: 'Enter a web link', message: 'Links must start with https://, http://, mailto: or tel:.' });
          return;
        }
      }
      commit([
        ...annots,
        {
          id: annotationId(),
          page,
          type: tool,
          x: draft.x0,
          y: draft.y0,
          ...defaults,
          color,
          text: tool === 'link' ? undefined : noteText,
          url: tool === 'link' ? linkUrl.trim() : undefined,
          opacity: 1,
          strokeWidth: 2,
        },
      ]);
      return;
    }
    if (small) return;
    if (tool === 'link') {
      const url = linkUrl.trim();
      if (!validateLinkUrl(url)) {
        toast({ kind: 'error', title: 'Enter a web link', message: 'Links must start with https://, http://, mailto: or tel:.' });
        return;
      }
    }
    commit([
      ...annots,
      {
        id: annotationId(),
        page,
        type: tool as Annot['type'],
        x,
        y,
        w,
        h,
        color,
        text: tool === 'freetext' || tool === 'comment' ? noteText : undefined,
        url: tool === 'link' ? linkUrl.trim() : undefined,
        opacity: tool === 'highlight' ? 0.35 : 1,
        strokeWidth: 2,
      },
    ]);
  };

  const replaceImage = async (picked: File | undefined): Promise<void> => {
    const box = imageBoxRef.current;
    if (!picked || !file || !box) return;
    if (picked.type !== 'image/png' && picked.type !== 'image/jpeg') {
      toast({ kind: 'error', title: 'Unsupported image', message: 'Choose a PNG or JPEG image.' });
      return;
    }
    if (pageAnnots.length > 0 || foreign.some((f) => f.page === page)) {
      toast({
        kind: 'error',
        title: 'Apply annotations on this page first',
        message: 'Rebuilding a page replaces its annotations. Apply & save, then reopen the file to replace its images.',
      });
      return;
    }
    const pageNo = page;
    const imgBytes = new Uint8Array(await picked.arrayBuffer());
    const kind = picked.type === 'image/png' ? ('png' as const) : ('jpg' as const);
    const j = enqueue(`Replace image on page ${pageNo + 1}`, async (job) => {
      job.report(0.1, 'Rebuilding the page image');
      return job.work<Uint8Array>('raster.replaceImage', { bytes: file.bytes, edits: [{ page: pageNo, box, bytes: imgBytes, kind }] });
    });
    setJobId(j.id);
    j.promise
      .then(async (out) => {
        const doc = await openPdf(out);
        setFile({ name: file.name, size: out.byteLength, bytes: out, doc });
        imageBoxRef.current = null;
        setRemovedIds([]);
        setTextEdited(true);
        toast({ kind: 'success', title: 'Image replaced', message: 'Click Apply & save to export the PDF.' });
      })
      .catch((e: unknown) => {
        if (!(e instanceof Error && e.name === 'AbortError')) {
          toast({ kind: 'error', title: 'Could not replace the image', message: errMessage(e) });
        }
      });
  };

  const replaceText = (): void => {
    if (!file || !textTarget || !pageTextBoxes) return;
    if (pageAnnots.length > 0 || foreign.some((f) => f.page === page)) {
      toast({
        kind: 'error',
        title: 'Apply annotations on this page first',
        message: 'Rebuilding a page replaces its annotations. Apply & save, then reopen the file to edit its text.',
      });
      return;
    }
    if (textTarget.replacement === textTarget.original) {
      toast({ kind: 'info', title: 'No change', message: 'Type different text before replacing.' });
      return;
    }
    const target = textTarget;
    const pageNo = page;
    const t = pageTextBoxes;
    const j = enqueue(`Replace text on page ${pageNo + 1}`, async (job) => {
      job.report(0.1, 'Rebuilding the page text');
      return job.work<Uint8Array>('raster.replace', {
        bytes: file.bytes,
        edits: [
          {
            page: pageNo,
            boxes: [
              {
                x: target.box.x / t.width,
                y: (t.height - (target.box.y + target.box.h)) / t.height,
                w: target.box.w / t.width,
                h: target.box.h / t.height,
                text: target.replacement,
              },
            ],
          },
        ],
      });
    });
    setJobId(j.id);
    j.promise
      .then(async (out) => {
        const doc = await openPdf(out);
        setFile({ name: file.name, size: out.byteLength, bytes: out, doc });
        setPageTextBoxes(null);
        setTextTarget(null);
        setRemovedIds([]);
        setTextEdited(true);
        toast({
          kind: 'success',
          title: 'Text replaced',
          message: 'The page was rebuilt as a 2× image so the old text is gone. Click Apply & save to export.',
        });
      })
      .catch((e: unknown) => {
        if (!(e instanceof Error && e.name === 'AbortError')) {
          toast({ kind: 'error', title: 'Could not replace the text', message: errMessage(e) });
        }
      });
  };

  const findAndRedact = async (): Promise<void> => {
    if (!file) return;
    const list = PATTERNS.filter((p) => patterns.includes(p.id)).map((p) => p.re);
    if (customRe.trim()) {
      try {
        list.push(new RegExp(customRe, 'gi'));
      } catch {
        toast({ kind: 'error', title: 'Invalid custom pattern' });
        return;
      }
    }
    if (list.length === 0) return;
    const found: Annot[] = [];
    for (let p = 1; p <= file.doc.numPages; p++) {
      const pg = await file.doc.getPage(p);
      const t = await pageText(pg);
      pg.cleanup();
      for (const b of t.boxes) {
        for (const re of list) {
          re.lastIndex = 0;
          let m: RegExpExecArray | null;
          while ((m = re.exec(b.str)) !== null) {
            const len = b.str.length || 1;
            found.push({
              id: annotationId(),
              page: p - 1,
              type: 'redact',
              text: m[0],
              x: b.x / t.width + (b.w / t.width) * (m.index / len),
              y: (t.height - (b.y + b.h)) / t.height,
              w: (b.w / t.width) * (m[0].length / len),
              h: b.h / t.height,
              color: '#000000',
            });
            if (m[0].length === 0) re.lastIndex++;
          }
        }
      }
    }
    if (found.length === 0) {
      toast({ kind: 'info', title: 'Nothing matched', message: 'No text matched the selected patterns.' });
      return;
    }
    commit([...annots, ...found]);
    toast({ kind: 'success', title: `${found.length} match${found.length === 1 ? '' : 'es'} marked for redaction`, message: 'Apply to remove them permanently.' });
  };

  const apply = (): void => {
    if (!file || (annots.length === 0 && removedIds.length === 0 && !textEdited)) return;
    const { bytes, name } = file;
    const snapshot = annots;
    const redactedPages = new Set(snapshot.filter((a) => a.type === 'redact').map((a) => a.page));
    const doomed = foreign.filter((f) => redactedPages.has(f.page));
    if (doomed.length > 0) {
      setPage(doomed[0].page);
      toast({
        kind: 'error',
        title: 'Redaction would remove existing annotations',
        message: `Page ${doomed[0].page + 1} has ${doomed.length} annotation(s) from another tool. Redaction rebuilds the page, so PDFCut stops here instead of deleting them silently. Save annotations first, or redact a different page.`,
        duration: 12000,
      });
      return;
    }
    const invalidLink = snapshot.find((a) => a.type === 'link' && !validateLinkUrl(a.url ?? ''));
    if (invalidLink) {
      setPage(invalidLink.page);
      toast({ kind: 'error', title: 'Enter a web link', message: 'Links must start with https://, http://, mailto: or tel:.' });
      return;
    }
    const j = enqueue(`Annotate ${name}`, async (job) => {
      const redactions: Record<number, NormBox[]> = {};
      for (const a of snapshot) {
        if (a.type !== 'redact') continue;
        (redactions[a.page] ??= []).push({ x: a.x, y: a.y, w: a.w, h: a.h });
      }
      let base = bytes;
      if (Object.keys(redactions).length > 0) {
        job.report(0.05, 'Burning redactions into the page pixels');
        base = await job.work<Uint8Array>('raster.redact', { bytes, pages: redactions });
      }
      if (snapshot.length === 0 && removedIds.length === 0) {
        return { out: base, needles: [], manual: 0 };
      }
      const payload: AnnotationSpec[] = snapshot
        .filter((a) => a.type !== 'redact')
        .map((a) => ({
          id: a.id,
          page: a.page,
          type: OBJECT_TOOL[a.type] ?? 'rect',
          x: a.x,
          y: a.y,
          w: a.w,
          h: a.h,
          color: a.color,
          opacity: a.opacity ?? 1,
          strokeWidth: a.strokeWidth ?? 2,
          text: a.type === 'freetext' || a.type === 'comment' ? a.text : undefined,
          url: a.type === 'link' ? a.url : undefined,
          points: a.points,
          author: a.author ?? (author.trim() || 'PDFCut'),
          createdAt: a.createdAt ?? new Date().toISOString(),
          image: a.type === 'image' && a.sig ? { bytes: a.sig.bytes, kind: 'png' as const } : a.type === 'stamp' && a.stamp ? { bytes: a.stamp.bytes, kind: a.stamp.kind } : undefined,
        }));
      job.report(0.9, flattenOn ? 'Flattening annotations into the page' : 'Writing annotation objects');
      const out = await job.work<Uint8Array>(flattenOn ? 'annotate.flatten' : 'annotate.write', {
        bytes: base,
        annots: payload,
        options: { author: author.trim() || 'PDFCut', createdAt: new Date(), removeIds: removedIds },
      });
      const needles = snapshot.filter((a) => a.type === 'redact' && a.text).map((a) => a.text as string);
      return { out, needles, manual: snapshot.filter((a) => a.type === 'redact' && !a.text).length };
    });
    setJobId(j.id);
    j.promise
      .then(async ({ out, needles, manual }) => {
        void saveOutput(out, outName(name, '-annotated'));
        setTextEdited(false);
        if (needles.length === 0) {
          toast({ kind: 'success', title: 'Saved as a new file', message: outName(name, '-annotated') });
          return;
        }
        const left = (await residualCounts(out, needles, false)).reduce((s, n) => s + n, 0);
        const note = left === 0
          ? `Verified: none of the ${needles.length} redacted string(s) remain in the text layer.${manual ? ' Manual boxes were not text-checked.' : ''}`
          : `Warning: ${left} match(es) still found in the text layer.`;
        toast({ kind: left === 0 ? 'success' : 'error', title: 'Redaction check', message: note, duration: 9000 });
      })
      .catch((e: unknown) => {
        if (!(e instanceof Error && e.name === 'AbortError')) toast({ kind: 'error', title: 'Could not apply annotations', message: errMessage(e) });
      });
  };

  if (!file) {
    return (
      <Page title="Annotate & redact" desc="Highlight, draw, sign, add notes and permanently redact." icon={<PenLine className="h-5 w-5" />}>
        <Dropzone accept="application/pdf,.pdf" title="Drop a PDF to annotate" onFiles={(f) => void load(f)} icon={<PenLine className="h-7 w-7" />} />
      </Page>
    );
  }

  const renderAnnot = (a: Annot): ReactNode => {
    const box = { left: `${a.x * 100}%`, top: `${a.y * 100}%`, width: `${a.w * 100}%`, height: `${a.h * 100}%` };
    if (a.type === 'ink' && a.points) {
      return (
        <svg key={a.id} className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
          <polyline points={a.points.join(' ')} fill="none" stroke={a.color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
      );
    }
    if ((a.type === 'line' || a.type === 'arrow') && a.points && a.points.length >= 4) {
      const marker = `arrowhead-${a.id}`;
      return (
        <svg key={a.id} className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
          {a.type === 'arrow' && (
            <defs>
              <marker id={marker} markerWidth="0.04" markerHeight="0.04" refX="0.038" refY="0.02" orient="auto" markerUnits="userSpaceOnUse">
                <path d="M0,0 L0.04,0.02 L0,0.04 z" fill={a.color} />
              </marker>
            </defs>
          )}
          <line
            x1={a.points[0]}
            y1={a.points[1]}
            x2={a.points[2]}
            y2={a.points[3]}
            stroke={a.color}
            strokeWidth={2}
            vectorEffect="non-scaling-stroke"
            markerEnd={a.type === 'arrow' ? `url(#${marker})` : undefined}
          />
        </svg>
      );
    }
    if (a.type === 'image' && a.sig) {
      return <img key={a.id} src={a.sig.url} alt="Signature" className="pointer-events-none absolute" style={box} />;
    }
    if (a.type === 'stamp' && a.stamp) {
      return <img key={a.id} src={a.stamp.url} alt="Inserted image" className="pointer-events-none absolute" style={box} />;
    }
    if (a.type === 'comment') {
      return (
        <div key={a.id} title={a.text} className="pointer-events-none absolute flex items-center justify-center rounded-sm border border-yellow-400 bg-yellow-200 shadow" style={box}>
          <MessageSquare className="h-3/5 w-3/5 text-yellow-700" />
        </div>
      );
    }
    if (a.type === 'link') {
      return <div key={a.id} title={a.url} className="pointer-events-none absolute rounded-sm border border-dashed border-sky-500 bg-sky-400/10" style={box} />;
    }
    if (a.type === 'freetext') {
      return (
        <div key={a.id} title={a.text} className="pointer-events-none absolute overflow-hidden text-[11px] leading-tight" style={box}>
          <span style={{ color: a.color }}>{a.text}</span>
        </div>
      );
    }
    return (
      <div
        key={a.id}
        title={a.type === 'redact' ? a.text ?? 'Redaction' : undefined}
        className={cn(
          'pointer-events-none absolute flex items-start overflow-hidden text-xs',
          a.type === 'highlight' && 'mix-blend-multiply',
          a.type === 'rect' && 'border-2',
          a.type === 'ellipse' && 'rounded-full border-2',
          a.type === 'underline' && 'border-b-2',
          a.type === 'redact' && 'border border-dashed border-red-500 bg-black/80',
        )}
        style={{
          ...box,
          background: a.type === 'highlight' ? a.color + '66' : undefined,
          borderColor: a.type === 'rect' || a.type === 'ellipse' || a.type === 'underline' ? a.color : undefined,
        }}
      >
        {a.type === 'strikethrough' && <span className="absolute left-0 right-0 top-1/2 border-t-2" style={{ borderColor: a.color }} />}
      </div>
    );
  };

  const drawn = draft && tool !== 'sign' ? { x: Math.min(draft.x0, draft.x1), y: Math.min(draft.y0, draft.y1), w: Math.abs(draft.x1 - draft.x0), h: Math.abs(draft.y1 - draft.y0) } : null;
  const width = Math.min(860, measured);
  const pageHeight = width * ratio;

  return (
    <Page
      title="Annotate & redact"
      desc={`${file.name} · page ${page + 1} of ${file.doc.numPages}`}
      icon={<PenLine className="h-5 w-5" />}
      actions={
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" icon={<Undo2 className="h-4 w-4" />} onClick={undo} disabled={hist.past.length === 0}>
            Undo
          </Button>
          <Button size="sm" variant="ghost" icon={<Redo2 className="h-4 w-4" />} onClick={redo} disabled={hist.future.length === 0}>
            Redo
          </Button>
          <Button size="sm" variant="primary" onClick={apply} disabled={annots.length === 0 && removedIds.length === 0 && !textEdited}>
            Apply & save
          </Button>
        </div>
      }
    >
      <div className="grid gap-5 xl:grid-cols-[1fr_300px]">
        <div className="min-w-0 space-y-3">
          <Card className="flex flex-wrap items-center gap-2 py-2">
            <Button size="sm" variant="ghost" aria-label="Previous page" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} icon={<ChevronLeft className="h-4 w-4" />} />
            <span className="text-sm tabular-nums">
              {page + 1} / {file.doc.numPages}
            </span>
            <Button size="sm" variant="ghost" aria-label="Next page" onClick={() => setPage((p) => Math.min(file.doc.numPages - 1, p + 1))} disabled={page >= file.doc.numPages - 1} icon={<ChevronRight className="h-4 w-4" />} />
            <span className="mx-2 h-5 w-px bg-line" aria-hidden="true" />
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Colour ${c}`}
                aria-pressed={color === c}
                onClick={() => setColor(c)}
                className={cn('h-6 w-6 rounded-full border border-line', color === c && 'ring-2 ring-accent ring-offset-2 ring-offset-surface')}
                style={{ background: c }}
              />
            ))}
          </Card>
          <div className="glass overflow-auto rounded-card p-2 sm:p-4">
            <div ref={measureRef} className="mx-auto w-full max-w-[860px]">
            {width > 0 && (
              <div className="relative mx-auto touch-none select-none" style={{ width, height: pageHeight }}>
                <PdfCanvas doc={file.doc} pageNo={page + 1} width={width} height={pageHeight} showAnnotations={false} />
                {foreign
                  .filter((f) => f.page === page)
                  .map((f) => (
                    <div
                      key={f.id}
                      title={`${f.subtype}${f.author ? ` · ${f.author}` : ''}${f.text ? `: ${f.text}` : ''} (read-only)`}
                      className="pointer-events-none absolute border border-dashed border-slate-400/80 bg-slate-400/10"
                      style={{ left: `${f.x * 100}%`, top: `${f.y * 100}%`, width: `${f.w * 100}%`, height: `${f.h * 100}%` }}
                    />
                  ))}
                {tool === 'textedit' && pageTextBoxes?.boxes.map((b, i) => (
                  <div
                    key={`textbox-${i}`}
                    className="pointer-events-none absolute border border-dashed border-sky-400/60 bg-sky-400/5"
                    style={{
                      left: `${(b.x / pageTextBoxes.width) * 100}%`,
                      top: `${((pageTextBoxes.height - (b.y + b.h)) / pageTextBoxes.height) * 100}%`,
                      width: `${(b.w / pageTextBoxes.width) * 100}%`,
                      height: `${(b.h / pageTextBoxes.height) * 100}%`,
                    }}
                  />
                ))}
                {textTarget && pageTextBoxes && (
                  <div
                    className="pointer-events-none absolute border-2 border-sky-500"
                    style={{
                      left: `${(textTarget.box.x / pageTextBoxes.width) * 100}%`,
                      top: `${((pageTextBoxes.height - (textTarget.box.y + textTarget.box.h)) / pageTextBoxes.height) * 100}%`,
                      width: `${(textTarget.box.w / pageTextBoxes.width) * 100}%`,
                      height: `${(textTarget.box.h / pageTextBoxes.height) * 100}%`,
                    }}
                  />
                )}
                {pageAnnots.map(renderAnnot)}
              {drawn && (
                <div
                  className="pointer-events-none absolute border-2 border-dashed"
                  style={{ left: `${drawn.x * 100}%`, top: `${drawn.y * 100}%`, width: `${drawn.w * 100}%`, height: `${drawn.h * 100}%`, borderColor: tool === 'redact' ? '#ef4444' : color }}
                />
              )}
              {draft && tool === 'ink' && (
                <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 1 1" preserveAspectRatio="none">
                  <polyline points={draft.points.join(' ')} fill="none" stroke={color} strokeWidth={3} vectorEffect="non-scaling-stroke" />
                </svg>
              )}
              <div
                ref={overlayRef}
                className="absolute inset-0 cursor-crosshair"
                onPointerDown={onDown}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerCancel={() => setDraft(null)}
                role="application"
                aria-label="Annotation canvas"
              />
            </div>
            )}
            </div>
          </div>
          <p className="text-xs text-muted">
            Drag to draw. Tap to place text, comments and stamps. Annotations are written as real PDF objects, so Acrobat and other viewers can edit them; turn on flattening to burn them into the page. Redaction burns the boxes into the page pixels. Find-and-redact matches are checked against the text layer after saving; manual boxes are not text-checked.
          </p>
          <InlineJob jobId={jobId} />
        </div>

        <div className="min-w-0 space-y-4">
          <Card className="space-y-3">
            <div className="text-sm font-semibold">Tool</div>
            <div className="grid grid-cols-2 gap-2">
              {MARK_TOOLS.map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={tool === id}
                  onClick={() => setTool(id)}
                  className={cn('btn btn-sm justify-start', tool === id ? 'btn-primary' : 'btn-secondary')}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              ))}
            </div>
            <div className="pt-1 text-xs font-semibold uppercase tracking-wide text-muted">Text & objects</div>
            <div className="grid grid-cols-2 gap-2">
              {OBJECT_TOOLS.map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={tool === id}
                  onClick={() => {
                    if (id === 'sign' && !sig) {
                      setSigOpen(true);
                      return;
                    }
                    if (id === 'stamp' && !stamp) {
                      stampRef.current?.click();
                      return;
                    }
                    setTool(id);
                  }}
                  className={cn('btn btn-sm justify-start', tool === id ? 'btn-primary' : 'btn-secondary')}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-pressed={tool === 'textedit'}
              onClick={() => setTool('textedit')}
              className={cn('btn btn-sm w-full justify-start', tool === 'textedit' ? 'btn-primary' : 'btn-secondary')}
            >
              <Pencil className="h-4 w-4" />
              Edit existing text
            </button>
            {tool === 'textedit' && (
              <p className="text-xs text-muted">
                Click a word or line on the page, type the replacement, then apply. The edited page becomes a 2× image; other pages stay vector.
              </p>
            )}
            <button
              type="button"
              aria-pressed={tool === 'imageedit'}
              onClick={() => setTool('imageedit')}
              className={cn('btn btn-sm w-full justify-start', tool === 'imageedit' ? 'btn-primary' : 'btn-secondary')}
            >
              <ImagePlus className="h-4 w-4" />
              Replace existing image
            </button>
            {tool === 'imageedit' && (
              <p className="text-xs text-muted">
                Drag a box around an image already on the page, then choose the replacement. The page is rebuilt at 2× resolution, so links and form fields on that page are flattened. This cannot be undone inside PDFCut; keep a copy of the original.
              </p>
            )}
            <input
              ref={imageEditRef}
              type="file"
              accept="image/png,image/jpeg"
              className="hidden"
              aria-label="Choose a replacement image"
              onChange={(e) => {
                void replaceImage(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            {(tool === 'freetext' || tool === 'comment') && (
              <Field label={tool === 'comment' ? 'Comment' : 'Text'} hint={tool === 'comment' ? 'Stored as the annotation contents.' : 'Text is drawn inside the box.'}>
                <Input value={noteText} onChange={(e) => setNoteText(e.target.value)} />
              </Field>
            )}
            {tool === 'link' && (
              <Field label="Link address" hint="External web, mail or phone links only.">
                <Input
                  value={linkUrl}
                  onChange={(e) => {
                    setLinkUrl(e.target.value);
                    if (validateLinkUrl(e.target.value)) setLinkUrl(e.target.value.trim());
                  }}
                  placeholder="https://example.com"
                  inputMode="url"
                />
              </Field>
            )}
            <Field label="Author" hint="Embedded in the annotation; defaults to PDFCut.">
              <Input
                value={author}
                maxLength={120}
                onChange={(e) => {
                  setAuthor(e.target.value);
                  try {
                    localStorage.setItem('pdfcut.annotate.author', e.target.value);
                  } catch {
                    // Storage can be unavailable in private windows; the default is still used.
                  }
                }}
              />
            </Field>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-0.5" checked={flattenOn} onChange={(e) => setFlattenOn(e.target.checked)} />
              <span>
                Flatten marks into the page
                <span className="block text-xs text-muted">Off by default: annotations stay editable. Links and comments remain objects even when flattened.</span>
              </span>
            </label>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="ghost" onClick={() => setSigOpen(true)}>
                {sig ? 'Change signature' : 'Create signature'}
              </Button>
              <Button size="sm" variant="ghost" icon={<ImagePlus className="h-4 w-4" />} onClick={() => stampRef.current?.click()}>
                {stamp ? 'Change stamp' : 'Choose stamp image'}
              </Button>
            </div>
            <input
              ref={stampRef}
              type="file"
              accept="image/png,image/jpeg"
              className="hidden"
              aria-label="Choose a stamp image"
              onChange={(e) => {
                void pickStamp(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">Find & redact</span>
              <Button size="sm" variant="ghost" onClick={() => setFindOpen((v) => !v)}>
                {findOpen ? 'Hide' : 'Show'}
              </Button>
            </div>
            {findOpen && (
              <div className="space-y-3">
                {PATTERNS.map((p) => (
                  <label key={p.id} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={patterns.includes(p.id)} onChange={(e) => setPatterns((prev) => (e.target.checked ? [...prev, p.id] : prev.filter((x) => x !== p.id)))} />
                    {p.label}
                  </label>
                ))}
                <Field label="Custom regular expression" hint="Case-insensitive, e.g. ACME-\d{6}">
                  <Input value={customRe} onChange={(e) => setCustomRe(e.target.value)} />
                </Field>
                <Button size="sm" icon={<Search className="h-4 w-4" />} onClick={() => void findAndRedact()}>
                  Find across all pages
                </Button>
              </div>
            )}
          </Card>

          <Card className="space-y-2">
            <div className="text-sm font-semibold">On this page ({pageAnnots.length})</div>
            {pageAnnots.length === 0 && <p className="text-xs text-muted">Nothing yet on this page.</p>}
            <ul className="max-h-60 space-y-1.5 overflow-auto">
              {pageAnnots.map((a) => (
                <li key={a.id} className="flex items-center gap-2 rounded-lg bg-line/30 px-2 py-1.5 text-xs">
                  <span className="w-16 shrink-0 font-medium capitalize">{a.type === 'image' || a.type === 'stamp' ? 'stamp' : a.type}</span>
                  <span className="min-w-0 flex-1 truncate text-muted">
                    {a.text || a.url || ''}
                    {a.loaded && <span className="ml-1 rounded bg-line/60 px-1 text-[10px] uppercase tracking-wide">saved</span>}
                  </span>
                  {(['freetext', 'comment', 'link', 'stamp'] as const).includes(a.type as 'freetext') && (
                    <button
                      type="button"
                      aria-label={`Edit ${a.type}`}
                      className="btn btn-ghost btn-sm h-6 w-6 p-0"
                      onClick={() => startEdit(a)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="Delete annotation"
                    className="btn btn-ghost btn-sm h-6 w-6 p-0"
                    onClick={() => {
                      commit(annots.filter((x) => x.id !== a.id));
                      if (a.loaded) setRemovedIds((ids) => [...new Set([...ids, a.id])]);
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </Card>

          {textTarget && (
            <Card className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">Edit text on page {page + 1}</span>
                <Button size="sm" variant="ghost" onClick={() => setTextTarget(null)}>
                  Cancel
                </Button>
              </div>
              <p className="break-words rounded-lg bg-line/30 px-2 py-1.5 text-xs text-muted">
                <span className="font-medium text-ink">Original:</span> {textTarget.original}
              </p>
              <Field label="Replacement" hint="Drawn in Helvetica and fitted to the original box.">
                <Input value={textTarget.replacement} onChange={(e) => setTextTarget({ ...textTarget, replacement: e.target.value })} autoFocus />
              </Field>
              <p className="text-xs text-muted">
                The page is rebuilt at 2× resolution so the original characters are removed from the file. Links, form
                fields and other interactive objects on that page are flattened too. This rebuild cannot be undone
                inside PDFCut, so keep a copy of the original. Apply & save when done.
              </p>
              <Button size="sm" variant="primary" onClick={replaceText} disabled={pageAnnots.length > 0 || foreign.some((f) => f.page === page)}>
                Replace text
              </Button>
            </Card>
          )}

          {editTarget && (
            <Card className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">Edit {editTarget.type === 'stamp' ? 'image' : editTarget.type}</span>
                <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                  Cancel
                </Button>
              </div>
              {(editTarget.type === 'freetext' || editTarget.type === 'comment') && (
                <Field label={editTarget.type === 'comment' ? 'Comment' : 'Text'} hint="Apply & save writes the new text into the PDF.">
                  <Input value={editText} onChange={(e) => setEditText(e.target.value)} autoFocus />
                </Field>
              )}
              {editTarget.type === 'link' && (
                <Field label="Link address" hint="External web, mail or phone links only.">
                  <Input value={editUrl} onChange={(e) => setEditUrl(e.target.value)} inputMode="url" autoFocus />
                </Field>
              )}
              {editTarget.type === 'stamp' && (
                <div className="space-y-2">
                  <p className="text-xs text-muted">Replace the image; the stamp keeps its position and size.</p>
                  <Button size="sm" variant="secondary" icon={<ImagePlus className="h-4 w-4" />} onClick={() => replaceRef.current?.click()}>
                    Choose replacement image
                  </Button>
                  <input
                    ref={replaceRef}
                    type="file"
                    accept="image/png,image/jpeg"
                    className="hidden"
                    aria-label="Choose a replacement stamp image"
                    onChange={(e) => {
                      void replaceStampImage(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </div>
              )}
              <div className="flex gap-2">
                <Button size="sm" variant="primary" onClick={saveEdit} disabled={editTarget.type === 'stamp'}>
                  Save changes
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                  Done
                </Button>
              </div>
            </Card>
          )}

          <Card className="space-y-2">
            <div className="text-sm font-semibold">Existing in this PDF ({foreign.length})</div>
            <p className="text-xs text-muted">Annotations from other tools are preserved exactly and are read-only here.</p>
            {foreign.length === 0 ? (
              <p className="text-xs text-muted">No third-party annotations found.</p>
            ) : (
              <ul className="max-h-52 space-y-1.5 overflow-auto">
                {foreign.map((f) => (
                  <li key={f.id} className="flex items-start gap-2 rounded-lg bg-line/30 px-2 py-1.5 text-xs">
                    <span className="w-16 shrink-0 font-medium capitalize">{f.type === 'other' ? f.subtype : f.type}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-muted">{f.text || f.url || '—'}</span>
                      <span className="block truncate text-[10px] text-muted">
                        {f.author ? `${f.author}, ` : ''}page {f.page + 1} · read-only
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <Modal open={sigOpen} onClose={() => setSigOpen(false)} title="Signature">
        <SignaturePad
          onSave={(bytes, url) => {
            setSig({ bytes, url });
            setSigOpen(false);
            setTool('sign');
          }}
        />
      </Modal>
    </Page>
  );
}
