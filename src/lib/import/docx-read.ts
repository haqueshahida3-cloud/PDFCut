// Word (.docx) reader.
//
// WordprocessingML stores the story as a list of paragraphs and tables. This reader keeps what the
// layout engine can draw faithfully — headings, body text, bold/italic runs, bullet and numbered list
// items, simple tables and explicit page breaks — and records a warning for the parts it cannot
// reproduce (images, charts, footnotes, text boxes).
import type JSZip from 'jszip';
import {
  child,
  childrenNamed,
  documentRoot,
  findPath,
  isOn,
  parseXml,
  textContent,
  type XmlNode,
} from './xml-parse';
import { openPackage, readPart } from './zip';
import {
  paragraph,
  textOfRuns,
  type BlockStyle,
  type DocBlock,
  type ImportedDoc,
  type ParaBlock,
  type Run,
  type TableBlock,
  type TableCell,
} from './types';

interface NumberingLevel {
  format: string;
}

const RUN_CONTAINERS = new Set([
  'w:hyperlink',
  'w:ins',
  'w:smartTag',
  'w:fldSimple',
  'w:sdt',
  'w:sdtContent',
  'w:customXml',
  'w:dir',
  'w:bdo',
]);

const PAGE_SIZE_WARNING = 200_000;

/** Paragraph styles such as List Number / List Bullet store their numbering in styles.xml, not in the paragraph. */
function numberingForStyles(xml: string | null): Map<string, { numId: string; ilvl: string }> {
  const map = new Map<string, { numId: string; ilvl: string }>();
  if (!xml) return map;
  const root = documentRoot(parseXml(xml));
  for (const style of childrenNamed(root, 'w:style')) {
    const id = style.attrs['w:styleId'];
    const numPr = findPath(style, 'w:pPr/w:numPr');
    const numId = numPr ? findPath(numPr, 'w:numId')?.attrs['w:val'] : undefined;
    if (!id || !numId) continue;
    map.set(id, { numId, ilvl: findPath(numPr!, 'w:ilvl')?.attrs['w:val'] ?? '0' });
  }
  return map;
}

function levelsForNumberingId(xml: string | null): Map<string, NumberingLevel[]> {
  const map = new Map<string, NumberingLevel[]>();
  if (!xml) return map;
  const root = documentRoot(parseXml(xml));
  const abstracts = new Map<string, NumberingLevel[]>();
  for (const abs of childrenNamed(root, 'w:abstractNum')) {
    const levels: NumberingLevel[] = [];
    for (const lvl of childrenNamed(abs, 'w:lvl')) {
      const index = Number(lvl.attrs['w:ilvl'] ?? 0);
      const format = child(lvl, 'w:numFmt')?.attrs['w:val'] ?? 'decimal';
      levels[index] = { format };
    }
    abstracts.set(abs.attrs['w:abstractNumId'] ?? '', levels);
  }
  for (const num of childrenNamed(root, 'w:num')) {
    const abstractId = findPath(num, 'w:abstractNumId')?.attrs['w:val'] ?? '';
    const levels = abstracts.get(abstractId) ?? [{ format: 'decimal' }];
    map.set(num.attrs['w:numId'] ?? '', levels);
  }
  return map;
}

function collectRuns(node: XmlNode, bold = false, italic = false, out: Run[] = []): Run[] {
  for (const element of node.children) {
    if (element.name === 'w:r') {
      const props = child(element, 'w:rPr');
      const runStyle = child(props, 'w:rStyle')?.attrs['w:val'] ?? '';
      const isBold = bold || isOn(child(props, 'w:b')) || isOn(child(props, 'w:bCs')) || /strong/i.test(runStyle);
      const isItalic = italic || isOn(child(props, 'w:i')) || isOn(child(props, 'w:iCs')) || /emphasis/i.test(runStyle);
      for (const part of element.children) {
        if (part.name === 'w:t') {
          if (part.text) out.push({ text: part.text, bold: isBold || undefined, italic: isItalic || undefined });
        } else if (part.name === 'w:tab') {
          out.push({ text: ' ' });
        } else if (part.name === 'w:br' || part.name === 'w:cr') {
          out.push({ text: '\n' });
        } else if (part.name === 'w:noBreakHyphen') {
          out.push({ text: '-' });
        } else if (part.name === 'w:softHyphen') {
          out.push({ text: '' });
        }
      }
      continue;
    }
    if (RUN_CONTAINERS.has(element.name)) collectRuns(element, bold, italic, out);
  }
  return out;
}

