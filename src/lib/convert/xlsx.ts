// PDF → Excel (.xlsx). Hand-written SpreadsheetML on top of jszip.
//
// Each PDF page becomes a worksheet. Recognised tables keep their rows and columns; ordinary text
// becomes one row per line, so nothing is lost when the layout heuristic does not find a grid.
// Numbers are written as real numeric cells so Excel can sum them.
import JSZip from 'jszip';
import type { Block, DocModel } from './model';
import { XML_HEADER, columnName, escapeXml, isNumeric, numericValue, w3cdtf, xmlText } from './xml';

interface SheetTable {
  name: string;
  rows: string[][];
}

/** Flattens a page into rows. Tables become grids, everything else becomes one text row per line. */
export function pageRows(blocks: Block[]): string[][] {
  const rows: string[][] = [];
  for (const block of blocks) {
    if (block.kind === 'table') {
      for (const row of block.rows) rows.push(row);
      continue;
    }
    if (block.kind === 'list') {
      for (const item of block.items) rows.push([item]);
      continue;
    }
    rows.push([block.text]);
  }
  return rows;
}

export function sheetsOf(model: DocModel): SheetTable[] {
  const sheets = model.pages.map((page, index) => ({ name: `Page ${index + 1}`, rows: pageRows(page.blocks) }));
  return sheets.length > 0 ? sheets : [{ name: 'Sheet1', rows: [] }];
}

function cellXml(value: string, column: number, row: number): string {
  const ref = `${columnName(column)}${row}`;
  if (!value) return '';
  if (isNumeric(value)) return `<c r="${ref}"><v>${escapeXml(numericValue(value))}</v></c>`;
  return `<c r="${ref}" t="inlineStr"><is>${xmlText(value, 't')}</is></c>`;
}

function sheetXml(rows: string[][]): string {
  const columns = Math.max(1, ...rows.map((r) => r.length));
  const widths = Array.from({ length: columns }, (_, column) => {
    const longest = Math.max(8, ...rows.map((r) => (r[column] ?? '').length));
    return Math.min(60, longest + 2);
  });
  const cols = `<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>`;
  const body = rows
    .map((row, rowIndex) => {
      const cells = row.map((value, column) => cellXml(value, column, rowIndex + 1)).join('');
      return `<row r="${rowIndex + 1}">${cells}</row>`;
    })
    .join('');
  const dimension = `A1:${columnName(columns - 1)}${Math.max(1, rows.length)}`;
  return `${XML_HEADER}
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <dimension ref="${dimension}"/>
  <sheetViews><sheetView workbookViewId="0"/></sheetViews>
  <sheetFormatPr defaultRowHeight="15"/>
  ${cols}
  <sheetData>${body}</sheetData>
</worksheet>`;
}

const STYLES = `${XML_HEADER}
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="1"><font><sz val="11"/><color theme="1"/><name val="Calibri"/><family val="2"/></font></fonts>
  <fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

export function xlsxParts(model: DocModel, created: Date): Record<string, string> {
  const sheets = sheetsOf(model);
  const sheetEntries = sheets.map((sheet, index) => ({ ...sheet, entry: `sheet${index + 1}.xml`, rel: `rId${index + 1}` }));

  const workbook = `${XML_HEADER}
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>${sheetEntries
    .map((sheet, index) => `<sheet name="${escapeXml(sheet.name.slice(0, 31))}" sheetId="${index + 1}" r:id="${sheet.rel}"/>`)
    .join('')}</sheets>
</workbook>`;

  const stylesRel = `rId${sheetEntries.length + 1}`;
  const workbookRels = `${XML_HEADER}
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${sheetEntries
  .map((sheet) => `  <Relationship Id="${sheet.rel}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/${sheet.entry}"/>`)
  .join('\n')}
  <Relationship Id="${stylesRel}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const overrides = sheetEntries
    .map(
      (sheet) =>
        `  <Override PartName="/xl/worksheets/${sheet.entry}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
    )
    .join('\n');

  const contentTypes = `${XML_HEADER}
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
${overrides}
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>`;

  const rootRels = `${XML_HEADER}
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`;

  const core = `${XML_HEADER}
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties"
  xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/"
  xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>${escapeXml(model.title)}</dc:title>
  <dc:creator>PDFCut</dc:creator>
  <dcterms:created xsi:type="dcterms:W3CDTF">${w3cdtf(created)}</dcterms:created>
  <dcterms:modified xsi:type="dcterms:W3CDTF">${w3cdtf(created)}</dcterms:modified>
</cp:coreProperties>`;

  const app = `${XML_HEADER}
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">
  <Application>PDFCut</Application>
</Properties>`;

  const parts: Record<string, string> = {
    '[Content_Types].xml': contentTypes,
    '_rels/.rels': rootRels,
    'xl/workbook.xml': workbook,
    'xl/_rels/workbook.xml.rels': workbookRels,
    'xl/styles.xml': STYLES,
    'docProps/core.xml': core,
    'docProps/app.xml': app,
  };
  for (const sheet of sheetEntries) parts[`xl/worksheets/${sheet.entry}`] = sheetXml(sheet.rows);
  return parts;
}

/** Packs a workbook. Returns the .xlsx bytes (a ZIP container). */
export async function toXlsx(model: DocModel, options?: { created?: Date }): Promise<Uint8Array> {
  const zip = new JSZip();
  const parts = xlsxParts(model, options?.created ?? new Date());
  for (const [name, content] of Object.entries(parts)) zip.file(name, content);
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', compressionOptions: { level: 6 } });
}
