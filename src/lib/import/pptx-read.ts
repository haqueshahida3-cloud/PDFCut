// PowerPoint (.pptx) reader.
//
// Every slide becomes a section: the title placeholder is drawn as a heading, body placeholders become
// paragraphs and bullets (indentation is kept), and real PowerPoint tables stay tables. Pictures, charts,
// SmartArt, animations and speaker notes are not imported — the reader says so instead of silently
// dropping them.
import type JSZip from 'jszip';
import { child, childrenNamed, documentRoot, findPath, parseXml, type XmlNode } from './xml-parse';
import { openPackage, readPart, resolvePartPath } from './zip';
import {
  paragraph,
  plainRuns,
  type DocBlock,
  type ImportedDoc,
  type Run,
  type TableBlock,
  type TableCell,
} from './types';

const MAX_SLIDES = 500;

function paragraphRuns(p: XmlNode): Run[] {
  const runs: Run[] = [];
  for (const element of p.children) {
    if (element.name === 'a:r' || element.name === 'a:fld') {
      if (element.name === 'a:fld' && ['slidenum', 'datetime'].includes(element.attrs.type ?? '')) continue;
      const props = child(element, 'a:rPr');
      const bold = props?.attrs.b === '1';
      const italic = props?.attrs.i === '1';
      for (const t of childrenNamed(element, 'a:t')) {
        if (t.text) runs.push({ text: t.text, bold: bold || undefined, italic: italic || undefined });
      }
    } else if (element.name === 'a:br') {
      runs.push({ text: '\n' });
    }
  }
  return runs;
}

function textRuns(body: XmlNode | undefined): Run[][] {
  if (!body) return [];
  return childrenNamed(body, 'a:p').map((p) => paragraphRuns(p));
}

function levelOf(p: XmlNode): number {
  const value = Number(child(p, 'a:pPr')?.attrs.lvl ?? 0);
  return Number.isFinite(value) ? Math.min(4, Math.max(0, value)) : 0;
}

function isBullet(p: XmlNode): boolean {
  const props = child(p, 'a:pPr');
  if (!props) return false;
  return child(props, 'a:buChar') !== undefined || child(props, 'a:buAutoNum') !== undefined || child(props, 'a:buBlip') !== undefined;
}

function tableOf(tbl: XmlNode): TableBlock | null {
  const rows: TableCell[][] = [];
  for (const tr of childrenNamed(tbl, 'a:tr')) {
    const cells: TableCell[] = childrenNamed(tr, 'a:tc').map((tc) => {
      const paragraphs = textRuns(findPath(tc, 'a:txBody'));
      const runs: Run[] = [];
      paragraphs.forEach((runsOfParagraph, index) => {
        if (index > 0 && runs.length > 0) runs.push({ text: '\n' });
        runs.push(...runsOfParagraph);
      });
      const cell: TableCell = { runs };
      const align = child(tc, 'a:tcPr')?.attrs.algn;
      if (align === 'r') cell.align = 'right';
      else if (align === 'ctr') cell.align = 'center';
      if (runs.length > 0 && runs.every((r) => r.bold || !r.text.trim())) cell.header = true;
      return cell;
    });
    if (cells.length > 0) rows.push(cells);
  }
  if (rows.length === 0) return null;
  const styleFirstRow = child(tbl, 'a:tblPr')?.attrs.firstRow === '1';
  const table: TableBlock = { kind: 'table', rows, header: styleFirstRow || rows[0].some((cell) => cell.header) };
  const columns = childrenNamed(child(tbl, 'a:tblGrid'), 'a:gridCol');
  const widths = columns.map((col) => Number(col.attrs.w ?? 0) / 12_700);
  if (widths.length > 0 && widths.every((w) => w > 0)) table.widths = widths;
  return table;
}

interface ShapeText {
  title: boolean;
  paragraphs: Array<{ runs: Run[]; level: number; bullet: boolean }>;
}

function shapeParagraphs(shape: XmlNode): ShapeText {
  const placeholder = findPath(shape, 'p:nvSpPr/p:nvPr/p:ph');
  const type = placeholder?.attrs.type ?? '';
  const title = type === 'title' || type === 'ctrTitle';
  // Body placeholders inherit their bullet from the layout/master, so the paragraph XML alone has none.
  // PowerPoint often writes only `idx` (the type lives on the layout), hence the placeholder-presence check.
  const decorative = ['subTitle', 'dt', 'ftr', 'sldNum', 'pic', 'chart', 'tbl'].includes(type);
  const autoBullet = placeholder !== undefined && !title && !decorative;
  const body = findPath(shape, 'p:txBody');
  const paragraphs = childrenNamed(body, 'a:p').map((p) => ({
    runs: paragraphRuns(p),
    level: levelOf(p),
    bullet: autoBullet || isBullet(p),
  }));
  return { title, paragraphs };
}