function styleFromParagraph(props: XmlNode | undefined): { style: BlockStyle; outline: number | null } {
  const id = (child(props, 'w:pStyle')?.attrs['w:val'] ?? '').trim();
  const lower = id.toLowerCase();
  const outlineRaw = child(props, 'w:outlineLvl')?.attrs['w:val'];
  const outline = outlineRaw === undefined ? null : Number(outlineRaw);

  if (lower === 'title' || lower === 'documenttitle') return { style: 'title', outline };
  if (lower === 'subtitle') return { style: 'body', outline };
  if (lower.includes('quote') || lower.includes('intensequote')) return { style: 'quote', outline };

  const heading = /^heading\s*([1-9])$/.exec(lower) ?? /^überschrift\s*([1-9])$/.exec(lower) ?? /^titre\s*([1-9])$/.exec(lower);
  if (heading) {
    const level = Number(heading[1]);
    return { style: level === 1 ? 'heading1' : level === 2 ? 'heading2' : 'heading3', outline };
  }
  if (outline !== null && Number.isFinite(outline)) {
    if (outline === 0) return { style: 'heading1', outline };
    if (outline === 1) return { style: 'heading2', outline };
    if (outline === 2) return { style: 'heading3', outline };
  }
  return { style: 'body', outline };
}

function hasPageBreak(paragraphNode: XmlNode): boolean {
  if (child(child(paragraphNode, 'w:pPr'), 'w:pageBreakBefore') !== undefined) return true;
  const breaks = paragraphNode.children.filter((c) => c.name === 'w:r');
  for (const run of breaks) {
    for (const part of run.children) {
      if (part.name === 'w:br' && (part.attrs['w:type'] ?? '') === 'page') return true;
    }
  }
  return false;
}

function tableCell(tc: XmlNode): TableCell {
  const props = child(tc, 'w:tcPr');
  const paragraphs = childrenNamed(tc, 'w:p');
  const runs: Run[] = [];
  let align: TableCell['align'];
  paragraphs.forEach((p, index) => {
    const pPr = child(p, 'w:pPr');
    const jc = child(pPr, 'w:jc')?.attrs['w:val'];
    if (index === 0 && jc) align = jc === 'right' || jc === 'end' ? 'right' : jc === 'center' ? 'center' : 'left';
    const collected = collectRuns(p);
    if (index > 0 && runs.length > 0) runs.push({ text: '\n' });
    runs.push(...collected);
  });
  const allBold = runs.length > 0 && runs.every((r) => r.bold || !r.text.trim());
  const shade = child(props, 'w:shd')?.attrs['w:fill'];
  const cell: TableCell = { runs, align };
  if (allBold) cell.header = true;
  if (shade && /^[0-9a-f]{6}$/i.test(shade) && shade.toLowerCase() !== 'ffffff') cell.header = cell.header ?? false;
  return cell;
}

function tableOf(tbl: XmlNode): TableBlock | null {
  const rows = childrenNamed(tbl, 'w:tr').map((tr) =>
    childrenNamed(tr, 'w:tc').map((tc) => tableCell(tc)),
  );
  if (rows.length === 0) return null;
  const firstRow = childrenNamed(tbl, 'w:tr')[0];
  const repeatHeader = findPath(firstRow, 'w:trPr/w:tblHeader') !== undefined;
  const lookHeader = findPath(tbl, 'w:tblPr/w:tblLook')?.attrs['w:firstRow'] === '1';
  const header = repeatHeader || lookHeader || rows[0].some((cell) => cell.header);
  return { kind: 'table', rows, header };
}

/** Bullet or number marker; Word stores the format in numbering.xml. */
function listInfo(
  numId: string,
  ilvl: string,
  numbering: Map<string, NumberingLevel[]>,
  counters: Map<string, number>,
  styleId: string,
): ParaBlock['list'] | null {
  if (!numId || numId === '0') return null;
  const parsed = Number(ilvl);
  const level = Math.min(4, Math.max(0, Number.isFinite(parsed) ? parsed : 0));
  const format = numbering.get(numId)?.[level]?.format ?? (styleId.toLowerCase().includes('bullet') ? 'bullet' : 'decimal');
  const ordered = !['bullet', 'none'].includes(format);
  const key = `${numId}:${level}`;
  const next = (counters.get(key) ?? 0) + 1;
  counters.set(key, next);
  return { ordered, marker: ordered ? `${next}.` : '•', level };
}

