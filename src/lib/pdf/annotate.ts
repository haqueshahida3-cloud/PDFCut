// Real PDF annotation objects for PDFCut 2.0 (phase 3).
//
// Phase 1–2 drew annotations into the page content stream, which makes them permanent and invisible to
// other tools. This module writes actual annotation dictionaries instead — /Highlight, /Underline,
// /StrikeOut, /Square, /Circle, /Line, /Ink, /FreeText, /Text (comments), /Link and /Stamp — each with an
// appearance stream, so Acrobat, pdf.js, Evince and Preview render them without synthesising anything.
//
// Rules:
//  * existing annotations are never replaced or removed unless their /NM belongs to PDFCut and the caller
//    explicitly replaced or deleted that id;
//  * third-party annotations are preserved byte for byte (their objects are not touched);
//  * geometry is normalised (0..1, top-left origin) and converted with the page rotation taken into account.
import {
  PDFArray,
  PDFDict,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFString,
  StandardFonts,
  rgb,
  type PDFDocument,
  type PDFFont,
  type PDFPage,
} from 'pdf-lib';
import { loadPdf, winAnsi } from './ops';

export type AnnotationType =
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
  | 'stamp';

/** Visual annotations are burned into the page by `flattenAnnotations`; links stay interactive. */
export const VISUAL_TYPES: AnnotationType[] = [
  'highlight',
  'underline',
  'strikethrough',
  'rect',
  'ellipse',
  'line',
  'arrow',
  'ink',
  'freetext',
  'comment',
  'stamp',
];

export interface AnnotationSpec {
  /** Stable /NM. PDFCut ids start with `pdfcut-`; reused across saves so an edit updates the object. */
  id: string;
  /** 0-based page index. */
  page: number;
  type: AnnotationType;
  /** Normalised rectangle, origin top-left of the displayed page. */
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  fill?: string;
  /** 0..1, applied through an ExtGState. */
  opacity?: number;
  /** Line width in PDF points. */
  strokeWidth?: number;
  text?: string;
  url?: string;
  /** Flat [x0,y0,x1,y1,…] in normalised coordinates (ink strokes, line endpoints). */
  points?: number[];
  author?: string;
  createdAt?: string;
  image?: { bytes: Uint8Array; kind: 'png' | 'jpg' };
}

export interface WriteOptions {
  author?: string;
  createdAt?: Date;
  /** Ids the user deleted in this session. Only PDFCut-owned objects are removed. */
  removeIds?: string[];
}

