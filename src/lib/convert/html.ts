// PDF → HTML (rich). One <section> per PDF page, real headings, lists and tables, a self-contained
// stylesheet and no scripts — so the file opens offline in any browser and passes strict CSPs.
import type { Block, DocModel } from './model';
import { escapeXml } from './xml';

const CSS = `:root { color-scheme: light dark; }
body { margin: 0 auto; max-width: 46rem; padding: 2.5rem 1.25rem 4rem; font: 16px/1.6 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #16181d; background: #fff; }
h1, h2, h3, h4 { line-height: 1.25; margin: 1.6em 0 0.6em; }
h1 { font-size: 1.9em; } h2 { font-size: 1.45em; } h3 { font-size: 1.2em; }
p { margin: 0 0 0.9em; }
ul, ol { margin: 0 0 1em 1.35em; padding: 0; }
li { margin: 0 0 0.3em; }
table { border-collapse: collapse; width: 100%; margin: 0 0 1.2em; font-size: 0.95em; }
th, td { border: 1px solid #d0d4dc; padding: 0.4em 0.6em; text-align: left; vertical-align: top; }
th { background: #f4f5f9; }
section.page { padding-bottom: 1.5rem; break-after: page; }
section.page + section.page { border-top: 1px solid #e5e7eb; padding-top: 1.5rem; }
.doc-title { font-size: 2em; margin: 0 0 1.2em; }
footer { margin-top: 3rem; color: #6b7280; font-size: 0.85em; }
@media (prefers-color-scheme: dark) { body { color: #e6e8ee; background: #0e1016; } th { background: #171a22; } th, td { border-color: #2a2f3a; } footer { color: #9aa3b2; } }
@media print { body { max-width: none; padding: 0; } section.page + section.page { border: 0; } }`;

function blockHtml(block: Block): string {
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
      const headRow = head ? `<thead><tr>${head.map((cell) => `<th>${escapeXml(cell)}</th>`).join('')}</tr></thead>` : '';
      const bodyRows = body
        .map((row) => `<tr>${row.map((cell) => `<td>${escapeXml(cell)}</td>`).join('')}</tr>`)
        .join('');
      return `<table>${headRow}<tbody>${bodyRows}</tbody></table>`;
    }
    default:
      return '';
  }
}

export function toHtmlDocument(model: DocModel, options?: { generator?: string }): string {
  const sections = model.pages
    .map((page, index) => `  <section class="page" id="page-${index + 1}" aria-label="Page ${index + 1}">\n${page.blocks
      .map((block) => `    ${blockHtml(block)}`)
      .join('\n')}\n  </section>`)
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<meta name="generator" content="${escapeXml(options?.generator ?? 'PDFCut')}"/>
<title>${escapeXml(model.title)}</title>
<style>${CSS}</style>
</head>
<body>
<h1 class="doc-title">${escapeXml(model.title)}</h1>
${sections}
<footer>Converted locally by PDFCut — no file left this device.</footer>
</body>
</html>
`;
}
