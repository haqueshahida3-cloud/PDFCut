// Tests for the 2.0 phase 2 importers: the XML scanner, the Word/Excel/PowerPoint/HTML/Markdown readers,
// the wrapping engine and the final PDF layout. Office files are produced by the phase 1 writers (real
// OOXML packages) and read back, so the readers are exercised against genuine Word/Excel/PowerPoint markup.
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { toDocx } from '../convert/docx';
import { toPptx } from '../convert/pptx';
import { toXlsx } from '../convert/xlsx';
import type { Block, DocModel } from '../convert/model';
import { readDocx } from './docx-read';
import { readHtml } from './html-read';
import { detectImportKind, importToPdf, readImport } from './index';
import { columnWidths, dropDuplicateTitle, layoutToPdf, pdfText, wrapRuns, type Metrics } from './layout';
import { inlineMarkdown, readMarkdown, readPlainText } from './markdown-read';
import { readPptx } from './pptx-read';
import { decodeEntities, documentRoot, parseXml, textContent } from './xml-parse';
import { readXlsx } from './xlsx-read';
import type { Run } from './types';

const CREATED = new Date('2026-01-01T00:00:00Z');

function modelOf(blocks: Block[]): DocModel {
  return { title: 'Quarterly Report', pages: [{ width: 595.28, height: 841.89, blocks }] };
}

const REPORT = modelOf([
  { kind: 'heading', level: 1, text: 'Quarterly Report' },
  { kind: 'paragraph', text: 'Prepared for the board of directors' },
  { kind: 'list', ordered: false, items: ['Opened three new offices', 'Revenue up 12%'] },
  {
    kind: 'table',
    header: true,
    rows: [
      ['Region', 'Revenue', 'Growth'],
      ['EMEA', '1200', '8%'],
      ['APAC', '980.50', '15%'],
    ],
  },
]);

/** A metrics stub: every character is half the font size wide. */
const metrics: Metrics = {
  widthOf: (text, size) => text.length * size * 0.5,
};

describe('xml scanner', () => {
  it('reads elements, attributes, entities and CDATA', () => {
    const root = documentRoot(
      parseXml(
        '<?xml version="1.0"?><!-- note --><w:document><w:body><w:p a="1" b=\'two\'>Fish &amp; chips<![CDATA[<raw>]]></w:p><w:p/></w:body></w:document>',
      ),
    );
    expect(root.name).toBe('w:document');
    const body = root.children[0];
    expect(body.name).toBe('w:body');
    expect(body.children).toHaveLength(2);
    expect(body.children[0].attrs).toEqual({ a: '1', b: 'two' });
    expect(textContent(body.children[0])).toBe('Fish & chips<raw>');
  });

  it('decodes named and numeric entities', () => {
    expect(decodeEntities('&lt;a&gt; &amp; &quot;b&quot; &#65; &#x42; &mdash;')).toBe('<a> & "b" A B —');
    expect(decodeEntities('&unknown;')).toBe('&unknown;');
  });

  it('tolerates mismatched and unterminated markup without throwing', () => {
    const root = parseXml('<a><b>text</a><c');
    expect(root.children.length).toBeGreaterThan(0);
    expect(textContent(root)).toContain('text');
  });
});

