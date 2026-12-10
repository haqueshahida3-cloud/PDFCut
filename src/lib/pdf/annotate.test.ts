import { describe, expect, it } from 'vitest';
import { PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFNumber, PDFString, degrees } from 'pdf-lib';
import {
  annotationId,
  flattenAnnotations,
  normalizedToRect,
  readAnnotations,
  rectToNormalized,
  validateLinkUrl,
  writeAnnotations,
  type AnnotationSpec,
  type AnnotationType,
} from './annotate';

const BOX = { x: 0, y: 0, width: 400, height: 600 };

async function makePdf(opts: { rotation?: number; thirdParty?: boolean } = {}): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([400, 600]);
  page.drawText('Phase 3', { x: 20, y: 560, size: 18 });
  if (opts.rotation) page.setRotation(degrees(opts.rotation));
  if (opts.thirdParty) {
    const foreign = doc.context.obj({
      Type: 'Annot',
      Subtype: 'Square',
      Rect: [10, 10, 60, 40],
      C: [0, 0, 1],
    });
    foreign.set(PDFName.of('NM'), PDFHexString.fromText('acrobat-123'));
    foreign.set(PDFName.of('T'), PDFHexString.fromText('Someone else'));
    foreign.set(PDFName.of('Contents'), PDFHexString.fromText('Please review'));
    const ref = doc.context.register(foreign);
    page.node.set(PDFName.of('Annots'), doc.context.obj([ref]));
  }
  return doc.save();
}

function spec(overrides: Partial<AnnotationSpec> & { type: AnnotationType; id?: string }): AnnotationSpec {
  return {
    id: overrides.id ?? `pdfcut-${overrides.type}-1`,
    page: 0,
    x: 0.1,
    y: 0.2,
    w: 0.3,
    h: 0.1,
    color: '#ff0000',
    ...overrides,
  };
}

async function dicts(bytes: Uint8Array): Promise<PDFDict[]> {
  const doc = await PDFDocument.load(bytes);
  const out: PDFDict[] = [];
  for (const page of doc.getPages()) {
    const annots = page.node.Annots();
    if (!annots) continue;
    for (let i = 0; i < annots.size(); i++) {
      const dict = doc.context.lookup(annots.get(i));
      if (dict instanceof PDFDict) out.push(dict);
    }
  }
  return out;
}

function text(dict: PDFDict, key: string): string | undefined {
  const value = dict.lookup(PDFName.of(key));
  if (value instanceof PDFHexString || value instanceof PDFString) return value.decodeText();
  return undefined;
}

function numbers(dict: PDFDict, key: string): number[] {
  const value = dict.lookup(PDFName.of(key));
  if (!(value instanceof PDFArray)) return [];
  const out: number[] = [];
  for (let i = 0; i < value.size(); i++) {
    const item = value.lookup(i);
    if (item instanceof PDFNumber) out.push(item.asNumber());
  }
  return out;
}

describe('annotation geometry', () => {
  it('round-trips normalised rectangles for every page rotation', () => {
    const rect = { x: 0.12, y: 0.24, w: 0.31, h: 0.18 };
    for (const rotation of [0, 90, 180, 270]) {
      const user = normalizedToRect(BOX, rotation, rect);
      expect(user.x0).toBeLessThan(user.x1);
      expect(user.y0).toBeLessThan(user.y1);
      expect(user.x0).toBeGreaterThanOrEqual(0);
      expect(user.x1).toBeLessThanOrEqual(400);
      expect(user.y0).toBeGreaterThanOrEqual(0);
      expect(user.y1).toBeLessThanOrEqual(600);
      const back = rectToNormalized(BOX, rotation, user);
      expect(back.x).toBeCloseTo(rect.x, 6);
      expect(back.y).toBeCloseTo(rect.y, 6);
      expect(back.w).toBeCloseTo(rect.w, 6);
      expect(back.h).toBeCloseTo(rect.h, 6);
    }
  });

  it('maps the top-left of the displayed page to the right user-space corner when rotated', () => {
    const user = normalizedToRect(BOX, 90, { x: 0, y: 0, w: 0.25, h: 0.5 });
    // 90° clockwise: display-left edge is the page bottom; display-top edge is the page left.
    expect(user.x0).toBeCloseTo(0, 6);
    expect(user.x1).toBeCloseTo(200, 6);
    expect(user.y0).toBeCloseTo(0, 6);
    // 50 % of the displayed height (400 pt) becomes the page-x extent; 25 % of 600 pt becomes page-y.
    expect(user.y1).toBeCloseTo(150, 6);
  });
});

