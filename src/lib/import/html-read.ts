// HTML reader.
//
// Browsers have DOMParser, but the layout engine also runs in Node (tests) and inside a worker, so the
// reader is a small tolerant tokenizer instead of a DOM dependency. It understands the structural tags a
// document is written with — headings, paragraphs, lists, tables, block quotes, preformatted blocks and
// inline bold/italic — and ignores scripts, styles, images and embedded objects.
import { decodeEntities } from './xml-parse';
import {
  normalizeRuns,
  paragraph,
  type BlockStyle,
  type DocBlock,
  type ImportedDoc,
  type ParaBlock,
  type Run,
  type TableBlock,
  type TableCell,
} from './types';

const BLOCK_OPEN = new Set([
  'p',
  'div',
  'section',
  'article',
  'header',
  'footer',
  'main',
  'aside',
  'nav',
  'figure',
  'figcaption',
  'address',
  'form',
  'fieldset',
  'dl',
  'dt',
  'dd',
  'center',
]);

const HEADINGS: Record<string, BlockStyle> = {
  h1: 'heading1',
  h2: 'heading2',
  h3: 'heading3',
  h4: 'heading3',
  h5: 'heading3',
  h6: 'heading3',
};

const VOID_TAGS = new Set(['br', 'hr', 'img', 'meta', 'link', 'input', 'source', 'area', 'base', 'col', 'embed', 'param', 'track', 'wbr']);

const SKIPPED = new Set(['script', 'style', 'noscript', 'svg', 'canvas', 'iframe', 'template', 'object', 'video', 'audio']);

type Mode = 'body' | 'quote' | 'pre' | 'cell';

interface Token {
  kind: 'text' | 'open' | 'close';
  name: string;
  text: string;
  selfClosing: boolean;
}

function tokenize(html: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < html.length) {
    const lt = html.indexOf('<', i);
    if (lt === -1) {
      tokens.push({ kind: 'text', name: '', text: html.slice(i), selfClosing: false });
      break;
    }
    if (lt > i) tokens.push({ kind: 'text', name: '', text: html.slice(i, lt), selfClosing: false });

    if (html.startsWith('<!--', lt)) {
      const end = html.indexOf('-->', lt + 4);
      i = end === -1 ? html.length : end + 3;
      continue;
    }
    if (html.startsWith('<![CDATA[', lt)) {
      const end = html.indexOf(']]>', lt + 9);
      tokens.push({ kind: 'text', name: '', text: html.slice(lt + 9, end === -1 ? html.length : end), selfClosing: false });
      i = end === -1 ? html.length : end + 3;
      continue;
    }
    if (html.startsWith('<!', lt) || html.startsWith('<?', lt)) {
      const end = html.indexOf('>', lt);
      i = end === -1 ? html.length : end + 1;
      continue;
    }

    let end = lt + 1;
    let quote: string | null = null;
    for (; end < html.length; end++) {
      const char = html[end];
      if (quote) {
        if (char === quote) quote = null;
      } else if (char === '"' || char === "'") {
        quote = char;
      } else if (char === '>') {
        break;
      }
    }
    if (end >= html.length) {
      tokens.push({ kind: 'text', name: '', text: html.slice(lt), selfClosing: false });
      break;
    }
    const inside = html.slice(lt + 1, end);
    i = end + 1;
    if (inside.startsWith('/')) {
      const name = inside.slice(1).trim().toLowerCase().split(/\s/)[0];
      if (name) tokens.push({ kind: 'close', name, text: '', selfClosing: false });
      continue;
    }
    const selfClosing = inside.trimEnd().endsWith('/');
    const body = selfClosing ? inside.trimEnd().slice(0, -1) : inside;
    const name = body.trim().split(/[\s/]/)[0].toLowerCase();
    if (!name) continue;
    tokens.push({ kind: 'open', name, text: '', selfClosing: selfClosing || VOID_TAGS.has(name) });
  }
  return tokens;
}