describe('Word reader', () => {
  it('round-trips a document written by the phase 1 Word writer', async () => {
    const bytes = await toDocx(REPORT, { created: CREATED });
    const doc = await readDocx(bytes, 'fallback');

    expect(doc.title).toBe('Quarterly Report');
    const styles = doc.blocks.map((block) => (block.kind === 'para' ? block.style : block.kind));
    expect(styles).toContain('heading1');
    expect(styles).toContain('table');

    const table = doc.blocks.find((block) => block.kind === 'table');
    expect(table?.kind === 'table' && table.rows.length).toBe(3);
    expect(table?.kind === 'table' && table.header).toBe(true);
    expect(table?.kind === 'table' && table.rows[2][1].runs[0].text).toBe('980.50');

    const list = doc.blocks.filter((block) => block.kind === 'para' && block.list);
    expect(list).toHaveLength(2);
  });

  it('keeps bold/italic runs, numbered lists, tables and page breaks', async () => {
    const zip = new JSZip();
    zip.file(
      'word/document.xml',
      `<?xml version="1.0" encoding="UTF-8"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>
  <w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Intro</w:t></w:r></w:p>
  <w:p><w:r><w:t xml:space="preserve">plain </w:t></w:r><w:r><w:rPr><w:b/></w:rPr><w:t>bold</w:t></w:r><w:r><w:rPr><w:i/></w:rPr><w:t>italic</w:t></w:r></w:p>
  <w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr><w:r><w:t>first</w:t></w:r></w:p>
  <w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr><w:r><w:t>second</w:t></w:r></w:p>
  <w:tbl>
    <w:tr><w:tc><w:p><w:r><w:t>Item</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Qty</w:t></w:r></w:p></w:tc></w:tr>
    <w:tr><w:tc><w:p><w:r><w:t>Apples</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>3</w:t></w:r></w:p></w:tc></w:tr>
  </w:tbl>
  <w:p><w:r><w:br w:type="page"/></w:r></w:p>
  <w:p><w:pPr><w:pStyle w:val="Title"/></w:pPr><w:r><w:t>After the break</w:t></w:r></w:p>
</w:body></w:document>`,
    );
    zip.file(
      'word/numbering.xml',
      `<?xml version="1.0"?>
<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:numFmt w:val="decimal"/></w:lvl></w:abstractNum>
  <w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>
</w:numbering>`,
    );
    zip.file(
      'docProps/core.xml',
      `<?xml version="1.0"?><cp:coreProperties xmlns:cp="x" xmlns:dc="y"><dc:title>Real title</dc:title><dc:creator>Ada</dc:creator></cp:coreProperties>`,
    );
    const bytes = await zip.generateAsync({ type: 'uint8array' });
    const doc = await readDocx(bytes, 'fallback');

    expect(doc.title).toBe('Real title');
    expect(doc.author).toBe('Ada');

    const paragraph = doc.blocks.find((block) => block.kind === 'para' && block.runs.some((run) => run.text === 'bold'));
    expect(paragraph?.kind === 'para' && paragraph.runs.map((run) => [run.text, run.bold ?? false, run.italic ?? false])).toEqual([
      ['plain ', false, false],
      ['bold', true, false],
      ['italic', false, true],
    ]);

    const numbered = doc.blocks.filter((block) => block.kind === 'para' && block.list);
    expect(numbered.map((block) => (block.kind === 'para' ? block.list?.marker : ''))).toEqual(['1.', '2.']);

    const table = doc.blocks.find((block) => block.kind === 'table');
    expect(table?.kind === 'table' && table.rows[1][0].runs[0].text).toBe('Apples');
    expect(doc.blocks.some((block) => block.kind === 'break')).toBe(true);
  });

  it('rejects old .doc files with an actionable message', async () => {
    const zip = new JSZip();
    zip.file('word/document.xml.bak', 'x');
    const bytes = await zip.generateAsync({ type: 'uint8array' });
    await expect(readDocx(bytes, 'x')).rejects.toThrow(/\.doc files are not supported/);
  });
});