describe('writeAnnotations', () => {
  it('writes one real annotation object per type with the PDFCut metadata', async () => {
    const specs: AnnotationSpec[] = [
      spec({ type: 'highlight', text: 'important', opacity: 0.4 }),
      spec({ type: 'underline' }),
      spec({ type: 'strikethrough' }),
      spec({ type: 'rect', strokeWidth: 3 }),
      spec({ type: 'ellipse' }),
      spec({ type: 'line', points: [0.1, 0.1, 0.5, 0.3] }),
      spec({ type: 'arrow', points: [0.1, 0.1, 0.5, 0.3] }),
      spec({ type: 'ink', points: [0.1, 0.1, 0.2, 0.2, 0.3, 0.15] }),
      spec({ type: 'freetext', text: 'Reviewed by QA', color: '#112233' }),
      spec({ type: 'comment', text: 'Please check this line', author: 'Casey' }),
      spec({ type: 'link', url: 'https://example.com/path?q=1' }),
    ];
    const out = await writeAnnotations(await makePdf(), specs, { author: 'PDFCut', createdAt: new Date(Date.UTC(2026, 11, 10, 8, 0, 0)) });
    const all = await dicts(out);
    expect(all).toHaveLength(specs.length);
    const subtypes = all.map((dict) => (dict.lookup(PDFName.of('Subtype')) as PDFName).decodeText());
    expect(subtypes).toEqual(['Highlight', 'Underline', 'StrikeOut', 'Square', 'Circle', 'Line', 'Line', 'Ink', 'FreeText', 'Text', 'Link']);
    for (const dict of all) {
      expect(text(dict, 'T')).toBeTruthy();
      expect(text(dict, 'M')).toBe('D:20261210080000Z');
      expect(numbers(dict, 'Rect')).toHaveLength(4);
      if (text(dict, 'NM') === 'pdfcut-comment-1') expect(text(dict, 'T')).toBe('Casey');
      else expect(text(dict, 'T')).toBe('PDFCut');
      const flags = dict.lookup(PDFName.of('F'));
      expect(flags instanceof PDFNumber ? flags.asNumber() : NaN).toBe(4);
      if (text(dict, 'NM') !== 'pdfcut-link-1') expect(dict.lookup(PDFName.of('AP'))).toBeDefined();
    }
  });

  it('stores markup as /QuadPoints with an appearance stream and colour', async () => {
    const out = await writeAnnotations(await makePdf(), [spec({ type: 'highlight', color: '#ffff00', opacity: 0.35 })]);
    const [dict] = await dicts(out);
    expect(numbers(dict, 'QuadPoints')).toHaveLength(8);
    expect(numbers(dict, 'QuadPoints').every((n) => Number.isFinite(n))).toBe(true);
    expect(numbers(dict, 'C')).toEqual([1, 1, 0]);
    const ca = dict.lookup(PDFName.of('CA'));
    expect(ca instanceof PDFNumber ? ca.asNumber() : NaN).toBeCloseTo(0.35, 3);
    expect(dict.lookup(PDFName.of('AP')) instanceof PDFDict).toBe(true);
  });

  it('writes links as /URI actions and round-trips the URL', async () => {
    const out = await writeAnnotations(await makePdf(), [spec({ type: 'link', url: 'https://example.com/a?b=c#d' })]);
    const [dict] = await dicts(out);
    const action = dict.lookup(PDFName.of('A'));
    expect(action instanceof PDFDict).toBe(true);
    const uri = action instanceof PDFDict ? action.lookup(PDFName.of('URI')) : undefined;
    expect(uri instanceof PDFString ? uri.decodeText() : undefined).toBe('https://example.com/a?b=c#d');
    const [info] = await readAnnotations(out);
    expect(info.type).toBe('link');
    expect(info.url).toBe('https://example.com/a?b=c#d');
  });

  it('skips unsafe links and stamps without an image instead of writing broken objects', async () => {
    const out = await writeAnnotations(await makePdf(), [
      spec({ type: 'link', url: 'javascript:alert(1)' }),
      spec({ type: 'stamp' }),
      spec({ type: 'highlight' }),
    ]);
    const all = await dicts(out);
    expect(all).toHaveLength(1);
    expect((all[0].lookup(PDFName.of('Subtype')) as PDFName).decodeText()).toBe('Highlight');
  });

  it('appends to existing annotations and never replaces a third-party object', async () => {
    const base = await makePdf({ thirdParty: true });
    const out = await writeAnnotations(base, [spec({ type: 'highlight', text: 'ours' })]);
    const all = await dicts(out);
    expect(all).toHaveLength(2);
    const foreign = all.find((dict) => text(dict, 'NM') === 'acrobat-123');
    expect(foreign).toBeDefined();
    expect(foreign && text(foreign, 'Contents')).toBe('Please review');
    expect(foreign && text(foreign, 'T')).toBe('Someone else');
    expect(foreign && (foreign.lookup(PDFName.of('Subtype')) as PDFName).decodeText()).toBe('Square');
    expect(numbers(foreign as PDFDict, 'Rect')).toEqual([10, 10, 60, 40]);
  });

  it('updates an annotation in place when the same id is written again', async () => {
    const first = await writeAnnotations(await makePdf(), [
      spec({ type: 'freetext', id: 'pdfcut-note', text: 'first version' }),
      spec({ type: 'highlight', id: 'pdfcut-keep' }),
    ]);
    const second = await writeAnnotations(first, [
      spec({ type: 'freetext', id: 'pdfcut-note', text: 'second version' }),
      spec({ type: 'highlight', id: 'pdfcut-keep' }),
    ]);
    const all = await dicts(second);
    expect(all).toHaveLength(2);
    const notes = all.filter((dict) => text(dict, 'NM') === 'pdfcut-note');
    expect(notes).toHaveLength(1);
    expect(text(notes[0], 'Contents')).toBe('second version');
  });

  it('never touches an annotation that only imitates a PDFCut id', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([400, 600]);
    const impostor = doc.context.obj({ Type: 'Annot', Subtype: 'Square', Rect: [10, 10, 60, 40] });
    impostor.set(PDFName.of('NM'), PDFHexString.fromText('pdfcut-lookalike'));
    impostor.set(PDFName.of('Contents'), PDFHexString.fromText('not ours'));
    page.node.set(PDFName.of('Annots'), doc.context.obj([doc.context.register(impostor)]));
    const base = await doc.save();
    const infos = await readAnnotations(base);
    expect(infos[0].editable).toBe(false);
    const out = await writeAnnotations(base, [], { removeIds: ['pdfcut-lookalike'] });
    expect((await readAnnotations(out)).map((info) => info.id)).toContain('pdfcut-lookalike');
  });

  it('marks its own objects as PDFCut-owned', async () => {
    const out = await writeAnnotations(await makePdf(), [spec({ type: 'rect' })]);
    const [dict] = await dicts(out);
    const marker = dict.lookup(PDFName.of('PDFCut'));
    expect(marker instanceof PDFNumber ? marker.asNumber() : 0).toBe(2);
  });

  it('deletes only PDFCut ids listed in removeIds and leaves third-party annotations alone', async () => {
    const base = await makePdf({ thirdParty: true });
    const withOurs = await writeAnnotations(base, [
      spec({ type: 'highlight', id: 'pdfcut-one' }),
      spec({ type: 'rect', id: 'pdfcut-two' }),
    ]);
    const out = await writeAnnotations(withOurs, [], { removeIds: ['pdfcut-two', 'acrobat-123'] });
    const all = await dicts(out);
    const ids = all.map((dict) => text(dict, 'NM'));
    expect(ids).toContain('pdfcut-one');
    expect(ids).not.toContain('pdfcut-two');
    expect(ids).toContain('acrobat-123');
  });

  it('returns the original bytes when there is nothing to write', async () => {
    const base = await makePdf();
    const out = await writeAnnotations(base, []);
    expect(out).toBe(base);
  });

  it('keeps unicode comment text readable through hex strings', async () => {
    const out = await writeAnnotations(await makePdf(), [spec({ type: 'comment', text: 'Zażółć gęślą jaźń ✓' })]);
    const [info] = await readAnnotations(out);
    expect(info.text).toBe('Zażółć gęślą jaźń ✓');
  });

  it('creates unique ids with the PDFCut prefix', () => {
    const a = annotationId();
    const b = annotationId();
    expect(a).toMatch(/^pdfcut-/);
    expect(a).not.toBe(b);
  });
});

