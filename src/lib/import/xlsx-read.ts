// Excel (.xlsx) reader.
//
// A workbook is read sheet by sheet: shared strings are resolved, numbers stay numbers (so the PDF can
// right-align them), percentages and dates are rendered the way Excel shows them, and column widths are
// carried over as hints for the table layout. Charts, images, pivot tables and formulas beyond their
// cached value are not imported.
import type JSZip from 'jszip';
import { child, childrenNamed, documentRoot, findPath, parseXml, type XmlNode } from './xml-parse';
import { openPackage, readPart, resolvePartPath } from './zip';
import {
  paragraph,
  plainRuns,
  type DocBlock,
  type ImportedDoc,
  type TableBlock,
  type TableCell,
} from './types';

const MAX_ROWS = 5000;
const MAX_COLUMNS = 64;

const BUILTIN_FORMATS: Record<number, string> = {
  0: 'General',
  1: '0',
  2: '0.00',
  3: '#,##0',
  4: '#,##0.00',
  9: '0%',
  10: '0.00%',
  11: '0.00E+00',
  12: '# ?/?',
  13: '# ??/??',
  14: 'm/d/yyyy',
  15: 'd-mmm-yy',
  16: 'd-mmm',
  17: 'mmm-yy',
  18: 'h:mm AM/PM',
  19: 'h:mm:ss AM/PM',
  20: 'h:mm',
  21: 'h:mm:ss',
  22: 'm/d/yyyy h:mm',
  37: '#,##0 ;(#,##0)',
  38: '#,##0 ;[Red](#,##0)',
  39: '#,##0.00;(#,##0.00)',
  40: '#,##0.00;[Red](#,##0.00)',
  44: '_("$"* #,##0.00_)',
  45: 'mm:ss',
  46: '[h]:mm:ss',
  47: 'mmss.0',
  48: '##0.0E+0',
  49: '@',
};

interface CellStyle {
  formatId: number;
  formatCode: string;
  bold: boolean;
}

interface FormattedCell {
  text: string;
  align: TableCell['align'];
  bold: boolean;
  numeric: boolean;
}

function parseStyles(xml: string | null): CellStyle[] {
  if (!xml) return [];
  const root = documentRoot(parseXml(xml));
  const custom = new Map<number, string>();
  for (const fmt of childrenNamed(findPath(root, 'numFmts') ?? root, 'numFmt')) {
    custom.set(Number(fmt.attrs.numFmtId ?? 0), fmt.attrs.formatCode ?? 'General');
  }
  const boldFonts = new Set<number>();
  childrenNamed(findPath(root, 'fonts') ?? root, 'font').forEach((font, index) => {
    const bold = child(font, 'b');
    if (bold && (bold.attrs.val ?? '1') !== '0') boldFonts.add(index);
  });
  return childrenNamed(findPath(root, 'cellXfs') ?? root, 'xf').map((xf) => {
    const formatId = Number(xf.attrs.numFmtId ?? 0);
    return {
      formatId,
      formatCode: custom.get(formatId) ?? BUILTIN_FORMATS[formatId] ?? 'General',
      bold: boldFonts.has(Number(xf.attrs.fontId ?? 0)),
    };
  });
}

function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return String(value);
  if (Number.isInteger(value) && Math.abs(value) < 1e15) return String(value);
  return String(Number(value.toFixed(6)));
}

