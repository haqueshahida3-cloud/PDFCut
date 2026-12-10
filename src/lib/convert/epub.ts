// PDF → EPUB 3. Hand-written OCF/OPF container on top of jszip.
//
// One chapter per PDF page, XHTML content, a navigation document and a small stylesheet. The `mimetype`
// entry is written first and stored uncompressed, as the EPUB specification requires, so readers such as
// Calibre, Apple Books, Kobo and Thorium accept the file.
import JSZip from 'jszip';
import type { Block, DocModel } from './model';
import { XML_HEADER, escapeXml, stableId, w3cdtf } from './xml';

const CSS = `body { font-family: Georgia, "Times New Roman", serif; line-height: 1.5; margin: 0 1em; }
h1, h2, h3 { font-family: "Segoe UI", Helvetica, Arial, sans-serif; line-height: 1.25; }
h1 { font-size: 1.6em; margin: 1em 0 0.6em; }
h2 { font-size: 1.3em; margin: 0.9em 0 0.5em; }
h3 { font-size: 1.1em; margin: 0.8em 0 0.4em; }
p { margin: 0 0 0.7em; text-align: justify; }
ul, ol { margin: 0 0 0.8em 1.2em; padding: 0; }
li { margin: 0 0 0.25em; }
table { border-collapse: collapse; width: 100%; margin: 0 0 1em; font-size: 0.95em; }
td, th { border: 1px solid #999; padding: 0.35em 0.5em; text-align: left; }
.page { page-break-after: always; }
`;

function blockXhtml(block: Block): string {
  switch (block.kind) {
    case 'heading':
      return `<h${block.level}>${escapeXml(block.text)}</h${block.level}>`;
    case 'paragraph':
      return `<p>${escapeXml(block.text)}</p>`;
    case 'list': {
      const tag = block.ordered ? 'ol' : 'ul';
      return `<${tag}>${block.items.map((item) => `<li>${escapeXml(item)}</li>`).join('')}</${tag}>`;
    }
    case 'table': {
      const [head, ...body] = block.rows;
      const headRow = head ? `<thead><tr>${head.map((c) => `<th>${escapeXml(c)}</th>`).join('')}</tr></thead>` : '';
      const bodyRows = body.map((row) => `<tr>${row.map((c) => `<td>${escapeXml(c)}</td>`).join('')}</tr>`).join('');
      return `<table>${headRow}<tbody>${bodyRows}</tbody></table>`;
    }
    default:
      return '';
  }
}

function chapterXhtml(title: string, blocks: Block[]): string {
  return `${XML_HEADER}
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en" xml:lang="en">
<head><meta charset="utf-8"/><title>${escapeXml(title)}</title><link rel="stylesheet" type="text/css" href="style.css"/></head>
<body><section class="page"><h1>${escapeXml(title)}</h1>${blocks.map(blockXhtml).join('\n')}</section></body>
</html>`;
}

export function epubParts(model: DocModel, created: Date): Record<string, string> {
  const pages = model.pages.length > 0 ? model.pages : [{ width: 0, height: 0, blocks: [] }];
  const identifier = `urn:uuid:${stableId(`${model.title}|${model.pages.length}|${created.toISOString()}`)}`;

  const chapters = pages.map((page, index) => {
    const heading = page.blocks.find((b): b is Extract<Block, { kind: 'heading' }> => b.kind === 'heading');
    const title = heading?.text ?? `Page ${index + 1}`;
    const blocks = heading ? page.blocks.filter((b) => b !== heading) : page.blocks;
    return { id: `chapter${index + 1}`, title, href: `chapter${index + 1}.xhtml`, xhtml: chapterXhtml(title, blocks) };
  });

  const manifest = chapters
    .map((chapter) => `    <item id="${chapter.id}" href="${chapter.href}" media-type="application/xhtml+xml"/>`)
    .join('\n');
  const spine = chapters.map((chapter) => `    <itemref idref="${chapter.id}"/>`).join('\n');

  const opf = `${XML_HEADER}
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="pub-id" xml:lang="en">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="pub-id">${identifier}</dc:identifier>
    <dc:title>${escapeXml(model.title)}</dc:title>
    <dc:language>en</dc:language>
    <dc:creator>PDFCut</dc:creator>
    <dc:source>PDFCut</dc:source>
    <meta property="dcterms:modified">${w3cdtf(created)}</meta>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="css" href="style.css" media-type="text/css"/>
${manifest}
  </manifest>
  <spine>
${spine}
  </spine>
</package>`;

  const nav = `${XML_HEADER}
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en" xml:lang="en">
<head><meta charset="utf-8"/><title>Contents</title></head>
<body>
  <nav epub:type="toc" id="toc">
    <h1>Contents</h1>
    <ol>
${chapters.map((chapter) => `      <li><a href="${chapter.href}">${escapeXml(chapter.title)}</a></li>`).join('\n')}
    </ol>
  </nav>
</body>
</html>`;

  const parts: Record<string, string> = {
    'META-INF/container.xml': `${XML_HEADER}
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>`,
    'OEBPS/content.opf': opf,
    'OEBPS/nav.xhtml': nav,
    'OEBPS/style.css': CSS,
  };
  for (const chapter of chapters) parts[`OEBPS/${chapter.href}`] = chapter.xhtml;
  return parts;
}

/** Packs an EPUB 3 book. Returns the .epub bytes (a ZIP container with an uncompressed mimetype). */
export async function toEpub(model: DocModel, options?: { created?: Date }): Promise<Uint8Array> {
  const zip = new JSZip();
  // Must be the first entry and must not be compressed (OCF 3.0, section 4).
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
  const parts = epubParts(model, options?.created ?? new Date());
  for (const [name, content] of Object.entries(parts)) {
    zip.file(name, content, { compression: 'DEFLATE', compressionOptions: { level: 6 } });
  }
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', compressionOptions: { level: 6 } });
}
