import { useEffect, useRef, useState } from 'react';
import { Pencil } from 'lucide-react';
import { Page, readFileBytes, outName } from '../components/Page';
import { PdfCanvas } from '../components/PdfView';
import { openPdf, type PdfDoc } from '../lib/pdfjs';
import { saveOutput } from '../lib/output';
import type { LayoutEdit } from '../lib/objects/layout';
import type { Request } from '../lib/objects/editor.worker';
import type { Item, Box } from '../lib/objects/native';

type Stage = { bytes: Uint8Array; items: Item[]; count: number; page: number };
type History = { past: Uint8Array[]; future: Uint8Array[] };
const HISTORY_LIMIT = 20;
const empty = (): History => ({ past: [], future: [] });
const initialBox = { x: 40, y: 80, w: 160, h: 60 };
async function asPng(file: File) {
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw Error('Image conversion unavailable.');
    ctx.drawImage(bitmap, 0, 0);
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(Error('Image conversion failed.'))), 'image/png'),
    );
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    bitmap.close();
  }
}
export default function ObjectEditor() {
  const worker = useRef<Worker | null>(null),
    locked = useRef(false);
  const [stage, setStage] = useState<Stage | null>(null),
    [doc, setDoc] = useState<PdfDoc | null>(null);
  const [ratio, setRatio] = useState(1.3),
    [name, setName] = useState('document.pdf');
  const [history, setHistory] = useState<History>(empty),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const [selected, setSelected] = useState<Item | null>(null),
    [box, setBox] = useState<Box>(initialBox);
  const [selection, setSelection] = useState<number[]>([]);
  const [snap, setSnap] = useState(false);
  const [guides, setGuides] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [tracking, setTracking] = useState(0);
  const [lineSpacing, setLineSpacing] = useState(18);
  const [paragraphSpacing, setParagraphSpacing] = useState(0);
  const [opacity, setOpacity] = useState(100);
  const [reflow, setReflow] = useState(false);
  const [table, setTable] = useState('');
  const [customFont, setCustomFont] = useState<{ name: string; bytes: Uint8Array } | null>(null);
  const [objectClipboard, setObjectClipboard] = useState<Omit<NonNullable<Request['copyFrom']>, 'box'> | null>(null);
  const [clipboard, setClipboard] = useState<Extract<LayoutEdit, { action: 'text' }> | null>(null);
  const [value, setValue] = useState(''),
    [search, setSearch] = useState(''),
    [url, setUrl] = useState('https://');
  const [family, setFamily] = useState<'Helvetica' | 'Times' | 'Courier'>('Helvetica'),
    [size, setSize] = useState(14);
  const [align, setAlign] = useState<'left' | 'center' | 'right'>('left'),
    [color, setColor] = useState('#25395a');
  const [bold, setBold] = useState(false),
    [italic, setItalic] = useState(false),
    [underline, setUnderline] = useState(false);
  const [points, setPoints] = useState('0,1 0.5,0 1,1'),
    [crop, setCrop] = useState(10);
  useEffect(
    () => () => {
      worker.current?.terminate();
      worker.current = null;
    },
    [],
  );
  useEffect(() => {
    if (!stage) return;
    let active = true,
      loaded: PdfDoc | undefined;
    openPdf(stage.bytes)
      .then(async (pdf) => {
        loaded = pdf;
        if (!active) {
          await pdf.destroy();
          return;
        }
        const page = await pdf.getPage(stage.page + 1),
          view = page.getViewport({ scale: 1 });
        if (active) {
          setRatio(view.height / view.width);
          setDoc(pdf);
        }
      })
      .catch((e) => {
        if (active) setError(String(e));
      });
    return () => {
      active = false;
      setDoc(null);
      if (loaded) void loaded.destroy().catch(() => undefined);
    };
  }, [stage]);
  function select(item: Item | null) {
    setSelected(item);
    if (item) {
      setBox({ x: item.x, y: item.y, w: item.w, h: item.h });
      if (item.kind === 'text') setValue(item.text);
      if (item.kind === 'link') setUrl(item.text);
    }
  }
  async function run(task: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError('');
    try {
      await task();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  async function process(request: Request) {
    const w = (worker.current ??= new Worker(new URL('../lib/objects/editor.worker.ts', import.meta.url), {
      type: 'module',
    }));
    const result = await new Promise<Omit<Stage, 'page'>>((resolve, reject) => {
      w.onmessage = ({ data }) => (data.error ? reject(Error(data.error)) : resolve(data));
      w.onmessageerror = () => {
        w.terminate();
        worker.current = null;
        reject(Error('Could not read the editor worker response.'));
      };
      w.onerror = (e) => {
        w.terminate();
        worker.current = null;
        reject(Error(e.message || 'Editor worker failed.'));
      };
      w.postMessage(request);
    });
    setStage({ ...result, page: request.page });
    select(null);
    setSelection([]);
  }
  async function change(ops: Pick<Request, 'native' | 'layout' | 'copyFrom'>) {
    if (!stage) return;
    await process({ ...ops, bytes: stage.bytes, page: stage.page });
    setHistory((h) => ({ past: [...h.past.slice(1 - HISTORY_LIMIT), stage.bytes], future: [] }));
  }
  function edit(ops: Pick<Request, 'native' | 'layout' | 'copyFrom'>) {
    void run(() => change(ops));
  }
  function travel(back: boolean) {
    void run(async () => {
      if (!stage) return;
      const from = back ? history.past : history.future;
      const bytes = from[from.length - 1];
      if (!bytes) return;
      await process({ bytes, page: stage.page });
      setHistory(
        back
          ? { past: from.slice(0, -1), future: [...history.future, stage.bytes] }
          : { past: [...history.past, stage.bytes], future: from.slice(0, -1) },
      );
    });
  }
  const guide = (key: 'x' | 'y') => {
    if (!guides) return undefined;
    return stage?.items
      .filter(item => item.kind !== 'link' && item.index !== selected?.index && !selection.includes(item.index))
      .map(item => item[key])
      .filter(value => Math.abs(value - box[key]) <= 5)
      .sort((a, b) => Math.abs(a - box[key]) - Math.abs(b - box[key]))[0];
  };
  const guideX = guide('x');
  const guideY = guide('y');
  const placedBox = {
    ...box,
    x: guideX ?? (snap ? Math.round(box.x / 10) * 10 : box.x),
    y: guideY ?? (snap ? Math.round(box.y / 10) * 10 : box.y),
  };
  const [guidePositions, setGuidePositions] = useState<{ x?: number; y?: number }>({});
  useEffect(() => {
    let active = true;
    if (!doc || !stage || (guideX === undefined && guideY === undefined)) {
      setGuidePositions({});
      return;
    }
    void doc.getPage(stage.page + 1).then(page => {
      if (!active) return;
      const viewport = page.getViewport({ scale: 1 });
      if (viewport.rotation % 360) {
        setGuidePositions({});
        return;
      }
      const [x, y] = viewport.convertToViewportPoint(guideX ?? 0, guideY ?? 0);
      setGuidePositions({ x: guideX === undefined ? undefined : x / viewport.width, y: guideY === undefined ? undefined : y / viewport.height });
    }).catch(() => { if (active) setGuidePositions({}); });
    return () => { active = false; };
  }, [doc, stage, guideX, guideY]);

  function objectSource() {
    if (!stage) return null;
    const indices = selection.length ? selection : selected && selected.kind !== 'link' ? [selected.index] : [];
    const objects = stage.items.filter(item => item.kind !== 'link' && indices.includes(item.index));
    if (!objects.length) return null;
    // A small margin preserves stroke caps at the boundaries.
    const x = Math.min(...objects.map(item => item.x)) - 1;
    const y = Math.min(...objects.map(item => item.y)) - 1;
    const w = Math.max(...objects.map(item => item.x + item.w)) - x + 1;
    const h = Math.max(...objects.map(item => item.y + item.h)) - y + 1;
    return { bytes: stage.bytes, page: stage.page, indices, bounds: { x, y, w, h } };
  }
  const selectedText = stage?.items
    .filter(item => item.kind === 'text' && selection.includes(item.index))
    .sort((a, b) => b.y - a.y || a.x - b.x) ?? [];
  const contiguous = selection.length > 1 &&
    selection.every((index, position) => index === selection[0] + position);

  function loadTableCells() {
    const rows: Item[][] = [];
    for (const item of selectedText) {
      const last = rows.at(-1);
      if (last && Math.abs(last[0].y - item.y) <= 3) last.push(item);
      else rows.push([item]);
    }
    setTable(rows.map(row => row.sort((a, b) => a.x - b.x).map(cell => cell.text.replace(/[\t\r\n]/g, ' ')).join('\t')).join('\n'));
  }
  const textStyle = {
    action: 'text' as const,
    value,
    family,
    size,
    bold,
    italic,
    underline,
    color,
    align,
    box: placedBox,
    rotation, tracking, lineSpacing, paragraphSpacing, reflow, opacity: opacity / 100,
    customFont: customFont?.bytes,
  };
  const button = (label: string, action: () => void, disabled = false) => (
    <button type="button" className="btn btn-secondary btn-sm" disabled={disabled} onClick={action}>
      {label}
    </button>
  );
  return (
    <Page title="Object editor" desc="Edit PDF objects and export a new copy." icon={<Pencil />}>
      <fieldset disabled={busy} className="space-y-3">
        <label>
          Open PDF{' '}
          <input
            type="file"
            accept="application/pdf"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file)
                void run(async () => {
                  await process({ bytes: await readFileBytes(file), page: 0 });
                  setName(file.name);
                  setHistory(empty());
                  setBox(initialBox);
                });
            }}
          />
        </label>
        {stage && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              {button(
                'Previous page',
                () => void run(() => process({ bytes: stage.bytes, page: stage.page - 1 })),
                stage.page === 0,
              )}
              Page {stage.page + 1} of {stage.count}
              {button(
                'Next page',
                () => void run(() => process({ bytes: stage.bytes, page: stage.page + 1 })),
                stage.page + 1 === stage.count,
              )}
              {button('Undo', () => travel(true), !history.past.length)}
              {button('Redo', () => travel(false), !history.future.length)}
              {button(
                'Save PDF copy',
                () => void run(() => saveOutput(stage.bytes, outName(name, '-edited'), 'application/pdf')),
              )}
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="overflow-auto">
                {doc && <div className="relative w-fit">
                  <PdfCanvas doc={doc} pageNo={stage.page + 1} width={460} height={460 * ratio} />
                  {guidePositions.x !== undefined && <span aria-hidden className="pointer-events-none absolute inset-y-0 border-l-2 border-dashed border-accent" style={{ left: `${guidePositions.x * 100}%` }} />}
                  {guidePositions.y !== undefined && <span aria-hidden className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-accent" style={{ top: `${guidePositions.y * 100}%` }} />}
                </div>}
              </div>
              <div className="space-y-3">
                <label>
                  Page object{' '}
                  <select
                    className="input w-full"
                    value={selected ? selected.kind + selected.index : ''}
                    onChange={(e) =>
                      select(stage.items.find((i) => i.kind + i.index === e.target.value) ?? null)
                    }
                  >
                    <option value="">New object</option>
                    {stage.items.map((i) => (
                      <option key={i.kind + i.index} value={i.kind + i.index}>
                        {i.group ? 'group' : i.kind} {i.index + 1} {i.text.slice(0, 60)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  Select multiple objects
                  <select multiple size={5} className="input h-auto w-full" value={selection.map(String)}
                    onChange={event => setSelection(Array.from(event.currentTarget.selectedOptions, option => Number(option.value)))}>
                    {stage.items.filter(item => item.kind !== 'link').map(item => (
                      <option key={item.index} value={item.index}>{item.kind} {item.index + 1} {item.text.slice(0, 60)}</option>
                    ))}
                  </select>
                </label>
                <div className="flex flex-wrap gap-2">
                  {button('Move selected together', () => {
                    const anchor = stage.items.find(item => item.kind !== 'link' && item.index === selection[0]);
                    if (anchor) edit({ native: { action: 'moveMany', indices: selection, dx: placedBox.x - anchor.x, dy: placedBox.y - anchor.y } });
                  }, !selection.length)}
                  {button('Delete selected objects', () => edit({ native: { action: 'removeMany', indices: selection } }), !selection.length)}
                  {button('Copy objects', () => setObjectClipboard(objectSource()), !selection.length && (!selected || selected.kind === 'link'))}
                  {button('Paste objects', () => {
                    if (objectClipboard) edit({ copyFrom: { ...objectClipboard, box: { ...objectClipboard.bounds, x: placedBox.x, y: placedBox.y } } });
                  }, !objectClipboard)}
                  {button('Group selected objects', () => {
                    const source = objectSource();
                    if (source) edit({ native: { action: 'removeMany', indices: source.indices }, copyFrom: { ...source, box: source.bounds, groupAt: source.indices[0] } });
                  }, !contiguous)}
                  {button('Ungroup selected object', () => {
                    if (selected?.group) edit({ native: { action: 'ungroup', index: selected.index } });
                  }, !selected?.group)}
                  <span className="text-xs text-muted">Group adjacent layers to retain their stacking order.</span>
                  <label><input type="checkbox" checked={snap} onChange={event => setSnap(event.target.checked)} /> Snap to 10-point grid</label>
                  <label><input type="checkbox" checked={guides} onChange={event => setGuides(event.target.checked)} /> Align to nearby object edges</label>
                </div>
                <div>Position and size in PDF points, measured from the bottom left</div>
                <div className="grid grid-cols-4 gap-2">
                  {(Object.keys(box) as Array<keyof Box>).map((k) => (
                    <label key={k}>
                      {{ x: 'X', y: 'Y', w: 'Width', h: 'Height' }[k]}
                      <input
                        className="input w-full"
                        type="number"
                        value={box[k]}
                        onChange={(e) => setBox({ ...box, [k]: Number(e.target.value) })}
                      />
                    </label>
                  ))}
                </div>
                {selected && (
                  <div className="flex flex-wrap gap-2">
                    {selected.kind !== 'link' &&
                      button('Move or resize', () =>
                        edit({ native: { action: 'transform', index: selected.index, box: placedBox } }),
                      )}
                    {selected.kind !== 'link' && (
                      <>
                        {button('Bring forward', () => edit({ native: { action: 'layer', index: selected.index, direction: 1 } }))}
                        {button('Send backward', () => edit({ native: { action: 'layer', index: selected.index, direction: -1 } }))}
                      </>
                    )}
                    {button('Delete selected', () =>
                      edit(
                        selected.kind === 'link'
                          ? { layout: { action: 'unlink', index: selected.index } }
                          : { native: { action: 'remove', index: selected.index } },
                      ),
                    )}
                    {selected.kind === 'path' &&
                      button('Apply vector color', () =>
                        edit({ native: { action: 'color', index: selected.index, color } }),
                      )}
                  </div>
                )}
                <label>
                  Text{' '}
                  <textarea
                    className="input w-full"
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                  />
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <label>
                    Font{' '}
                    <select value={family} onChange={(e) => setFamily(e.target.value as typeof family)}>
                      {['Helvetica', 'Times', 'Courier'].map((f) => (
                        <option key={f}>{f}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Import TTF or OTF font
                    <input type="file" accept=".ttf,.otf" onChange={event => {
                      const file = event.currentTarget.files?.[0];
                      event.currentTarget.value = '';
                      if (file) void run(async () => {
                        if (file.size > 16 * 1024 * 1024) throw Error('Choose a font smaller than 16 MB.');
                        const bytes = await readFileBytes(file);
                        const signature = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
                        if (bytes.length < 12 || ![0x00010000, 0x4f54544f].includes(signature.getUint32(0))) {
                          throw Error('Choose a valid TrueType or OpenType font.');
                        }
                        setCustomFont({ name: file.name, bytes });
                      });
                    }} />
                  </label>
                  {customFont && (
                    <span>{customFont.name} {button('Use standard font', () => setCustomFont(null))}</span>
                  )}
                  <label>
                    Size{' '}
                    <input
                      className="input w-16"
                      type="number"
                      min="1"
                      value={size}
                      onChange={(e) => setSize(Number(e.target.value))}
                    />
                  </label>
                  <label>
                    Alignment{' '}
                    <select value={align} onChange={(e) => setAlign(e.target.value as typeof align)}>
                      {['left', 'center', 'right'].map((a) => (
                        <option key={a}>{a}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Color <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
                  </label>
                  <label>
                    <input type="checkbox" checked={bold} onChange={(e) => setBold(e.target.checked)} /> Bold
                  </label>
                  <label>
                    <input type="checkbox" checked={italic} onChange={(e) => setItalic(e.target.checked)} />{' '}
                    Italic
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={underline}
                      onChange={(e) => setUnderline(e.target.checked)}
                    />{' '}
                    Underline
                  </label>
                  {([
                    ['Text rotation (degrees)', rotation, setRotation],
                    ['Character spacing (pt)', tracking, setTracking],
                    ['Line spacing (pt)', lineSpacing, setLineSpacing],
                    ['Paragraph spacing (pt)', paragraphSpacing, setParagraphSpacing],
                    ['New text and image opacity (%)', opacity, setOpacity],
                  ] as const).map(([label, number, setter]) => (
                    <label key={label}>{label}{' '}
                      <input className="input w-20" type="number" value={number} onChange={e => setter(Number(e.target.value))} />
                    </label>
                  ))}
                  <label><input type="checkbox" checked={reflow} onChange={e => setReflow(e.target.checked)} /> Wrap text to box width</label>
                  {button('Copy text for another PDF', () => setClipboard({ ...textStyle, value: selected!.text }), selected?.kind !== 'text')}
                  {button('Paste copied text', () => {
                    if (clipboard) edit({ layout: { ...clipboard, box: placedBox } });
                  }, !clipboard)}
                  {button('Reflow selected text', () => {
                    edit({ native: { action: 'removeMany', indices: selectedText.map(item => item.index) },
                      layout: { ...textStyle, value: selectedText.map(item => item.text).join(' '), reflow: true } });
                  }, !selectedText.length || selectedText.length !== selection.length)}
                  {button('Add styled text', () => edit({ layout: textStyle }))}
                  {selected?.kind === 'text' && (
                    <>
                      {button('Replace text in original font', () =>
                        edit({ native: { action: 'replaceText', index: selected.index, value } }),
                      )}
                      {button('Replace with styled text', () =>
                        edit({ native: { action: 'remove', index: selected.index }, layout: textStyle }),
                      )}
                    </>
                  )}
                </div>
                <details>
                  <summary className="cursor-pointer font-medium">Table editor</summary>
                  <p className="text-sm text-muted">Load selected text cells into a tab-separated grid, edit the values, then draw a table in the position and size above.</p>
                  {button('Load selected table cells', loadTableCells, !selectedText.length || selectedText.length !== selection.length)}
                  <label className="block">Table cells (tab-separated)
                    <textarea className="input h-28 w-full" value={table} onChange={e => setTable(e.target.value)} />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {button('Insert table', () => edit({ layout: {
                      action: 'table', cells: table.replace(/\r\n?/g, '\n').split('\n').map(row => row.split('\t')),
                      box: placedBox, size, color,
                    } }), !table.trim())}
                    {button('Replace selected cells', () => edit({
                      native: { action: 'removeMany', indices: selectedText.map(item => item.index) },
                      layout: { action: 'table', cells: table.replace(/\r\n?/g, '\n').split('\n').map(row => row.split('\t')), box: placedBox, size, color },
                    }), !table.trim() || !selectedText.length || selectedText.length !== selection.length)}
                  </div>
                </details>
                <label>
                  Find on this page{' '}
                  <input className="input" value={search} onChange={(e) => setSearch(e.target.value)} />
                </label>
                {button(
                  'Replace matches with text above',
                  () => edit({ native: { action: 'find', search, value } }),
                  !search,
                )}
                <div>
                  <label>
                    {selected?.kind === 'image' ? 'Replace selected image' : 'Insert image'}{' '}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f)
                          void run(async () => {
                            const png = await asPng(f);
                            await change(
                              selected?.kind === 'image'
                                ? { native: { action: 'replaceImage', index: selected.index, png } }
                                : { layout: { action: 'image', png, box: placedBox, opacity: opacity / 100 } },
                            );
                          });
                      }}
                    />
                  </label>
                </div>
                {selected?.kind === 'image' && (
                  <div>
                    <label>
                      Crop each edge (%){' '}
                      <input
                        className="input w-20"
                        type="number"
                        min="1"
                        max="49"
                        value={crop}
                        onChange={(e) => setCrop(Number(e.target.value))}
                      />
                    </label>
                    {button('Crop image to frame', () =>
                      edit({ native: { action: 'crop', index: selected.index, margin: crop } }),
                    )}
                  </div>
                )}
                <label>
                  Hyperlink URL{' '}
                  <input className="input w-full" value={url} onChange={(e) => setUrl(e.target.value)} />
                </label>
                {button(selected?.kind === 'link' ? 'Update hyperlink' : 'Add hyperlink', () =>
                  edit({
                    layout: {
                      action: 'link',
                      url,
                      box,
                      index: selected?.kind === 'link' ? selected.index : undefined,
                    },
                  }),
                )}
                <div>
                  <label>
                    Polygon points (0–1 within the box){' '}
                    <input
                      className="input w-full"
                      value={points}
                      onChange={(e) => setPoints(e.target.value)}
                    />
                  </label>
                  {button('Add polygon', () => edit({ layout: { action: 'shape', points, color, box } }))}
                </div>
                {button('Set page background color', () => edit({ layout: { action: 'background', color } }))}
              </div>
            </div>
          </>
        )}
      </fieldset>
      {busy && <p role="status">Processing PDF…</p>}
      {error && <p role="alert">{error}</p>}
    </Page>
  );
}
