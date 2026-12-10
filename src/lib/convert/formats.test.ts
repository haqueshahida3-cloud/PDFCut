import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { toDocx, docxParts } from './docx';
import { toEpub, epubParts } from './epub';
import { toHtmlDocument } from './html';
import type { DocModel } from './model';
import { toPptx, pptxParts, slideOf } from './pptx';
import { svgDocument } from './svg';
import { columnName, escapeXml, isNumeric, sanitizeText, stableId, w3cdtf } from './xml';
import { pageRows, sheetsOf, toXlsx, xlsxParts } from './xlsx';

const created = new Date('2026-12-07T09:30:00Z');

const model: DocModel = {
  title: 'Quarterly & <Annual> Report',
  pages: [
    {
      width: 595,
      height: 842,
      blocks: [
        { kind: 'heading', level: 1, text: 'Overview' },
        { kind: 'paragraph', text: 'Revenue grew 12% over the quarter.' },
        { kind: 'list', ordered: false, items: ['Opened three offices', 'Hired 40 engineers'] },
        { kind: 'table', rows: [['Region', 'Revenue'], ['EMEA', '1,200'], ['APAC', '980.50']], header: false },
      ],
    },
    {
      width: 595,
      height: 842,
      blocks: [
        { kind: 'heading', level: 2, text: 'Outlook' },
        { kind: 'paragraph', text: 'The next quarter is on plan.' },
      ],
    },
  ],
};

const textOf = (zip: JSZip, name: string): Promise<string> => zip.file(name)!.async('string');

describe('XML helpers', () => {
  it('escapes markup and drops characters XML cannot represent', () => {
    expect(escapeXml('a & b < c > "d" \'e\'')).toBe('a &amp; b &lt; c &gt; &quot;d&quot; &apos;e&apos;');
    expect(sanitizeText('ok\u0000\u0007fine')).toBe('okfine');
    expect(sanitizeText('keep\u0009tab')).toBe('keep\u0009tab');
  });

  it('maps column indexes and recognises numeric cells', () => {
    expect([0, 1, 25, 26, 27].map(columnName)).toEqual(['A', 'B', 'Z', 'AA', 'AB']);
    expect(isNumeric('1,200')).toBe(true);
    expect(isNumeric('12.5')).toBe(true);
    expect(isNumeric('12 apples')).toBe(false);
    expect(isNumeric('')).toBe(false);
  });

  it('formats W3CDTF timestamps and stable identifiers deterministically', () => {
    expect(w3cdtf(created)).toBe('2026-12-07T09:30:00Z');
    expect(stableId('abc')).toBe(stableId('abc'));
    expect(stableId('abc')).not.toBe(stableId('abd'));
  });
});

describe('DOCX export', () => {
  it('writes a Word package with document, styles and core properties', async () => {
    const parts = docxParts(model, created);
    expect(Object.keys(parts).sort()).toEqual(
      ['[Content_Types].xml', '_rels/.rels', 'docProps/app.xml', 'docProps/core.xml', 'word/_rels/document.xml.rels', 'word/document.xml', 'word/styles.xml'].sort(),
    );

    const zip = await JSZip.loadAsync(await toDocx(model, { created }));
    const document = await textOf(zip, 'word/document.xml');
    expect(document).toContain('w:document');
    expect(document).toContain('Quarterly &amp; &lt;Annual&gt; Report');
    expect(document).toContain('w:pStyle w:val="Heading1"');
    expect(document).toContain('w:pStyle w:val="Heading2"');
    expect(document).toContain('<w:tbl>');
    expect(document).toContain('w:type="page"');
    expect(document).toContain('• Opened three offices');
    expect(document).toContain('<w:tc>');

    const styles = await textOf(zip, 'word/styles.xml');
    expect(styles).toContain('w:styleId="Heading1"');
    expect(styles).toContain('w:styleId="TableGrid"');

    const core = await textOf(zip, 'docProps/core.xml');
    expect(core).toContain('<dc:title>Quarterly &amp; &lt;Annual&gt; Report</dc:title>');
    expect(core).toContain('2026-12-07T09:30:00Z');
    expect(core).toContain('<dc:creator>PDFCut</dc:creator>');
  });
});

describe('XLSX export', () => {
  it('creates one worksheet per page with numeric cells and inline strings', async () => {
    const parts = xlsxParts(model, created);
    const workbook = parts['xl/workbook.xml'];
    expect(workbook).toContain('name="Page 1"');
    expect(workbook).toContain('name="Page 2"');
    expect(parts['xl/_rels/workbook.xml.rels']).toContain('worksheets/sheet2.xml');
    expect(parts['[Content_Types].xml']).toContain('/xl/worksheets/sheet2.xml');

    const sheet = parts['xl/worksheets/sheet1.xml'];
    expect(sheet).toContain('<c r="A1" t="inlineStr"><is><t xml:space="preserve">Overview</t></is></c>');
    expect(sheet).toContain('<c r="B6"><v>1200</v></c>');
    expect(sheet).toContain('<c r="B7"><v>980.50</v></c>');
    expect(sheet).toContain('<cols>');

    const zip = await JSZip.loadAsync(await toXlsx(model, { created }));
    expect(Object.keys(zip.files)).toContain('xl/worksheets/sheet2.xml');
  });

  it('flattens every block kind into rows', () => {
    const rows = pageRows(model.pages[0].blocks);
    expect(rows[0]).toEqual(['Overview']);
    expect(rows[1]).toEqual(['Revenue grew 12% over the quarter.']);
    expect(rows.slice(2)).toEqual([
      ['Opened three offices'],
      ['Hired 40 engineers'],
      ['Region', 'Revenue'],
      ['EMEA', '1,200'],
      ['APAC', '980.50'],
    ]);
    expect(sheetsOf({ title: 'x', pages: [] })).toEqual([{ name: 'Sheet1', rows: [] }]);
  });
});