describe('readAnnotations', () => {
  it('normalises geometry, author, colour and text for our annotations', async () => {
    const out = await writeAnnotations(await makePdf(), [
      spec({ type: 'highlight', x: 0.1, y: 0.2, w: 0.3, h: 0.4, color: '#3366cc', author: 'Avery', text: 'look here' }),
    ]);
    const [info] = await readAnnotations(out);
    expect(info.type).toBe('highlight');
    expect(info.editable).toBe(true);
    expect(info.x).toBeCloseTo(0.1, 3);
    expect(info.y).toBeCloseTo(0.2, 3);
    expect(info.w).toBeCloseTo(0.3, 3);
    expect(info.h).toBeCloseTo(0.4, 3);
    expect(info.color).toBe('#3366cc');
    expect(info.author).toBe('Avery');
    expect(info.text).toBe('look here');
    expect(info.page).toBe(0);
  });

  it('reads geometry correctly on a rotated page', async () => {
    const out = await writeAnnotations(await makePdf({ rotation: 90 }), [spec({ type: 'rect', x: 0.1, y: 0.2, w: 0.3, h: 0.4 })]);
    const [info] = await readAnnotations(out);
    expect(info.type).toBe('rect');
    expect(info.x).toBeCloseTo(0.1, 3);
    expect(info.y).toBeCloseTo(0.2, 3);
    expect(info.w).toBeCloseTo(0.3, 3);
    expect(info.h).toBeCloseTo(0.4, 3);
  });

  it('reads ink strokes, arrow endings and line endpoints', async () => {
    const out = await writeAnnotations(await makePdf(), [
      spec({ type: 'ink', id: 'pdfcut-ink', points: [0.1, 0.1, 0.2, 0.25, 0.35, 0.3] }),
      spec({ type: 'arrow', id: 'pdfcut-arrow', points: [0.2, 0.7, 0.6, 0.8] }),
      spec({ type: 'line', id: 'pdfcut-line', points: [0.2, 0.7, 0.6, 0.8] }),
    ]);
    const infos = await readAnnotations(out);
    const ink = infos.find((info) => info.id === 'pdfcut-ink');
    expect(ink?.points).toHaveLength(6);
    expect(ink?.points?.[0]).toBeCloseTo(0.1, 3);
    expect(ink?.points?.[5]).toBeCloseTo(0.3, 3);
    expect(infos.find((info) => info.id === 'pdfcut-arrow')?.type).toBe('arrow');
    expect(infos.find((info) => info.id === 'pdfcut-line')?.type).toBe('line');
    const arrow = infos.find((info) => info.id === 'pdfcut-arrow');
    expect(arrow?.points?.[2]).toBeCloseTo(0.6, 3);
    expect(arrow?.points?.[3]).toBeCloseTo(0.8, 3);
  });

  it('marks third-party annotations read-only and preserves their details', async () => {
    const base = await makePdf({ thirdParty: true });
    const infos = await readAnnotations(base);
    expect(infos).toHaveLength(1);
    expect(infos[0].editable).toBe(false);
    expect(infos[0].subtype).toBe('Square');
    expect(infos[0].author).toBe('Someone else');
    expect(infos[0].text).toBe('Please review');
    expect(infos[0].x).toBeCloseTo(10 / 400, 4);
  });

  it('returns an empty list for a PDF without annotations', async () => {
    expect(await readAnnotations(await makePdf())).toEqual([]);
  });
});