describe('Excel reader', () => {
  it('round-trips a workbook written by the phase 1 Excel writer', async () => {
    const bytes = await toXlsx(REPORT, { created: CREATED });
    const doc = await readXlsx(bytes, 'fallback');
    const tables = doc.blocks.filter((block) => block.kind === 'table');
    expect(tables).toHaveLength(1);
    const table = tables[0];
    expect(table.kind === 'table' && table.rows.length).toBeGreaterThan(3);
    const flat = table.kind === 'table' ? table.rows.flat().map((cell) => cell.runs.map((run) => run.text).join('')) : [];
    expect(flat).toContain('Region');
    expect(flat).toContain('1200');
    const numeric = table.kind === 'table' ? table.rows.flat().find((cell) => cell.runs[0]?.text === '1200') : undefined;
    expect(numeric?.align).toBe('right');
    expect(numeric?.numeric).toBe(true);
  });

  it('resolves shared strings, percentages, dates and bold headers', async () => {
    const zip = new JSZip();
    zip.file(
      'xl/workbook.xml',
      `<workbook xmlns="s" xmlns:r="r"><sheets><sheet name="Data" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    );
    zip.file(
      'xl/_rels/workbook.xml.rels',
      `<Relationships xmlns="p"><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>`,
    );
    zip.file('xl/sharedStrings.xml', `<sst><si><t>Name</t></si><si><t>Score</t></si></sst>`);
    zip.file(
      'xl/styles.xml',
      `<styleSheet><numFmts><numFmt numFmtId="164" formatCode="0.0%"/></numFmts>
       <fonts><font/><font><b/></font></fonts>
       <cellXfs><xf numFmtId="0" fontId="0"/><xf numFmtId="0" fontId="1"/><xf numFmtId="164" fontId="0"/><xf numFmtId="14" fontId="0"/></cellXfs></styleSheet>`,
    );
    zip.file(
      'xl/worksheets/sheet1.xml',
      `<worksheet><cols><col min="1" max="1" width="26"/></cols><sheetData>
        <row r="1"><c r="A1" t="s" s="1"><v>0</v></c><c r="B1" t="s" s="1"><v>1</v></c></row>
        <row r="2"><c r="A2" t="inlineStr"><is><t>Alice</t></is></c><c r="B2" s="2"><v>0.08</v></c></row>
        <row r="3"><c r="A3"><v>12</v></c><c r="B3" s="3"><v>45658</v></c></row>
      </sheetData></worksheet>`,
    );
    const bytes = await zip.generateAsync({ type: 'uint8array' });
    const doc = await readXlsx(bytes, 'Book');
    const table = doc.blocks.find((block) => block.kind === 'table');
    expect(table?.kind).toBe('table');
    if (table?.kind !== 'table') return;

    expect(table.header).toBe(true);
    expect(table.widths?.[0]).toBe(26);
    expect(table.rows[0][0].runs[0].text).toBe('Name');
    expect(table.rows[1][0].runs[0].text).toBe('Alice');
    expect(table.rows[1][1].runs[0].text).toBe('8.0%');
    expect(table.rows[1][1].align).toBe('right');
    expect(table.rows[2][1].runs[0].text).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('warns about an empty sheet instead of failing', async () => {
    const zip = new JSZip();
    zip.file('xl/workbook.xml', `<workbook xmlns="s"><sheets><sheet name="Empty" sheetId="1" r:id="rId1"/></sheets></workbook>`);
    zip.file(
      'xl/_rels/workbook.xml.rels',
      `<Relationships xmlns="p"><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>`,
    );
    zip.file('xl/worksheets/sheet1.xml', `<worksheet><sheetData/></worksheet>`);
    const bytes = await zip.generateAsync({ type: 'uint8array' });
    const doc = await readXlsx(bytes, 'Book');
    expect(doc.warnings.join(' ')).toMatch(/no visible values/);
  });
});

describe('PowerPoint reader', () => {
  it('round-trips slides written by the phase 1 PowerPoint writer', async () => {
    const bytes = await toPptx(REPORT, { created: CREATED });
    const doc = await readPptx(bytes, 'fallback');

    expect(doc.orientation).toBe('landscape');
    const headings = doc.blocks.filter((block) => block.kind === 'para' && block.style === 'heading1');
    expect(headings.length).toBe(1);
    expect(headings[0].kind === 'para' && headings[0].runs[0].text).toBe('Quarterly Report');

    const lists = doc.blocks.filter((block) => block.kind === 'para' && block.list);
    expect(lists.length).toBeGreaterThan(3);
    const text = lists.map((block) => (block.kind === 'para' ? block.runs.map((run) => run.text).join('') : ''));
    expect(text.join(' ')).toContain('Opened three new offices');
  });
});

describe('HTML reader', () => {
  const page = `<!doctype html><html><head><title>My page</title><style>p{color:red}</style></head><body>
    <h1>Hello &amp; welcome</h1>
    <div><p>Some <b>bold</b>, <i>italic</i> and <strong>strong</strong> text.<br>Second line.</p></div>
    <ul><li>One</li><li>Two</li></ul>
    <ol><li>First</li><li>Second</li></ol>
    <table><thead><tr><th>Item</th><th>Qty</th></tr></thead>
      <tbody><tr><td>Apples</td><td>3</td></tr></tbody></table>
    <blockquote>Quoted words</blockquote>
    <pre>code  block</pre>
    <script>alert('no')</script>
  </body></html>`;

  it('builds headings, styled paragraphs, lists, tables and quotes', () => {
    const doc = readHtml(page, 'fallback');
    expect(doc.title).toBe('My page');

    const heading = doc.blocks[0];
    expect(heading.kind === 'para' && heading.style).toBe('heading1');
    expect(heading.kind === 'para' && heading.runs[0].text).toBe('Hello & welcome');

    const paragraph = doc.blocks[1];
    expect(paragraph.kind === 'para' && paragraph.runs.map((run) => run.text).join('')).toBe(
      'Some bold, italic and strong text.\nSecond line.',
    );
    expect(paragraph.kind === 'para' && paragraph.runs.some((run) => run.bold && run.text === 'bold')).toBe(true);
    expect(paragraph.kind === 'para' && paragraph.runs.some((run) => run.italic && run.text === 'italic')).toBe(true);

    const lists = doc.blocks.filter((block) => block.kind === 'para' && block.list);
    expect(lists.map((block) => (block.kind === 'para' ? block.list?.marker : ''))).toEqual(['•', '•', '1.', '2.']);

    const table = doc.blocks.find((block) => block.kind === 'table');
    expect(table?.kind === 'table' && table.header).toBe(true);
    expect(table?.kind === 'table' && table.rows[0][1].runs[0].text).toBe('Qty');
    expect(table?.kind === 'table' && table.rows[1][0].runs[0].text).toBe('Apples');
    expect(table?.kind === 'table' && table.rows[1][1].align).toBe('right');

    const quote = doc.blocks.find((block) => block.kind === 'para' && block.style === 'quote');
    expect(quote?.kind === 'para' && quote.runs[0].text).toBe('Quoted words');

    const code = doc.blocks.find((block) => block.kind === 'para' && block.style === 'mono');
    expect(code?.kind === 'para' && code.runs[0].text).toContain('code  block');

    expect(JSON.stringify(doc.blocks)).not.toContain('alert');
    expect(JSON.stringify(doc.blocks)).not.toContain('color:red');
  });

  it('survives deeply nested and unclosed markup', () => {
    const doc = readHtml('<div><div><p>Deep <b>bold</div><p>Second', 'x');
    const text = doc.blocks.map((block) => (block.kind === 'para' ? block.runs.map((run) => run.text).join('') : '')).join('|');
    expect(text).toContain('Deep bold');
    expect(text).toContain('Second');
  });

  it('reports images it cannot copy', () => {
    const doc = readHtml('<p>Hello</p><img src="a.png"><img src="b.png">', 'x');
    expect(doc.warnings.join(' ')).toMatch(/2 images were not copied/);
  });
});

describe('Markdown and text readers', () => {
  it('parses headings, inline styling, lists, tables and code', () => {
    const doc = readMarkdown(
      [
        '# Title',
        '',
        'Some **bold** and *italic* text with `code`.',
        '',
        '- one',
        '- two',
        '',
        '1. first',
        '2. second',
        '',
        '| Name | Score |',
        '| --- | --- |',
        '| Alice | 42 |',
        '',
        '> A quote',
        '',
        '```',
        'const x = 1;',
        '```',
      ].join('\n'),
      'Notes',
    );

    expect(doc.blocks[0].kind === 'para' && doc.blocks[0].style).toBe('heading1');
    const paragraph = doc.blocks[1];
    expect(paragraph.kind === 'para' && paragraph.runs.some((run) => run.bold && run.text === 'bold')).toBe(true);
    expect(paragraph.kind === 'para' && paragraph.runs.some((run) => run.italic && run.text === 'italic')).toBe(true);

    const lists = doc.blocks.filter((block) => block.kind === 'para' && block.list);
    expect(lists.map((block) => (block.kind === 'para' ? block.list?.marker : ''))).toEqual(['•', '•', '1.', '2.']);

    const table = doc.blocks.find((block) => block.kind === 'table');
    expect(table?.kind === 'table' && table.rows[1][0].runs[0].text).toBe('Alice');
    expect(table?.kind === 'table' && table.rows[1][1].align).toBe('right');
    expect(doc.blocks.some((block) => block.kind === 'para' && block.style === 'quote')).toBe(true);
    expect(doc.blocks.some((block) => block.kind === 'para' && block.style === 'mono')).toBe(true);
  });

  it('renders inline markdown with escapes and links', () => {
    const runs = inlineMarkdown('A **bold** [link](https://example.com) and \\*literal\\*');
    expect(runs.map((run) => run.text).join('')).toBe('A bold link and *literal*');
    expect(runs.some((run) => run.bold)).toBe(true);
  });

  it('keeps paragraphs and line breaks in plain text', () => {
    const doc = readPlainText('First line\nsecond line\n\nSecond paragraph', 'Notes');
    expect(doc.blocks).toHaveLength(2);
    expect(doc.blocks[0].kind === 'para' && doc.blocks[0].runs[0].text).toBe('First line\nsecond line');
  });
});