export interface AnnotationInfo {
  id: string;
  page: number;
  type: AnnotationType | 'other';
  subtype: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color?: string;
  opacity?: number;
  strokeWidth?: number;
  text?: string;
  author?: string;
  createdAt?: string;
  url?: string;
  points?: number[];
  /** True only for objects PDFCut wrote (id prefix) with a reconstructable geometry. */
  editable: boolean;
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

type Rotation = 0 | 90 | 180 | 270;

const PREFIX = 'pdfcut-';
const MARKUP: Record<string, 'highlight' | 'underline' | 'strikethrough'> = {
  Highlight: 'highlight',
  Underline: 'underline',
  StrikeOut: 'strikethrough',
};

export function snapRotation(angle: number): Rotation {
  const normalised = ((Math.round(angle / 90) * 90) % 360 + 360) % 360;
  return (normalised === 0 || normalised === 90 || normalised === 180 ? normalised : 270) as Rotation;
}

/** Display point (top-left origin) → unit square of the unrotated page (u left→right, v top→bottom). */
function displayToUnit(nx: number, ny: number, rotation: Rotation): [number, number] {
  if (rotation === 90) return [ny, 1 - nx];
  if (rotation === 180) return [1 - nx, 1 - ny];
  if (rotation === 270) return [1 - ny, nx];
  return [nx, ny];
}

function unitToDisplay(u: number, v: number, rotation: Rotation): [number, number] {
  if (rotation === 90) return [1 - v, u];
  if (rotation === 180) return [1 - u, 1 - v];
  if (rotation === 270) return [v, 1 - u];
  return [u, v];
}

/** Normalised rectangle → PDF user-space rectangle (x0 < x1, y0 < y1). */
export function normalizedToRect(box: Box, rotation: number, rect: { x: number; y: number; w: number; h: number }): {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
} {
  const rot = snapRotation(rotation);
  const [u1, v1] = displayToUnit(rect.x, rect.y, rot);
  const [u2, v2] = displayToUnit(rect.x + rect.w, rect.y + rect.h, rot);
  const uMin = Math.min(u1, u2);
  const uMax = Math.max(u1, u2);
  const vMin = Math.min(v1, v2);
  const vMax = Math.max(v1, v2);
  return {
    x0: box.x + uMin * box.width,
    y0: box.y + (1 - vMax) * box.height,
    x1: box.x + uMax * box.width,
    y1: box.y + (1 - vMin) * box.height,
  };
}

/** PDF user-space rectangle → normalised rectangle on the displayed (rotated) page. */
export function rectToNormalized(
  box: Box,
  rotation: number,
  rect: { x0: number; y0: number; x1: number; y1: number },
): { x: number; y: number; w: number; h: number } {
  const rot = snapRotation(rotation);
  const xMin = Math.min(rect.x0, rect.x1);
  const xMax = Math.max(rect.x0, rect.x1);
  const yMin = Math.min(rect.y0, rect.y1);
  const yMax = Math.max(rect.y0, rect.y1);
  const u1 = (xMin - box.x) / box.width;
  const u2 = (xMax - box.x) / box.width;
  const v1 = 1 - (yMax - box.y) / box.height;
  const v2 = 1 - (yMin - box.y) / box.height;
  const [ax, ay] = unitToDisplay(u1, v1, rot);
  const [bx, by] = unitToDisplay(u2, v2, rot);
  return {
    x: Math.min(ax, bx),
    y: Math.min(ay, by),
    w: Math.abs(bx - ax),
    h: Math.abs(by - ay),
  };
}

/** A single normalised point → PDF user space. */
export function normalizedPoint(box: Box, rotation: number, x: number, y: number): { x: number; y: number } {
  const [u, v] = displayToUnit(x, y, snapRotation(rotation));
  return { x: box.x + u * box.width, y: box.y + (1 - v) * box.height };
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const value = Number.parseInt(full, 16);
  if (!Number.isFinite(value)) return [0, 0, 0];
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

function rgbToHex(values: number[] | undefined): string | undefined {
  if (!values || values.length < 3) return undefined;
  const part = (n: number): string => Math.max(0, Math.min(255, Math.round(n * 255))).toString(16).padStart(2, '0');
  return `#${part(values[0])}${part(values[1])}${part(values[2])}`;
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function pdfDate(date: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `D:${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
}

function quoteLiteral(text: string): string {
  return winAnsi(text).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function markupAppearance(color: [number, number, number], rect: ReturnType<typeof normalizedToRect>, kind: 'highlight' | 'underline' | 'strikethrough', width: number): string {
  const w = rect.x1 - rect.x0;
  const h = rect.y1 - rect.y0;
  const [r, g, b] = color.map(round);
  if (kind === 'highlight') {
    return `q\n/GS0 gs\n${r} ${g} ${b} rg\n${round(rect.x0)} ${round(rect.y0)} ${round(w)} ${round(h)} re f\nQ\n`;
  }
  const y = kind === 'underline' ? rect.y0 + Math.min(2, h * 0.1) : rect.y0 + h / 2;
  return `q\n${r} ${g} ${b} RG\n${round(width)} w\n${round(rect.x0)} ${round(y)} m\n${round(rect.x1)} ${round(y)} l S\nQ\n`;
}

function ellipsePath(cx: number, cy: number, rx: number, ry: number): string {
  const k = 0.5522847498;
  const ox = rx * k;
  const oy = ry * k;
  const p = (n: number): number => round(n);
  return [
    `${p(cx - rx)} ${p(cy)} m`,
    `${p(cx - rx)} ${p(cy + oy)} ${p(cx - ox)} ${p(cy + ry)} ${p(cx)} ${p(cy + ry)} c`,
    `${p(cx + ox)} ${p(cy + ry)} ${p(cx + rx)} ${p(cy + oy)} ${p(cx + rx)} ${p(cy)} c`,
    `${p(cx + rx)} ${p(cy - oy)} ${p(cx + ox)} ${p(cy - ry)} ${p(cx)} ${p(cy - ry)} c`,
    `${p(cx - ox)} ${p(cy - ry)} ${p(cx - rx)} ${p(cy - oy)} ${p(cx - rx)} ${p(cy)} c`,
    'h',
  ].join('\n');
}

function roundRectPath(x: number, y: number, w: number, h: number, r: number): string {
  const p = (n: number): number => round(n);
  const k = r * 0.5523;
  return [
    `${p(x + r)} ${p(y)} m`,
    `${p(x + w - r)} ${p(y)} l`,
    `${p(x + w - r + k)} ${p(y)} ${p(x + w)} ${p(y + r - k)} ${p(x + w)} ${p(y + r)} c`,
    `${p(x + w)} ${p(y + h - r)} l`,
    `${p(x + w)} ${p(y + h - r + k)} ${p(x + w - r + k)} ${p(y + h)} ${p(x + w - r)} ${p(y + h)} c`,
    `${p(x + r)} ${p(y + h)} l`,
    `${p(x + r - k)} ${p(y + h)} ${p(x)} ${p(y + h - r + k)} ${p(x)} ${p(y + h - r)} c`,
    `${p(x)} ${p(y + r)} l`,
    `${p(x)} ${p(y + r - k)} ${p(x + r - k)} ${p(y)} ${p(x + r)} ${p(y)} c`,
    'h',
  ].join('\n');
}

function arrowHeadContent(tip: { x: number; y: number }, from: { x: number; y: number }, color: [number, number, number], width: number): string {
  const dx = tip.x - from.x;
  const dy = tip.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  const ux = dx / length;
  const uy = dy / length;
  const head = Math.max(7, width * 4.5);
  const spread = head * 0.45;
  const baseX = tip.x - ux * head;
  const baseY = tip.y - uy * head;
  const left = { x: baseX + -uy * spread, y: baseY + ux * spread };
  const right = { x: baseX + uy * spread, y: baseY - ux * spread };
  const [r, g, b] = color.map(round);
  return `q\n${r} ${g} ${b} rg\n${round(tip.x)} ${round(tip.y)} m\n${round(left.x)} ${round(left.y)} l\n${round(right.x)} ${round(right.y)} l h f\nQ\n`;
}

function createFormXObject(
  context: PDFDocument['context'],
  content: string,
  bbox: [number, number, number, number],
  resources?: PDFDict,
): ReturnType<typeof context.register> {
  const stream = context.stream(content, {});
  const dict = stream.dict;
  dict.set(PDFName.of('Type'), PDFName.of('XObject'));
  dict.set(PDFName.of('Subtype'), PDFName.of('Form'));
  dict.set(PDFName.of('FormType'), PDFNumber.of(1));
  dict.set(PDFName.of('BBox'), context.obj(bbox));
  dict.set(PDFName.of('Matrix'), context.obj([1, 0, 0, 1, 0, 0]));
  if (resources) dict.set(PDFName.of('Resources'), resources);
  return context.register(stream);
}

function setText(dict: PDFDict, key: string, value: string): void {
  dict.set(PDFName.of(key), PDFHexString.fromText(value));
}

function readText(dict: PDFDict, key: string): string | undefined {
  const value = dict.lookup(PDFName.of(key));
  if (value instanceof PDFHexString || value instanceof PDFString) return value.decodeText();
  return undefined;
}

function readNumbers(dict: PDFDict, key: string): number[] | undefined {
  const value = dict.lookup(PDFName.of(key));
  if (!(value instanceof PDFArray)) return undefined;
  const out: number[] = [];
  for (let i = 0; i < value.size(); i++) {
    const item = value.lookup(i);
    if (item instanceof PDFNumber) out.push(item.asNumber());
  }
  return out.length > 0 ? out : undefined;
}

function readName(dict: PDFDict, key: string): string | undefined {
  const value = dict.lookup(PDFName.of(key));
  return value instanceof PDFName ? value.decodeText() : undefined;
}

function readSubtype(dict: PDFDict): string | undefined {
  return readName(dict, 'Subtype');
}

function readAnnotationId(dict: PDFDict): string | undefined {
  return readText(dict, 'NM');
}

/** Removes annotations for which `drop` returns true and leaves every other entry untouched. */
function filterAnnots(page: PDFPage, drop: (dict: PDFDict) => boolean): void {
  const annots = page.node.Annots();
  if (!annots) return;
  const context = page.doc.context;
  const kept = context.obj([]) as PDFArray;
  let removed = 0;
  for (let i = 0; i < annots.size(); i++) {
    const entry = annots.get(i);
    const dict = context.lookup(entry);
    if (dict instanceof PDFDict && drop(dict)) {
      removed += 1;
      continue;
    }
    kept.push(entry);
  }
  if (removed > 0) page.node.set(PDFName.of('Annots'), kept);
}

function appendAnnot(page: PDFPage, dict: PDFDict): void {
  const context = page.doc.context;
  const annots = page.node.Annots();
  if (annots) {
    annots.push(context.register(dict));
    return;
  }
  const created = context.obj([]) as PDFArray;
  created.push(context.register(dict));
  page.node.set(PDFName.of('Annots'), created);
}

/** Ink and line annotations carry their own points; the /Rect must cover them too. */
function effectiveRect(spec: AnnotationSpec): { x: number; y: number; w: number; h: number } {
  const points = spec.points;
  if (!points || points.length < 4 || !['ink', 'line', 'arrow'].includes(spec.type)) {
    return { x: spec.x, y: spec.y, w: spec.w, h: spec.h };
  }
  let minX = spec.x;
  let minY = spec.y;
  let maxX = spec.x + spec.w;
  let maxY = spec.y + spec.h;
  for (let i = 0; i + 1 < points.length; i += 2) {
    minX = Math.min(minX, points[i]);
    maxX = Math.max(maxX, points[i]);
    minY = Math.min(minY, points[i + 1]);
    maxY = Math.max(maxY, points[i + 1]);
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

function pageBox(page: PDFPage): Box {
  const crop = page.getCropBox();
  return { x: crop.x, y: crop.y, width: crop.width, height: crop.height };
}

function baseDict(
  context: PDFDocument['context'],
  subtype: string,
  rect: ReturnType<typeof normalizedToRect>,
  spec: AnnotationSpec,
  options: WriteOptions,
): PDFDict {
  const dict = context.obj({
    Type: 'Annot',
    Subtype: subtype,
    Rect: [round(rect.x0), round(rect.y0), round(rect.x1), round(rect.y1)],
    F: 4,
    Border: [0, 0, 0],
  });
  setText(dict, 'NM', spec.id);
  // Ownership marker: ids alone are not proof that an object is ours, so removal and editing also require
  // this key. A third-party annotation that happens to use a `pdfcut-` id is therefore never touched.
  dict.set(PDFName.of('PDFCut'), PDFNumber.of(2));
  setText(dict, 'T', (spec.author ?? options.author ?? 'PDFCut').slice(0, 120));
  const created = spec.createdAt ? new Date(spec.createdAt) : options.createdAt ?? new Date();
  dict.set(PDFName.of('M'), PDFString.of(pdfDate(Number.isNaN(created.getTime()) ? new Date() : created)));
  if (spec.text) setText(dict, 'Contents', spec.text.slice(0, 4000));
  return dict;
}

function attachAppearance(dict: PDFDict, context: PDFDocument['context'], ref: ReturnType<typeof context.register>): void {
  const ap = context.obj({});
  ap.set(PDFName.of('N'), ref);
  dict.set(PDFName.of('AP'), ap);
}

export function validateLinkUrl(url: string): string | null {
  try {
    const parsed = new URL(url.trim());
    if (!['http:', 'https:', 'mailto:', 'tel:'].includes(parsed.protocol)) return null;
    if (parsed.protocol !== 'mailto:' && parsed.protocol !== 'tel:' && !parsed.hostname) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/** Writes annotation objects into the PDF, appending to /Annots and preserving everything else. */
export async function writeAnnotations(bytes: Uint8Array, specs: AnnotationSpec[], options: WriteOptions = {}): Promise<Uint8Array> {
  if (specs.length === 0 && (options.removeIds?.length ?? 0) === 0) return bytes;
  const doc = await loadPdf(bytes);
  const context = doc.context;
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();

  const remove = new Set(options.removeIds ?? []);
  const writeIds = new Set(specs.map((spec) => spec.id));
  for (const page of pages) {
    filterAnnots(page, (dict) => {
      if (!ownedByUs(dict)) return false;
      const id = readAnnotationId(dict);
      if (!id || !id.startsWith(PREFIX)) return false;
      return remove.has(id) || writeIds.has(id);
    });
  }

  for (const spec of specs) {
    const page = pages[spec.page];
    if (!page) continue;
    const box = pageBox(page);
    const rotation = page.getRotation().angle;
    const rect = normalizedToRect(box, rotation, effectiveRect(spec));
    const color = hexToRgb(spec.color);
    const stroke = Math.max(0.5, Math.min(24, spec.strokeWidth ?? 2));
    const opacity = Math.max(0.05, Math.min(1, spec.opacity ?? 1));
    const rgbArray = color.map(round);

    const subtype =
      spec.type === 'highlight' || spec.type === 'underline' || spec.type === 'strikethrough'
        ? { highlight: 'Highlight', underline: 'Underline', strikethrough: 'StrikeOut' }[spec.type]
        : spec.type === 'rect'
          ? 'Square'
          : spec.type === 'ellipse'
            ? 'Circle'
            : spec.type === 'line' || spec.type === 'arrow'
              ? 'Line'
              : spec.type === 'ink'
                ? 'Ink'
                : spec.type === 'freetext'
                  ? 'FreeText'
                  : spec.type === 'comment'
                    ? 'Text'
                    : spec.type === 'link'
                      ? 'Link'
                      : 'Stamp';

    const dict = baseDict(context, subtype, rect, spec, options);
    const resources = context.obj({});
    const fontDict = context.obj({});
    fontDict.set(PDFName.of('Helv'), font.ref);
    resources.set(PDFName.of('Font'), fontDict);

    if (MARKUP[subtype]) {
      const kind = MARKUP[subtype];
      dict.set(PDFName.of('C'), context.obj(rgbArray));
      dict.set(PDFName.of('CA'), PDFNumber.of(opacity));
      const ext = context.obj({});
      const gs = context.obj({});
      const state = context.obj({ Type: 'ExtGState', ca: round(opacity), CA: round(opacity) });
      gs.set(PDFName.of('GS0'), context.register(state));
      ext.set(PDFName.of('ExtGState'), gs);
      const quad = [rect.x0, rect.y1, rect.x1, rect.y1, rect.x0, rect.y0, rect.x1, rect.y0].map(round);
      dict.set(PDFName.of('QuadPoints'), context.obj(quad));
      const content = markupAppearance(color, rect, kind, stroke);
      const ap = createFormXObject(context, content, [rect.x0, rect.y0, rect.x1, rect.y1], ext);
      attachAppearance(dict, context, ap);
    } else if (spec.type === 'rect' || spec.type === 'ellipse') {
      dict.set(PDFName.of('C'), context.obj(rgbArray));
      if (spec.fill) dict.set(PDFName.of('IC'), context.obj(hexToRgb(spec.fill).map(round)));
      const border = context.obj({ W: round(stroke), S: 'S' });
      dict.set(PDFName.of('BS'), border);
      const width = rect.x1 - rect.x0;
      const height = rect.y1 - rect.y0;
      const content =
        spec.type === 'rect'
          ? `q\n${rgbArray.join(' ')} RG\n${round(stroke)} w\n${round(rect.x0)} ${round(rect.y0)} ${round(width)} ${round(height)} re S\nQ\n`
          : `q\n${rgbArray.join(' ')} RG\n${round(stroke)} w\n${ellipsePath(rect.x0 + width / 2, rect.y0 + height / 2, width / 2, height / 2)} S\nQ\n`;
      attachAppearance(dict, context, createFormXObject(context, content, [rect.x0, rect.y0, rect.x1, rect.y1]));
    } else if (spec.type === 'line' || spec.type === 'arrow') {
      const points = spec.points && spec.points.length >= 4 ? spec.points : [spec.x, spec.y, spec.x + spec.w, spec.y + spec.h];
      const from = normalizedPoint(box, rotation, points[0], points[1]);
      const to = normalizedPoint(box, rotation, points[2], points[3]);
      dict.set(PDFName.of('C'), context.obj(rgbArray));
      dict.set(PDFName.of('L'), context.obj([round(from.x), round(from.y), round(to.x), round(to.y)]));
      const ends = spec.type === 'arrow' ? ['None', 'OpenArrow'] : ['None', 'None'];
      dict.set(PDFName.of('LE'), context.obj(ends));
      dict.set(PDFName.of('BS'), context.obj({ W: round(stroke), S: 'S' }));
      const pad = Math.max(6, stroke * 4);
      const x0 = Math.min(from.x, to.x) - pad;
      const y0 = Math.min(from.y, to.y) - pad;
      const x1 = Math.max(from.x, to.x) + pad;
      const y1 = Math.max(from.y, to.y) + pad;
      let content = `q\n1 J\n${rgbArray.join(' ')} RG\n${round(stroke)} w\n${round(from.x)} ${round(from.y)} m\n${round(to.x)} ${round(to.y)} l S\nQ\n`;
      if (spec.type === 'arrow') content += arrowHeadContent(to, from, color, stroke);
      attachAppearance(dict, context, createFormXObject(context, content, [x0, y0, x1, y1]));
    } else if (spec.type === 'ink') {
      const points = spec.points ?? [];
      const userPoints = [];
      for (let i = 0; i + 1 < points.length; i += 2) {
        const point = normalizedPoint(box, rotation, points[i], points[i + 1]);
        userPoints.push(round(point.x), round(point.y));
      }
      dict.set(PDFName.of('C'), context.obj(rgbArray));
      dict.set(PDFName.of('BS'), context.obj({ W: round(stroke), S: 'S' }));
      const inkList = context.obj([]) as PDFArray;
      inkList.push(context.obj(userPoints));
      dict.set(PDFName.of('InkList'), inkList);
      let path = '';
      for (let i = 0; i + 1 < userPoints.length; i += 2) {
        path += `${userPoints[i]} ${userPoints[i + 1]} ${i === 0 ? 'm' : 'l'}\n`;
      }
      const content = `q\n1 J\n1 j\n${rgbArray.join(' ')} RG\n${round(stroke)} w\n${path}S\nQ\n`;
      attachAppearance(dict, context, createFormXObject(context, content, [rect.x0, rect.y0, rect.x1, rect.y1]));
    } else if (spec.type === 'freetext') {
      dict.set(PDFName.of('DA'), PDFString.of('/Helv 11 Tf 0 0 0 rg'));
      dict.set(PDFName.of('Q'), PDFNumber.of(0));
      const drFonts = context.obj({});
      drFonts.set(PDFName.of('Helv'), font.ref);
      const dr = context.obj({});
      dr.set(PDFName.of('Font'), drFonts);
      dict.set(PDFName.of('DR'), dr);
      const lines = wrapForAppearance(spec.text ?? '', rect.x1 - rect.x0, 11);
      const lineHeight = 13;
      let text = '';
      lines.forEach((line, index) => {
        text += `1 0 0 1 ${round(rect.x0 + 3)} ${round(rect.y1 - 14 - index * lineHeight)} Tm\n(${quoteLiteral(line)}) Tj\n`;
      });
      const content = `q\nBT\n/Helv 11 Tf\n0 0 0 rg\n${text}ET\nQ\n`;
      attachAppearance(dict, context, createFormXObject(context, content, [rect.x0, rect.y0, rect.x1, rect.y1], resources));
    } else if (spec.type === 'comment') {
      const size = Math.max(18, Math.min(rect.x1 - rect.x0, rect.y1 - rect.y0));
      dict.set(PDFName.of('Rect'), context.obj([round(rect.x0), round(rect.y1 - size), round(rect.x0 + size), round(rect.y1)]));
      dict.set(PDFName.of('Name'), PDFName.of('Comment'));
      dict.set(PDFName.of('Open'), context.obj(false));
      dict.set(PDFName.of('C'), context.obj(rgbArray));
      const x = rect.x0;
      const y = rect.y1 - size;
      const content = [
        'q',
        '1 0.93 0.55 rg',
        roundRectPath(x, y, size, size, 3),
        'f',
        '0.78 0.65 0.15 RG',
        '0.8 w',
        roundRectPath(x, y, size, size, 3),
        'S',
        '0.55 0.42 0.05 RG',
        '1 w',
        `${round(x + size * 0.22)} ${round(y + size * 0.66)} m ${round(x + size * 0.78)} ${round(y + size * 0.66)} l S`,
        `${round(x + size * 0.22)} ${round(y + size * 0.5)} m ${round(x + size * 0.78)} ${round(y + size * 0.5)} l S`,
        `${round(x + size * 0.22)} ${round(y + size * 0.34)} m ${round(x + size * 0.6)} ${round(y + size * 0.34)} l S`,
        'Q',
      ].join('\n');
      attachAppearance(dict, context, createFormXObject(context, content, [x, y, x + size, y + size]));
    } else if (spec.type === 'link') {
      const href = validateLinkUrl(spec.url ?? '');
      if (!href) continue;
      const action = context.obj({ S: 'URI' });
      action.set(PDFName.of('URI'), PDFString.of(href));
      dict.set(PDFName.of('A'), action);
      dict.set(PDFName.of('Border'), context.obj([0, 0, 0]));
      dict.set(PDFName.of('H'), PDFName.of('I'));
    } else {
      // Image stamp: the image becomes the appearance stream of a /Stamp annotation.
      if (!spec.image) continue;
      const image = spec.image.kind === 'png' ? await doc.embedPng(spec.image.bytes) : await doc.embedJpg(spec.image.bytes);
      const width = rect.x1 - rect.x0;
      const height = rect.y1 - rect.y0;
      const xobjects = context.obj({});
      xobjects.set(PDFName.of('Im0'), image.ref);
      const stampResources = context.obj({});
      stampResources.set(PDFName.of('XObject'), xobjects);
      const content = `q\n${round(width)} 0 0 ${round(height)} ${round(rect.x0)} ${round(rect.y0)} cm\n/Im0 Do\nQ\n`;
      attachAppearance(dict, context, createFormXObject(context, content, [rect.x0, rect.y0, rect.x1, rect.y1], stampResources));
    }

    appendAnnot(page, dict);
  }

  return doc.save();
}

function wrapForAppearance(text: string, width: number, size: number): string[] {
  const maxChars = Math.max(8, Math.floor(width / (size * 0.52)));
  const lines: string[] = [];
  for (const paragraph of winAnsi(text).split(/\r?\n/)) {
    if (!paragraph.trim()) {
      lines.push('');
      continue;
    }
    let current = '';
    for (const word of paragraph.split(/\s+/)) {
      const trial = current ? `${current} ${word}` : word;
      if (trial.length <= maxChars) current = trial;
      else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines.slice(0, 40);
}

// ---------------------------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------------------------

function typeOfSubtype(subtype: string | undefined, arrow: boolean): AnnotationType | 'other' {
  switch (subtype) {
    case 'Highlight':
      return 'highlight';
    case 'Underline':
      return 'underline';
    case 'StrikeOut':
      return 'strikethrough';
    case 'Square':
      return 'rect';
    case 'Circle':
      return 'ellipse';
    case 'Line':
      return arrow ? 'arrow' : 'line';
    case 'Ink':
      return 'ink';
    case 'FreeText':
      return 'freetext';
    case 'Text':
      return 'comment';
    case 'Link':
      return 'link';
    case 'Stamp':
      return 'stamp';
    default:
      return 'other';
  }
}

/** Reads every annotation on every page, ours and third-party alike, in normalised coordinates. */
export async function readAnnotations(bytes: Uint8Array): Promise<AnnotationInfo[]> {
  const doc = await loadPdf(bytes);
  const out: AnnotationInfo[] = [];
  doc.getPages().forEach((page, pageIndex) => {
    const annots = page.node.Annots();
    if (!annots) return;
    const box = pageBox(page);
    const rotation = page.getRotation().angle;
    for (let i = 0; i < annots.size(); i++) {
      const dict = doc.context.lookup(annots.get(i));
      if (!(dict instanceof PDFDict)) continue;
      const subtype = readSubtype(dict);
      if (!subtype) continue;
      // Form widgets belong to the Forms tool and popups are children of comments.
      if (subtype === 'Widget' || subtype === 'Popup') continue;
      let rect = readNumbers(dict, 'Rect');
      if ((!rect || rect.length < 4) && subtype === 'Highlight') {
        const quads = readNumbers(dict, 'QuadPoints');
        if (quads && quads.length >= 8) {
          const xs = quads.filter((_, index) => index % 2 === 0);
          const ys = quads.filter((_, index) => index % 2 === 1);
          rect = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
        }
      }
      if (!rect || rect.length < 4) continue;
      const geometry = rectToNormalized(box, rotation, { x0: rect[0], y0: rect[1], x1: rect[2], y1: rect[3] });
      const id = readAnnotationId(dict) ?? `external-${pageIndex}-${i}`;
      const author = readText(dict, 'T');
      const type = typeOfSubtype(subtype, readArrowEnd(dict));
      const opacity = (() => {
        const value = dict.lookup(PDFName.of('CA'));
        return value instanceof PDFNumber ? value.asNumber() : undefined;
      })();
      const strokeWidth = (() => {
        const bs = dict.lookup(PDFName.of('BS'));
        if (bs instanceof PDFDict) {
          const width = bs.lookup(PDFName.of('W'));
          if (width instanceof PDFNumber) return width.asNumber();
        }
        return undefined;
      })();

      const points: number[] | undefined = (() => {
        if (type === 'ink') {
          const list = dict.lookup(PDFName.of('InkList'));
          if (!(list instanceof PDFArray) || list.size() === 0) return undefined;
          const first = list.lookup(0);
          if (!(first instanceof PDFArray)) return undefined;
          const numbers: number[] = [];
          for (let k = 0; k < first.size(); k++) {
            const number = first.lookup(k);
            if (number instanceof PDFNumber) numbers.push(number.asNumber());
          }
          const normalised: number[] = [];
          for (let k = 0; k + 1 < numbers.length; k += 2) {
            const [nx, ny] = userToNormalized(box, rotation, numbers[k], numbers[k + 1]);
            normalised.push(nx, ny);
          }
          return normalised;
        }
        if (type === 'line' || type === 'arrow') {
          const line = readNumbers(dict, 'L');
          if (!line || line.length < 4) return undefined;
          const [ax, ay] = userToNormalized(box, rotation, line[0], line[1]);
          const [bx, by] = userToNormalized(box, rotation, line[2], line[3]);
          return [ax, ay, bx, by];
        }
        return undefined;
      })();

      const url = (() => {
        const action = dict.lookup(PDFName.of('A'));
        if (action instanceof PDFDict) {
          const uri = action.lookup(PDFName.of('URI'));
          if (uri instanceof PDFString || uri instanceof PDFHexString) return uri.decodeText();
        }
        return undefined;
      })();

      const editableType = ['highlight', 'underline', 'strikethrough', 'rect', 'ellipse', 'line', 'arrow', 'ink', 'freetext', 'comment', 'link'].includes(type);
      out.push({
        id,
        page: pageIndex,
        type,
        subtype,
        ...geometry,
        color: rgbToHex(readNumbers(dict, 'C')),
        opacity,
        strokeWidth,
        text: readText(dict, 'Contents'),
        author,
        createdAt: readText(dict, 'M'),
        url,
        points,
        editable: id.startsWith(PREFIX) && editableType && ownedByUs(dict),
      });
    }
  });
  return out;
}

function userToNormalized(box: Box, rotation: number, x: number, y: number): [number, number] {
  const u = (x - box.x) / box.width;
  const v = 1 - (y - box.y) / box.height;
  return unitToDisplay(u, v, snapRotation(rotation));
}

function readArrowEnd(dict: PDFDict): boolean {
  const ends = dict.lookup(PDFName.of('LE'));
  if (!(ends instanceof PDFArray)) return false;
  for (let i = 0; i < ends.size(); i++) {
    const name = ends.lookup(i);
    if (name instanceof PDFName && /arrow/i.test(name.decodeText())) return true;
  }
  return false;
}

// ---------------------------------------------------------------------------------------------
// Flattening
// ---------------------------------------------------------------------------------------------

/**
 * Burns visual annotations into the page content and removes **only** those PDFCut objects.
 * Existing third-party annotations stay untouched. Links remain link objects because they have no
 * visual appearance to burn (a flattened link would simply stop working).
 */
export async function flattenAnnotations(bytes: Uint8Array, specs: AnnotationSpec[], options: WriteOptions = {}): Promise<Uint8Array> {
  if (specs.length === 0 && (options.removeIds?.length ?? 0) === 0) return bytes;
  const doc = await loadPdf(bytes);
  const helv = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  const removeIds = new Set<string>(options.removeIds ?? []);

  for (const spec of specs) {
    const page = pages[spec.page];
    if (!page) continue;
    const box = pageBox(page);
    const rotation = page.getRotation().angle;
    const rect = normalizedToRect(box, rotation, effectiveRect(spec));
    const color = hexToRgb(spec.color);
    const stroke = Math.max(0.5, Math.min(24, spec.strokeWidth ?? 2));
    const width = rect.x1 - rect.x0;
    const height = rect.y1 - rect.y0;

    switch (spec.type) {
      case 'highlight':
        page.drawRectangle({ x: rect.x0, y: rect.y0, width, height, color: rgb(...color), opacity: Math.min(0.6, spec.opacity ?? 0.35) });
        removeIds.add(spec.id);
        break;
      case 'underline':
      case 'strikethrough': {
        const y = spec.type === 'underline' ? rect.y0 + Math.min(2, height * 0.1) : rect.y0 + height / 2;
        page.drawLine({ start: { x: rect.x0, y }, end: { x: rect.x1, y }, thickness: stroke, color: rgb(...color) });
        removeIds.add(spec.id);
        break;
      }
      case 'rect':
        bodyRect(page, rect, color, stroke, spec.fill, spec.opacity);
        removeIds.add(spec.id);
        break;
      case 'ellipse': {
        const rx = width / 2;
        const ry = height / 2;
        page.drawEllipse({
          x: rect.x0 + rx,
          y: rect.y0 + ry,
          xScale: rx,
          yScale: ry,
          borderColor: rgb(...color),
          borderWidth: stroke,
          opacity: spec.opacity ?? 1,
          ...(spec.fill ? { color: rgb(...hexToRgb(spec.fill)) } : {}),
        });
        removeIds.add(spec.id);
        break;
      }
      case 'line':
      case 'arrow': {
        const points = spec.points && spec.points.length >= 4 ? spec.points : [spec.x, spec.y, spec.x + spec.w, spec.y + spec.h];
        const from = normalizedPoint(box, rotation, points[0], points[1]);
        const to = normalizedPoint(box, rotation, points[2], points[3]);
        page.drawLine({ start: from, end: to, thickness: stroke, color: rgb(...color) });
        if (spec.type === 'arrow') drawArrowHead(page, from, to, color, stroke);
        removeIds.add(spec.id);
        break;
      }
      case 'ink': {
        const points = spec.points ?? [];
        for (let i = 0; i + 3 < points.length; i += 2) {
          page.drawLine({
            start: normalizedPoint(box, rotation, points[i], points[i + 1]),
            end: normalizedPoint(box, rotation, points[i + 2], points[i + 3]),
            thickness: stroke,
            color: rgb(...color),
          });
        }
        removeIds.add(spec.id);
        break;
      }
      case 'freetext': {
        const size = Math.max(7, Math.min(12, height / 2.4));
        const lines = wrapText(spec.text ?? '', width - 6, size, helv);
        lines.forEach((line, index) => {
          page.drawText(line, {
            x: rect.x0 + 3,
            y: rect.y1 - size - 3 - index * (size * 1.25),
            size,
            font: helv,
            color: rgb(...color),
          });
        });
        removeIds.add(spec.id);
        break;
      }
      case 'comment':
        // A sticky note is a comment, not a mark on the page: keep the object so the text survives.
        break;
      case 'stamp': {
        if (spec.image) {
          const image = spec.image.kind === 'png' ? await doc.embedPng(spec.image.bytes) : await doc.embedJpg(spec.image.bytes);
          page.drawImage(image, { x: rect.x0, y: rect.y0, width, height });
          removeIds.add(spec.id);
        }
        break;
      }
      case 'link':
        // A link has no appearance; keep it as an interactive object.
        break;
    }
  }

  for (const page of pages) {
    filterAnnots(page, (dict) => {
      if (!ownedByUs(dict)) return false;
      const id = readAnnotationId(dict);
      return Boolean(id && id.startsWith(PREFIX) && removeIds.has(id));
    });
  }

  const saved = await doc.save();
  const carried = specs.filter((spec) => spec.type === 'comment' || spec.type === 'link');
  return carried.length > 0 ? writeAnnotations(saved, carried, options) : saved;
}

function bodyRect(page: PDFPage, rect: ReturnType<typeof normalizedToRect>, color: [number, number, number], stroke: number, fill: string | undefined, opacity: number | undefined): void {
  page.drawRectangle({
    x: rect.x0,
    y: rect.y0,
    width: rect.x1 - rect.x0,
    height: rect.y1 - rect.y0,
    borderColor: rgb(...color),
    borderWidth: stroke,
    opacity: opacity ?? 1,
    ...(fill ? { color: rgb(...hexToRgb(fill)) } : {}),
  });
}

function drawArrowHead(page: PDFPage, from: { x: number; y: number }, to: { x: number; y: number }, color: [number, number, number], stroke: number): void {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  const ux = dx / length;
  const uy = dy / length;
  const head = Math.max(7, stroke * 4.5);
  const spread = head * 0.45;
  const base = { x: to.x - ux * head, y: to.y - uy * head };
  page.drawLine({ start: to, end: { x: base.x - uy * spread, y: base.y + ux * spread }, thickness: stroke, color: rgb(...color) });
  page.drawLine({ start: to, end: { x: base.x + uy * spread, y: base.y - ux * spread }, thickness: stroke, color: rgb(...color) });
}

function wrapText(text: string, width: number, size: number, font: PDFFont): string[] {
  const lines: string[] = [];
  for (const paragraph of winAnsi(text).split(/\r?\n/)) {
    if (!paragraph.trim()) {
      lines.push('');
      continue;
    }
    let current = '';
    for (const word of paragraph.split(/\s+/)) {
      const trial = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(trial, size) <= width) current = trial;
      else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines.slice(0, 60);
}

function ownedByUs(dict: PDFDict): boolean {
  const marker = dict.lookup(PDFName.of('PDFCut'));
  return marker instanceof PDFNumber && marker.asNumber() >= 1;
}

/** Deterministic-enough unique id; callers may supply their own (tests do). */
export function annotationId(seed = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`): string {
  return `${PREFIX}${seed}`;
}