describe('flattenAnnotations', () => {
  it('burns visual annotations and removes only their objects', async () => {
    const base = await makePdf({ thirdParty: true });
    const withAnnotations = await writeAnnotations(base, [
      spec({ type: 'highlight', id: 'pdfcut-hl' }),
      spec({ type: 'rect', id: 'pdfcut-box' }),
      spec({ type: 'freetext', id: 'pdfcut-text', text: 'flatten me' }),
      spec({ type: 'comment', id: 'pdfcut-comment', text: 'keep my note' }),
      spec({ type: 'link', id: 'pdfcut-link', url: 'https://example.com' }),
    ]);
    const specs = [
      spec({ type: 'highlight' as const, id: 'pdfcut-hl' }),
      spec({ type: 'rect' as const, id: 'pdfcut-box' }),
      spec({ type: 'freetext' as const, id: 'pdfcut-text', text: 'flatten me' }),
      spec({ type: 'comment' as const, id: 'pdfcut-comment', text: 'keep my note' }),
      spec({ type: 'link' as const, id: 'pdfcut-link', url: 'https://example.com' }),
    ];
    const out = await flattenAnnotations(withAnnotations, specs);
    const infos = await readAnnotations(out);
    const ids = infos.map((info) => info.id);
    expect(ids).not.toContain('pdfcut-hl');
    expect(ids).not.toContain('pdfcut-box');
    expect(ids).not.toContain('pdfcut-text');
    expect(ids).toContain('pdfcut-comment');
    expect(ids).toContain('pdfcut-link');
    expect(ids).toContain('acrobat-123');
    expect(out.length).toBeGreaterThan(withAnnotations.length);
    const reloaded = await PDFDocument.load(out);
    expect(reloaded.getPageCount()).toBe(1);
  });

  it('writes new comments and links as objects even when flattening', async () => {
    const out = await flattenAnnotations(await makePdf(), [
      spec({ type: 'comment', id: 'pdfcut-c1', text: 'note' }),
      spec({ type: 'link', id: 'pdfcut-l1', url: 'https://example.com/x' }),
      spec({ type: 'highlight', id: 'pdfcut-h1' }),
    ]);
    const infos = await readAnnotations(out);
    expect(infos.map((info) => info.id).sort()).toEqual(['pdfcut-c1', 'pdfcut-l1']);
    expect(infos.find((info) => info.id === 'pdfcut-l1')?.url).toBe('https://example.com/x');
  });

  it('applies deletions when flattening even if there is nothing new to burn', async () => {
    const base = await writeAnnotations(await makePdf({ thirdParty: true }), [
      spec({ type: 'highlight', id: 'pdfcut-gone' }),
      spec({ type: 'rect', id: 'pdfcut-stays' }),
    ]);
    const out = await flattenAnnotations(base, [], { removeIds: ['pdfcut-gone'] });
    const ids = (await readAnnotations(out)).map((info) => info.id);
    expect(ids).not.toContain('pdfcut-gone');
    expect(ids).toContain('pdfcut-stays');
    expect(ids).toContain('acrobat-123');
  });

  it('flattens an image stamp into the page content', async () => {
    const png = await tinyPng();
    const stamp = spec({ type: 'stamp', id: 'pdfcut-stamp', image: { bytes: png, kind: 'png' }, w: 0.2, h: 0.2 });
    const withStamp = await writeAnnotations(await makePdf(), [stamp]);
    expect(await dicts(withStamp)).toHaveLength(1);
    const out = await flattenAnnotations(withStamp, [stamp]);
    expect(await dicts(out)).toHaveLength(0);
    const doc = await PDFDocument.load(out);
    const contents = doc.getPage(0).node.Contents();
    expect(contents).toBeDefined();
  });
});

describe('validateLinkUrl', () => {
  it('accepts web, mail and phone links', () => {
    expect(validateLinkUrl('https://example.com')).toBe('https://example.com/');
    expect(validateLinkUrl('http://example.com/a b')).toContain('example.com');
    expect(validateLinkUrl('mailto:hello@example.com')).toBe('mailto:hello@example.com');
    expect(validateLinkUrl('tel:+15551234567')).toBe('tel:+15551234567');
  });

  it('rejects scripts, files and empty values', () => {
    expect(validateLinkUrl('javascript:alert(1)')).toBeNull();
    expect(validateLinkUrl('file:///C:/Windows/System32')).toBeNull();
    expect(validateLinkUrl('not a url')).toBeNull();
    expect(validateLinkUrl('')).toBeNull();
  });
});

/** 1×1 transparent PNG. */
async function tinyPng(): Promise<Uint8Array> {
  const base64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  return Uint8Array.from(Buffer.from(base64, 'base64'));
}