export async function readDocx(bytes: Uint8Array, fallbackTitle: string): Promise<ImportedDoc> {
  const zip: JSZip = await openPackage(bytes, 'Word');
  const documentXml = await readPart(zip, 'word/document.xml');
  if (!documentXml) {
    throw new Error(
      'This file has no word/document.xml. Old .doc files are not supported — save the document as .docx in Word first.',
    );
  }

  const root = documentRoot(parseXml(documentXml));
  const body = findPath(root, 'w:body') ?? findPath(root, 'w:document/w:body');
  if (!body) throw new Error('This Word file has no document body. The file may be damaged.');

  const numbering = levelsForNumberingId(await readPart(zip, 'word/numbering.xml'));
  const styleNumbering = numberingForStyles(await readPart(zip, 'word/styles.xml'));
  let counters = new Map<string, number>();
  const blocks: DocBlock[] = [];
  const warnings = new Set<string>();
  let drawings = 0;

  for (const element of body.children) {
    if (element.name === 'w:p') {
      const props = child(element, 'w:pPr');
      const { style } = styleFromParagraph(props);
      const styleId = child(props, 'w:pStyle')?.attrs['w:val'] ?? '';
      const isListStyle = styleId.toLowerCase().includes('list');
      const runs = collectRuns(element);
      let text = textOfRuns(runs);

      // Some producers write the bullet character itself instead of numbering properties.
      let marker: string | null = null;
      if (!child(props, 'w:numPr') && (isListStyle || /^[•▪◦‣·●○■□–—-]\s+/.test(text) || /^\d{1,3}[.)]\s+/.test(text))) {
        const bullet = /^[•▪◦‣·●○■□–—-]\s+/.exec(text);
        if (bullet) {
          marker = '•';
          runs[0] = { ...runs[0], text: runs[0].text.replace(bullet[0], '') };
        } else {
          const ordered = /^\d{1,3}[.)]\s+/.exec(text);
          if (ordered) {
            marker = ordered[0].trim();
            runs[0] = { ...runs[0], text: runs[0].text.replace(ordered[0], '') };
          }
        }
        text = textOfRuns(runs);
      }

      const numPr = child(props, 'w:numPr');
      const styleNum = styleId ? styleNumbering.get(styleId) : undefined;
      const numId = (numPr ? findPath(numPr, 'w:numId')?.attrs['w:val'] : undefined) ?? styleNum?.numId ?? '';
      const ilvl = (numPr ? findPath(numPr, 'w:ilvl')?.attrs['w:val'] : undefined) ?? styleNum?.ilvl ?? '0';
      const list = listInfo(numId, ilvl, numbering, counters, styleId);
      if (list && marker && list.marker === '•') list.marker = marker;
      const built = paragraph(runs, style, list ?? (marker ? { ordered: /\d/.test(marker), marker, level: 0 } : undefined));

      const breaksBefore = child(props, 'w:pageBreakBefore') !== undefined;
      if (breaksBefore && blocks.length > 0) blocks.push({ kind: 'break' });
      if (built) blocks.push(built);
      if (!built && !list) counters = new Map();
      if (hasPageBreak(element) && !breaksBefore) blocks.push({ kind: 'break' });

      if (element.children.some((c) => c.name === 'w:r')) {
        for (const drawing of element.children) {
          if (drawing.name === 'w:r') {
            drawings += drawing.children.filter((c) => c.name === 'w:drawing' || c.name === 'w:pict').length;
          }
        }
      }
    } else if (element.name === 'w:tbl') {
      counters = new Map();
      const table = tableOf(element);
      if (table) blocks.push(table);
    }
  }

  // Trailing page breaks would produce a blank last page.
  while (blocks.length > 0 && blocks[blocks.length - 1].kind === 'break') blocks.pop();

  if (drawings > 0) {
    warnings.add(
      `${drawings} image${drawings === 1 ? '' : 's'} or chart${drawings === 1 ? '' : 's'} were not copied: PDFCut imports text, lists and tables.`,
    );
  }
  const notes = await readPart(zip, 'word/footnotes.xml');
  if (notes && /<w:footnote[^>]*w:id="[1-9]/.test(notes)) {
    warnings.add('Footnotes were not imported.');
  }
  if (body.children.some((c) => c.name === 'w:sectPr' && /headerReference|footerReference/.test(textContent(c)))) {
    warnings.add('Headers and footers were not imported.');
  }
  if (blocks.length === 0) {
    warnings.add('No text was found in this Word file. It may contain only images, or the content may be in a text box.');
  }
  if (blocks.length > PAGE_SIZE_WARNING) {
    throw new Error('This document is too large to lay out as a PDF (more than 200,000 blocks).');
  }

  const coreXml = await readPart(zip, 'docProps/core.xml');
  const core = coreXml ? documentRoot(parseXml(coreXml)) : undefined;
  const coreTitle = core ? textContent(findPath(core, 'title')) : '';
  const author = core ? textContent(findPath(core, 'creator')) : '';

  return {
    title: coreTitle.trim() || fallbackTitle,
    author: author.trim() || undefined,
    blocks,
    warnings: [...warnings],
  };
}