export async function readPptx(bytes: Uint8Array, fallbackTitle: string): Promise<ImportedDoc> {
  const zip: JSZip = await openPackage(bytes, 'PowerPoint');
  const presentationXml = await readPart(zip, 'ppt/presentation.xml');
  if (!presentationXml) {
    throw new Error(
      'This file has no ppt/presentation.xml. Old .ppt files are not supported — save the presentation as .pptx in PowerPoint first.',
    );
  }

  const presentation = documentRoot(parseXml(presentationXml));
  const relsXml = await readPart(zip, 'ppt/_rels/presentation.xml.rels');
  const targets = new Map<string, string>();
  if (relsXml) {
    for (const rel of childrenNamed(documentRoot(parseXml(relsXml)), 'Relationship')) targets.set(rel.attrs.Id ?? '', rel.attrs.Target ?? '');
  }

  const slideIds = childrenNamed(findPath(presentation, 'p:sldIdLst') ?? presentation, 'p:sldId');
  const warnings = new Set<string>();
  const blocks: DocBlock[] = [];
  let pictures = 0;
  let notes = false;

  for (const slideId of slideIds.slice(0, MAX_SLIDES)) {
    const target = targets.get(slideId.attrs['r:id'] ?? '');
    if (!target) continue;
    const slideXml = await readPart(zip, resolvePartPath('ppt/presentation.xml', target));
    if (!slideXml) continue;
    const slide = documentRoot(parseXml(slideXml));
    const tree = findPath(slide, 'p:cSld/p:spTree');
    if (!tree) continue;

    pictures += slideXml.split('<p:pic').length - 1;
    if (slideXml.includes('<p:notes')) notes = true;

    const shapes: XmlNode[] = [];
    const tables: TableBlock[] = [];
    const visit = (node: XmlNode): void => {
      for (const element of node.children) {
        if (element.name === 'p:sp') shapes.push(element);
        else if (element.name === 'p:grpSp') visit(element);
        else if (element.name === 'p:graphicFrame') {
          const table = findPath(element, 'a:graphic/a:graphicData/a:tbl');
          if (table) {
            const built = tableOf(table);
            if (built) tables.push(built);
          }
        }
      }
    };
    visit(tree);

    const titleShape = shapes.find((shape) => shapeParagraphs(shape).title);
    const titleText = titleShape
      ? textOfParagraphs(shapeParagraphs(titleShape).paragraphs)
      : textOfParagraphs(shapeParagraphs(shapes[0] ?? { name: '', attrs: {}, children: [], text: '' }).paragraphs);

    if (blocks.length > 0) blocks.push({ kind: 'break' });
    const heading = paragraph(plainRuns(titleText), 'heading1');
    if (heading) blocks.push(heading);

    for (const shape of shapes) {
      if (shape === titleShape) continue;
      const { paragraphs } = shapeParagraphs(shape);
      for (const item of paragraphs) {
        if (titleText && textOfParagraphs([item]).trim() === titleText) continue;
        const built = paragraph(
          item.runs,
          'body',
          item.bullet || item.level > 0
            ? { ordered: false, marker: item.level > 0 ? '–' : '•', level: item.level }
            : undefined,
        );
        if (!built) continue;
        blocks.push(built);
      }
    }
    blocks.push(...tables);
  }

  if (slideIds.length > MAX_SLIDES) {
    warnings.add(`Only the first ${MAX_SLIDES} slides were imported.`);
  }
  if (pictures > 0) {
    warnings.add(`${pictures} picture${pictures === 1 ? '' : 's'} were not copied: PDFCut imports slide text and tables.`);
  }
  if (notes) warnings.add('Speaker notes were not imported.');
  if (blocks.length === 0) warnings.add('No text was found on these slides.');
  if (slideIds.length === 0) warnings.add('This presentation has no slides.');

  return {
    title: fallbackTitle,
    blocks,
    warnings: [...warnings],
    orientation: 'landscape',
  };
}

function textOfParagraphs(paragraphs: Array<{ runs: Run[] }>): string {
  const text = paragraphs
    .map((p) => p.runs.map((r) => r.text).join(''))
    .filter((line) => line.trim())
    .join(' ');
  return text.trim();
}