/** True for date/time number formats, so a serial number becomes a readable date. */
function isDateFormat(style: CellStyle | undefined): boolean {
  if (!style) return false;
  if (style.formatId >= 14 && style.formatId <= 22) return true;
  if (style.formatId >= 45 && style.formatId <= 47) return true;
  const code = style.formatCode;
  if (!code || code === 'General' || code === '@' || code.includes('%')) return false;
  const stripped = code.replace(/\[[^\]]*\]/g, '').replace(/"[^"]*"/g, '');
  if (/[#?0]/.test(stripped)) return false;
  return /(^|[^a-zA-Z])(yyyy|yy|mmm|mm|dd|d|hh|h|ss)([^a-zA-Z]|$)/.test(stripped);
}

function serialToDate(serial: number, date1904: boolean): string {
  const epoch = date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30);
  const whole = Math.floor(serial);
  const fraction = serial - whole;
  const date = new Date(epoch + whole * 86_400_000);
  const pad = (n: number): string => String(n).padStart(2, '0');
  const day = `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
  if (fraction <= 0.00001) return day;
  const minutes = Math.round(fraction * 24 * 60);
  return `${day} ${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

function percentDecimals(formatCode: string): number {
  return /\.(0+)%/.exec(formatCode)?.[1].length ?? 0;
}

function formatValue(raw: string, type: string, style: CellStyle | undefined, date1904: boolean): FormattedCell {
  const bold = Boolean(style?.bold);
  if (type === 'b') return { text: raw === '1' ? 'TRUE' : 'FALSE', align: 'center', bold, numeric: false };
  if (type === 'e') return { text: raw || '#ERROR', align: 'center', bold, numeric: false };
  if (!raw) return { text: '', align: 'left', bold, numeric: false };

  const value = Number(raw);
  if (!Number.isFinite(value)) return { text: raw, align: 'left', bold, numeric: false };

  const code = style?.formatCode ?? 'General';
  if (code.includes('%')) {
    const decimals = percentDecimals(code);
    const shown = decimals > 0 ? (value * 100).toFixed(decimals) : formatNumber(value * 100);
    return { text: `${shown}%`, align: 'right', bold, numeric: true };
  }
  if (isDateFormat(style) && value >= 1 && value < 2_958_466) {
    return { text: serialToDate(value, date1904), align: 'right', bold, numeric: true };
  }
  return { text: formatNumber(value), align: 'right', bold, numeric: true };
}

function columnIndex(reference: string): number {
  const letters = /^([A-Z]+)/i.exec(reference)?.[1] ?? 'A';
  let index = 0;
  for (const char of letters.toUpperCase()) index = index * 26 + (char.charCodeAt(0) - 64);
  return index - 1;
}

function readSharedStrings(xml: string | null): string[] {
  if (!xml) return [];
  return childrenNamed(documentRoot(parseXml(xml)), 'si').map((si) => {
    const direct = childrenNamed(si, 't');
    if (direct.length > 0) return direct.map((t) => t.text).join('');
    return si.children
      .filter((c) => c.name === 'r')
      .map((r) => childrenNamed(r, 't').map((t) => t.text).join(''))
      .join('');
  });
}

function cellText(cell: XmlNode, strings: string[]): string {
  const type = cell.attrs.t ?? 'n';
  if (type === 'inlineStr') {
    const inline = findPath(cell, 'is');
    return inline ? childrenNamed(inline, 't').map((t) => t.text).join('') : '';
  }
  const raw = child(cell, 'v')?.text ?? '';
  if (type === 's') return strings[Number(raw)] ?? '';
  return raw;
}

function readColumnWidths(sheet: XmlNode): Map<number, number> {
  const widths = new Map<number, number>();
  const cols = findPath(sheet, 'cols');
  if (!cols) return widths;
  for (const col of childrenNamed(cols, 'col')) {
    const from = Number(col.attrs.min ?? 1) - 1;
    const last = Number(col.attrs.max ?? col.attrs.min ?? 1) - 1;
    const width = Number(col.attrs.width ?? 0);
    if (!Number.isFinite(width) || width <= 0) continue;
    for (let c = Math.max(0, from); c <= Math.min(last, MAX_COLUMNS - 1); c++) widths.set(c, width);
  }
  return widths;
}

function sheetBlocks(
  name: string,
  root: XmlNode,
  strings: string[],
  styles: CellStyle[],
  widths: Map<number, number>,
  date1904: boolean,
  warnings: Set<string>,
): DocBlock[] {
  const blocks: DocBlock[] = [];
  const heading = paragraph(plainRuns(name), 'heading2');
  if (heading) blocks.push(heading);

  const sheetData = findPath(root, 'sheetData');
  const grid: Array<Array<FormattedCell | null>> = [];
  let maxColumn = -1;
  let truncated = false;
  let unsavedFormulas = 0;

  for (const row of childrenNamed(sheetData, 'row')) {
    if (grid.length >= MAX_ROWS) {
      truncated = true;
      break;
    }
    const line: Array<FormattedCell | null> = [];
    for (const cell of childrenNamed(row, 'c')) {
      const index = columnIndex(cell.attrs.r ?? 'A1');
      if (index >= MAX_COLUMNS) {
        truncated = true;
        continue;
      }
      const style = styles[Number(cell.attrs.s ?? -1)];
      const type = cell.attrs.t ?? 'n';
      const text = cellText(cell, strings);
      let value: FormattedCell | null = null;
      if (type === 's' || type === 'inlineStr') {
        value = text.trim() ? { text, align: 'left', bold: Boolean(style?.bold), numeric: false } : null;
      } else if (text !== '') {
        value = formatValue(text, type, style, date1904);
      } else if (child(cell, 'f')) {
        unsavedFormulas += 1;
      }
      line[index] = value;
      if (value) maxColumn = Math.max(maxColumn, index);
    }
    grid.push(line);
  }

  // Trailing empty rows would add blank table rows for no reason.
  while (grid.length > 0 && !grid[grid.length - 1].some((cell) => cell !== null)) grid.pop();

  if (truncated) {
    warnings.add(`Sheet “${name}” was cut at ${MAX_ROWS} rows / ${MAX_COLUMNS} columns so the PDF stays within memory limits.`);
  }
  if (unsavedFormulas > 0) {
    warnings.add(
      `${unsavedFormulas} formula cell${unsavedFormulas === 1 ? '' : 's'} in “${name}” had no saved result and ${unsavedFormulas === 1 ? 'was' : 'were'} left blank. Open and save the workbook in Excel to fill them in.`,
    );
  }
  if (grid.length === 0 || maxColumn < 0) {
    warnings.add(`Sheet “${name}” has no visible values.`);
    return blocks;
  }

  const rows: TableCell[][] = grid.map((line) =>
    Array.from({ length: maxColumn + 1 }, (_, index) => {
      const value = line[index];
      const cell: TableCell = {
        runs: value?.text ? plainRuns(value.text) : [],
        align: value?.align ?? 'left',
        numeric: value?.numeric,
      };
      if (value?.bold) cell.header = true;
      return cell;
    }),
  );

  const hints = Array.from({ length: maxColumn + 1 }, (_, index) => widths.get(index) ?? 0);
  const table: TableBlock = { kind: 'table', rows, header: rows[0].some((cell) => cell.header) };
  if (hints.some((w) => w > 0)) table.widths = hints;
  blocks.push(table);
  return blocks;
}

export async function readXlsx(bytes: Uint8Array, fallbackTitle: string): Promise<ImportedDoc> {
  const zip: JSZip = await openPackage(bytes, 'Excel');
  const workbookXml = await readPart(zip, 'xl/workbook.xml');
  if (!workbookXml) {
    throw new Error(
      'This file has no xl/workbook.xml. Old .xls files are not supported — save the workbook as .xlsx in Excel first.',
    );
  }

  const workbook = documentRoot(parseXml(workbookXml));
  const date1904 = findPath(workbook, 'workbookPr')?.attrs.date1904 === '1';
  const relsXml = await readPart(zip, 'xl/_rels/workbook.xml.rels');
  const relTargets = new Map<string, string>();
  if (relsXml) {
    for (const rel of childrenNamed(documentRoot(parseXml(relsXml)), 'Relationship')) {
      relTargets.set(rel.attrs.Id ?? '', rel.attrs.Target ?? '');
    }
  }

  const strings = readSharedStrings(await readPart(zip, 'xl/sharedStrings.xml'));
  const styles = parseStyles(await readPart(zip, 'xl/styles.xml'));

  const warnings = new Set<string>();
  const blocks: DocBlock[] = [];
  const sheetsElement = findPath(workbook, 'sheets') ?? workbook;
  const sheets = childrenNamed(sheetsElement, 'sheet');

  for (const [index, sheet] of sheets.entries()) {
    const name = sheet.attrs.name ?? `Sheet ${index + 1}`;
    const target = relTargets.get(sheet.attrs['r:id'] ?? '');
    const path = target ? resolvePartPath('xl/workbook.xml', target) : `xl/worksheets/sheet${index + 1}.xml`;
    const sheetXml = await readPart(zip, path);
    if (!sheetXml) {
      warnings.add(`Sheet “${name}” could not be read.`);
      continue;
    }
    if (blocks.length > 0) blocks.push({ kind: 'break' });
    const sheetRoot = documentRoot(parseXml(sheetXml));
    blocks.push(...sheetBlocks(name, sheetRoot, strings, styles, readColumnWidths(sheetRoot), date1904, warnings));
  }

  if (sheets.length === 0) warnings.add('This workbook has no worksheets.');
  if (blocks.length === 0) warnings.add('No values were found in this workbook.');

  return { title: fallbackTitle, blocks, warnings: [...warnings] };
}