describe('PPTX export', () => {
  it('builds a valid part list and one slide per page', () => {
    const parts = pptxParts(model, created);
    expect(parts['ppt/presentation.xml']).toContain('<p:sldSz cx="12192000" cy="6858000"');
    expect(parts['ppt/presentation.xml']).toContain('<p:sldId id="256" r:id="rId2"/>');
    expect(parts['ppt/presentation.xml']).toContain('<p:sldId id="257" r:id="rId3"/>');
    expect(parts['ppt/_rels/presentation.xml.rels']).toContain('slides/slide2.xml');
    expect(parts['ppt/slideMasters/slideMaster1.xml']).toContain('<p:clrMap');
    expect(parts['ppt/slideLayouts/slideLayout1.xml']).toContain('type="blank"');
    expect(parts['ppt/theme/theme1.xml']).toContain('<a:themeElements>');

    const slide = parts['ppt/slides/slide1.xml'];
    expect(slide).toContain('Overview');
    expect(slide).toContain('Revenue grew 12% over the quarter.');
    expect(slide).toContain('<a:buChar char="•"/>');
    expect(parts['ppt/slides/slide2.xml']).toContain('Outlook');
  });

  it('uses the first line as the title and flattens tables into bullets', () => {
    const content = slideOf(model.pages[0], 0);
    expect(content.title).toBe('Overview');
    expect(content.lines).toContain('Region  ·  Revenue');
    expect(content.lines).toContain('APAC  ·  980.50');
  });

  it('packs the slides into a zip container', async () => {
    const zip = await JSZip.loadAsync(await toPptx(model, { created }));
    expect(Object.keys(zip.files)).toContain('ppt/slides/slide2.xml');
    expect(Object.keys(zip.files)).toContain('[Content_Types].xml');
  });
});

describe('EPUB export', () => {
  it('writes an OCF container whose first entry is the uncompressed mimetype', async () => {
    const bytes = await toEpub(model, { created });
    const head = new TextDecoder('latin1').decode(bytes.subarray(0, 64));
    expect(head).toContain('mimetype');
    expect(head.indexOf('mimetype')).toBeLessThan(head.indexOf('application/epub+zip'));

    const zip = await JSZip.loadAsync(bytes);
    const names = Object.keys(zip.files);
    expect(names[0]).toBe('mimetype');
    expect(await textOf(zip, 'mimetype')).toBe('application/epub+zip');
    expect(names).toContain('META-INF/container.xml');
    expect(names).toContain('OEBPS/content.opf');
    expect(names).toContain('OEBPS/nav.xhtml');
    expect(names).toContain('OEBPS/chapter1.xhtml');
    expect(names).toContain('OEBPS/chapter2.xhtml');
  });

  it('describes the book in the package document and builds a table of contents', () => {
    const parts = epubParts(model, created);
    const opf = parts['OEBPS/content.opf'];
    expect(opf).toContain('version="3.0"');
    expect(opf).toContain('<dc:title>Quarterly &amp; &lt;Annual&gt; Report</dc:title>');
    expect(opf).toContain('<dc:language>en</dc:language>');
    expect(opf).toContain('<meta property="dcterms:modified">2026-12-07T09:30:00Z</meta>');
    expect(opf).toContain('<itemref idref="chapter2"/>');
    expect(parts['OEBPS/nav.xhtml']).toContain('<a href="chapter2.xhtml">Outlook</a>');
    expect(parts['OEBPS/chapter1.xhtml']).toContain('<h1>Overview</h1>');
    expect(parts['OEBPS/chapter1.xhtml']).toContain('<td>EMEA</td>');
  });
});

describe('SVG export', () => {
  it('embeds the rendered page with its real pixel size and escapes the title', () => {
    const svg = svgDocument({ pngBase64: 'iVBORw0KGgo=', width: 1190, height: 1684, title: 'A & B <page>' });
    expect(svg).toContain('width="1190" height="1684"');
    expect(svg).toContain('viewBox="0 0 1190 1684"');
    expect(svg).toContain('href="data:image/png;base64,iVBORw0KGgo="');
    expect(svg).toContain('<title>A &amp; B &lt;page&gt;</title>');
    expect(svg).toContain('role="img"');
  });
});

describe('HTML export', () => {
  it('produces a self-contained, script-free document with real structure', () => {
    const html = toHtmlDocument(model);
    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(html).toContain('<title>Quarterly &amp; &lt;Annual&gt; Report</title>');
    expect(html).toContain('<h1>Overview</h1>');
    expect(html).toContain('<ul><li>Opened three offices</li>');
    expect(html).toContain('<td>EMEA</td>');
    expect(html).toContain('<section class="page" id="page-2"');
    expect(html).toContain('<style>');
    expect(html).not.toContain('<script');
  });
});