function collapseWhitespace(value: string): string {
  return value.replace(/[ \t\r\n\f]+/g, ' ');
}

function trimRuns(runs: Run[]): Run[] {
  const out = normalizeRuns(runs.map((run) => ({ ...run })));
  if (out.length === 0) return out;
  out[0].text = out[0].text.replace(/^[ \t\n\r]+/, '');
  const last = out[out.length - 1];
  last.text = last.text.replace(/[ \t\n\r]+$/, '');
  return out.filter((run) => run.text.length > 0);
}

export function readHtml(html: string, fallbackTitle: string): ImportedDoc {
  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  const docTitle = titleMatch ? collapseWhitespace(decodeEntities(titleMatch[1])).trim() : '';

  const warnings = new Set<string>();
  const blocks: DocBlock[] = [];

  let buffer: Run[] = [];
  let bold = 0;
  let italic = 0;
  let mode: Mode = 'body';
  let heading: BlockStyle | null = null;
  let pre = false;
  let skipDepth = 0;
  let skipTag = '';
  let inHead = false;

  const lists: Array<{ ordered: boolean; count: number }> = [];
  let listMarker: { ordered: boolean; marker: string; level: number } | null = null;

  let table: { rows: TableCell[][]; row: TableCell[] } | null = null;
  let cell: Run[] | null = null;
  let cellHeader = false;
  let images = 0;

  const currentStyle = (): BlockStyle => heading ?? (mode === 'quote' ? 'quote' : mode === 'pre' ? 'mono' : 'body');

  const flush = (): void => {
    const runs = trimRuns(buffer);
    buffer = [];
    if (runs.length === 0) return;

    if (cell !== null) {
      cell.push(...runs);
      return;
    }
    if (table) return;

    const style = currentStyle();
    let built: ParaBlock | null = null;
    if (mode === 'body' && heading === null && listMarker) {
      built = paragraph(runs, 'body', { ...listMarker });
      listMarker = null;
    } else {
      built = paragraph(runs, style);
    }
    if (built) blocks.push(built);
  };

  const startBlock = (): void => {
    flush();
    mode = 'body';
    heading = null;
    listMarker = null;
  };

  for (const token of tokenize(html)) {
    if (token.kind === 'text') {
      if (skipDepth > 0 || inHead) continue;
      const raw = token.text;
      if (!raw) continue;
      const text = pre ? decodeEntities(raw) : collapseWhitespace(decodeEntities(raw));
      if (!text) continue;
      const runs = buffer;
      runs.push({ text, bold: bold > 0 || undefined, italic: italic > 0 || undefined });
      buffer = runs;
      continue;
    }

    const name = token.name;

    if (token.kind === 'open') {
      if (skipDepth > 0) {
        if (name === skipTag && !token.selfClosing) skipDepth++;
        continue;
      }
      if (SKIPPED.has(name)) {
        if (!token.selfClosing) {
          skipDepth = 1;
          skipTag = name;
        }
        continue;
      }
      if (name === 'head') {
        inHead = true;
        continue;
      }
      if (inHead) continue;

      if (name === 'br') {
        if (skipDepth === 0) buffer.push({ text: '\n' });
        continue;
      }
      if (name === 'img') {
        images++;
        continue;
      }
      if (name === 'b' || name === 'strong') {
        bold++;
        continue;
      }
      if (name === 'i' || name === 'em') {
        italic++;
        continue;
      }
      if (name === 'table') {
        flush();
        table = { rows: [], row: [] };
        cell = null;
        mode = 'cell';
        heading = null;
        listMarker = null;
        continue;
      }
      if (name === 'tr' && table) {
        flush();
        table.row = [];
        continue;
      }
      if ((name === 'td' || name === 'th') && table) {
        flush();
        cell = [];
        cellHeader = name === 'th';
        continue;
      }
      if ((name === 'ul' || name === 'ol')) {
        flush();
        mode = 'body';
        heading = null;
        lists.push({ ordered: name === 'ol', count: 0 });
        continue;
      }
      if (name === 'li') {
        flush();
        heading = null;
        mode = 'body';
        const list = lists[lists.length - 1];
        if (list) {
          list.count += 1;
          listMarker = {
            ordered: list.ordered,
            marker: list.ordered ? `${list.count}.` : '•',
            level: Math.min(4, Math.max(0, lists.length - 1)),
          };
        } else {
          listMarker = { ordered: false, marker: '•', level: 0 };
        }
        continue;
      }
      if (HEADINGS[name]) {
        startBlock();
        heading = HEADINGS[name];
        continue;
      }
      if (name === 'blockquote') {
        startBlock();
        mode = 'quote';
        continue;
      }
      if (name === 'pre') {
        startBlock();
        mode = 'pre';
        pre = true;
        continue;
      }
      if (BLOCK_OPEN.has(name)) {
        // A new block boundary flushes pending inline text, but keeps the list marker semantics.
        if (name !== 'div' || buffer.length > 0) {
          flush();
          if (heading === null) mode = 'body';
        }
        continue;
      }
      continue;
    }

    // Closing tags.
    if (skipDepth > 0) {
      if (name === skipTag) skipDepth = Math.max(0, skipDepth - 1);
      continue;
    }
    if (name === 'head') {
      inHead = false;
      continue;
    }
    if (inHead) continue;
    if (name === 'b' || name === 'strong') {
      bold = Math.max(0, bold - 1);
      continue;
    }
    if (name === 'i' || name === 'em') {
      italic = Math.max(0, italic - 1);
      continue;
    }
    if ((name === 'td' || name === 'th') && table && cell !== null) {
      flush();
      const runs = trimRuns(cell);
      const built: TableCell = { runs, header: cellHeader || undefined };
      const first = runs[0]?.text ?? '';
      if (/^-?\d+(?:\.\d+)?$/.test(first) && runs.length === 1) built.align = 'right';
      table.row.push(built);
      cell = null;
      continue;
    }
    if (name === 'tr' && table) {
      flush();
      if (table.row.length > 0) table.rows.push(table.row);
      table.row = [];
      continue;
    }
    if (name === 'table' && table) {
      flush();
      if (table.row.length > 0) table.rows.push(table.row);
      const width = table.rows.reduce((max, row) => Math.max(max, row.length), 0);
      if (width > 0) {
        const rows = table.rows.map((row) =>
          Array.from({ length: width }, (_, index) => row[index] ?? ({ runs: [] } as TableCell)),
        );
        const built: TableBlock = { kind: 'table', rows, header: rows[0].some((c) => c.header) };
        blocks.push(built);
      }
      table = null;
      cell = null;
      mode = 'body';
      continue;
    }
    if (name === 'pre') {
      flush();
      pre = false;
      mode = 'body';
      continue;
    }
    if (HEADINGS[name]) {
      flush();
      heading = null;
      mode = 'body';
      continue;
    }
    if (name === 'li') {
      flush();
      listMarker = null;
      mode = 'body';
      continue;
    }
    if (name === 'blockquote') {
      flush();
      mode = 'body';
      continue;
    }
    if (name === 'ul' || name === 'ol') {
      flush();
      lists.pop();
      mode = 'body';
      continue;
    }
    if (BLOCK_OPEN.has(name)) {
      flush();
      mode = 'body';
      continue;
    }
  }
  flush();

  if (images > 0) {
    warnings.add(`${images} image${images === 1 ? '' : 's'} were not copied: PDFCut imports the text, lists and tables of a web page.`);
  }
  if (blocks.length === 0) warnings.add('No readable text was found in this HTML file.');

  return {
    title: docTitle || fallbackTitle,
    blocks,
    warnings: [...warnings],
  };
}