describe('format detection', () => {
  it('maps extensions case-insensitively', () => {
    expect(detectImportKind('Report.DOCX')).toBe('docx');
    expect(detectImportKind('book.xlsx')).toBe('xlsx');
    expect(detectImportKind('deck.pptx')).toBe('pptx');
    expect(detectImportKind('page.htm')).toBe('html');
    expect(detectImportKind('readme.md')).toBe('markdown');
    expect(detectImportKind('notes.txt')).toBe('text');
  });

  it('returns null for unsupported or old binary formats', () => {
    expect(detectImportKind('old.doc')).toBeNull();
    expect(detectImportKind('old.xls')).toBeNull();
    expect(detectImportKind('photo.png')).toBeNull();
    expect(detectImportKind('noextension')).toBeNull();
  });

  it('routes readImport by kind', async () => {
    const doc = await Promise.resolve(readImport(new TextEncoder().encode('# Hi'), 'markdown', 'x'));
    expect(doc.blocks[0].kind === 'para' && doc.blocks[0].style).toBe('heading1');
  });
});

describe('layout engine', () => {
  it('wraps words, keeps styles and splits very long words', () => {
    const runs: Run[] = [{ text: 'alpha beta gamma delta', bold: true }];
    const lines = wrapRuns(runs, 40, 10, metrics);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines[0][0].bold).toBe(true);

    const long = wrapRuns([{ text: 'x'.repeat(50) }], 30, 10, metrics);
    expect(long.length).toBeGreaterThan(1);
    expect(long.map((line) => line.map((run) => run.text).join('')).join('')).toBe('x'.repeat(50));

    const forced = wrapRuns([{ text: 'one\ntwo' }], 500, 10, metrics);
    expect(forced.map((line) => line.map((run) => run.text).join(''))).toEqual(['one', 'two']);
  });

  it('merges adjacent runs with identical styling', () => {
    const lines = wrapRuns([
      { text: 'a' },
      { text: 'b' },
      { text: 'c', bold: true },
    ], 500, 10, metrics);
    expect(lines[0]).toHaveLength(2);
    expect(lines[0][0].text).toBe('ab');
  });

  it('fits column widths to the page and honours hints', () => {
    const rows = [
      [{ runs: [{ text: 'Region' }] }, { runs: [{ text: 'Revenue' }] }],
      [{ runs: [{ text: 'EMEA' }] }, { runs: [{ text: '1200' }] }],
    ];
    const widths = columnWidths(rows, 400, 9.5, metrics);
    expect(widths).toHaveLength(2);
    expect(widths.reduce((a, b) => a + b, 0)).toBeCloseTo(400, 4);

    const hinted = columnWidths(rows, 400, 9.5, metrics, [3, 1]);
    expect(hinted[0]).toBeGreaterThan(hinted[1]);
    expect(hinted.reduce((a, b) => a + b, 0)).toBeCloseTo(400, 4);
  });

  it('sanitises characters the standard fonts cannot encode', () => {
    expect(pdfText('café — “quoted”').text).toBe('café — “quoted”');
    const result = pdfText('日本語 text');
    expect(result.text).toBe('??? text');
    expect(result.replaced).toBe(3);
  });

  it('lays out a long document across pages with a title and footer', async () => {
    const paragraphs = Array.from({ length: 80 }, (_, index) => ({
      kind: 'para' as const,
      style: 'body' as const,
      runs: [{ text: `Paragraph ${index + 1}: ${'lorem ipsum dolor sit amet '.repeat(4)}` }],
    }));
    const result = await layoutToPdf(
      { title: 'Long document', blocks: paragraphs, warnings: [] },
      { created: CREATED },
    );

    expect(result.pages).toBeGreaterThan(1);
    const pdf = await PDFDocument.load(result.bytes);
    expect(pdf.getPageCount()).toBe(result.pages);
    expect(pdf.getTitle()).toBe('Long document');
    expect(pdf.getCreator()).toBe('PDFCut');
  });

  it('uses landscape pages for presentations and portrait otherwise', async () => {
    const doc = {
      title: 'Deck',
      warnings: [],
      orientation: 'landscape' as const,
      blocks: [{ kind: 'para' as const, style: 'heading1' as const, runs: [{ text: 'Slide one' }] }],
    };
    const result = await layoutToPdf(doc, { created: CREATED });
    const pdf = await PDFDocument.load(result.bytes);
    const { width, height } = pdf.getPage(0).getSize();
    expect(width).toBeGreaterThan(height);
  });

  it('splits a table that is taller than a page and repeats its header', async () => {
    const rows = [['Index', 'Value']];
    for (let index = 0; index < 120; index++) rows.push([`Row ${index}`, String(index * 7)]);
    const table = {
      kind: 'table' as const,
      header: true,
      rows: rows.map((row, rowIndex) =>
        row.map((value) => ({ runs: [{ text: value }], header: rowIndex === 0, align: 'left' as const })),
      ),
    };
    const result = await layoutToPdf({ title: 'Table', blocks: [table], warnings: [] }, { created: CREATED });
    expect(result.pages).toBeGreaterThan(1);
  });

  it('handles an empty document by producing one readable page', async () => {
    const result = await layoutToPdf({ title: 'Empty', blocks: [], warnings: [] }, { created: CREATED });
    expect(result.pages).toBe(1);
    const pdf = await PDFDocument.load(result.bytes);
    expect(pdf.getPageCount()).toBe(1);
  });

  it('drops a heading that repeats the title above it', () => {
    const blocks = [
      { kind: 'para' as const, style: 'title' as const, runs: [{ text: 'Quarterly Report' }] },
      { kind: 'para' as const, style: 'heading1' as const, runs: [{ text: 'Quarterly Report' }] },
      { kind: 'para' as const, style: 'body' as const, runs: [{ text: 'Body' }] },
    ];
    expect(dropDuplicateTitle(blocks)).toHaveLength(2);
  });

  it('warns once about characters it had to replace', async () => {
    const result = await layoutToPdf(
      { title: 'Unicode', blocks: [{ kind: 'para', style: 'body', runs: [{ text: '日本語' }] }], warnings: [] },
      { created: CREATED, pageNumbers: false },
    );
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]).toMatch(/replaced with “\?”/);
  });
});

describe('importToPdf', () => {
  it('combines several files into one PDF with a page break between them', async () => {
    const result = await importToPdf({
      files: [
        { name: 'page.html', kind: 'html', bytes: new TextEncoder().encode('<h1>First</h1><p>Hello</p>') },
        { name: 'notes.md', kind: 'markdown', bytes: new TextEncoder().encode('# Second\n\nWorld') },
      ],
      created: CREATED,
    });
    expect(result.pages).toBeGreaterThanOrEqual(2);
    expect(result.bytes.byteLength).toBeGreaterThan(500);
    const pdf = await PDFDocument.load(result.bytes);
    expect(pdf.getTitle()).toBe('page and 1 more document');
  });

  it('propagates reader warnings to the UI', async () => {
    const result = await importToPdf({
      files: [{ name: 'page.html', kind: 'html', bytes: new TextEncoder().encode('<p>Hi</p><img src="x.png">') }],
      created: CREATED,
    });
    expect(result.warnings.join(' ')).toMatch(/not copied/);
  });

  it('refuses to build an empty PDF', async () => {
    await expect(
      importToPdf({
        files: [{ name: 'empty.txt', kind: 'text', bytes: new TextEncoder().encode('   \n\n ') }],
        created: CREATED,
      }),
    ).rejects.toThrow(/No readable text/);
  });
});
