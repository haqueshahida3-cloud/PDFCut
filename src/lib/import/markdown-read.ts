// Markdown and plain-text readers.
//
// The same layout engine that draws Word and HTML content also draws a .md or .txt file, so importing a
// readme or notes produces a formatted PDF: headings, bullet and numbered lists, tables, block quotes,
// fenced code and inline bold/italic.
import {
  paragraph,
  plainRuns,
  type DocBlock,
  type ImportedDoc,
  type Run,
  type TableBlock,
  type TableCell,
} from './types';

function pushRun(runs: Run[], text: string, bold = false, italic = false): void {
  if (!text) return;
  runs.push({ text, bold: bold || undefined, italic: italic || undefined });
}

/** `**bold**`, `_italic_`, `` `code` ``, `[text](url)` and escaped characters. */
export function inlineMarkdown(input: string): Run[] {
  const source = input
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '');
  const runs: Run[] = [];
  let plain = '';
  let i = 0;

  const flushPlain = (): void => {
    if (plain) pushRun(runs, plain);
    plain = '';
  };

  while (i < source.length) {
    const char = source[i];
    if (char === '\\' && i + 1 < source.length) {
      plain += source[i + 1];
      i += 2;
      continue;
    }
    if ((char === '*' || char === '_') && source.startsWith(char + char, i)) {
      const marker = char + char;
      const end = source.indexOf(marker, i + 2);
      if (end > i + 2) {
        flushPlain();
        pushRun(runs, source.slice(i + 2, end), true);
        i = end + 2;
        continue;
      }
    }
    if (char === '*' || char === '_') {
      const end = source.indexOf(char, i + 1);
      if (end > i + 1) {
        flushPlain();
        pushRun(runs, source.slice(i + 1, end), false, true);
        i = end + 1;
        continue;
      }
    }
    if (char === '`') {
      const end = source.indexOf('`', i + 1);
      if (end > i + 1) {
        flushPlain();
        pushRun(runs, source.slice(i + 1, end));
        i = end + 1;
        continue;
      }
    }
    plain += char;
    i += 1;
  }
  flushPlain();
  return runs;
}

function splitTableRow(line: string): string[] {
  let text = line.trim();
  if (text.startsWith('|')) text = text.slice(1);
  if (text.endsWith('|')) text = text.slice(0, -1);
  return text.split('|').map((cell) => cell.trim());
}

const TABLE_SEPARATOR = /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/;

export function readMarkdown(text: string, title: string): ImportedDoc {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const blocks: DocBlock[] = [];
  const warnings = new Set<string>();
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];

    if (line.trim() === '') {
      index += 1;
      continue;
    }

    const fence = /^\s*```/.exec(line);
    if (fence) {
      const body: string[] = [];
      index += 1;
      while (index < lines.length && !/^\s*```/.test(lines[index])) {
        body.push(lines[index]);
        index += 1;
      }
      index += 1;
      const built = paragraph(plainRuns(body.join('\n')), 'mono');
      if (built) blocks.push(built);
      continue;
    }

    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      const level = Math.min(3, heading[1].length);
      const built = paragraph(inlineMarkdown(heading[2].trim()), level === 1 ? 'heading1' : level === 2 ? 'heading2' : 'heading3');
      if (built) blocks.push(built);
      index += 1;
      continue;
    }

    if (/^ {0,3}([-*_])(?:\s*\1){2,}\s*$/.test(line)) {
      // Thematic break: horizontal rules have no meaning in a printed page.
      index += 1;
      continue;
    }

    if (/^\s*>/.test(line)) {
      const quote: string[] = [];
      while (index < lines.length && /^\s*>/.test(lines[index])) {
        quote.push(lines[index].replace(/^\s*>\s?/, ''));
        index += 1;
      }
      const built = paragraph(inlineMarkdown(quote.join(' ').trim()), 'quote');
      if (built) blocks.push(built);
      continue;
    }

    if (line.includes('|') && index + 1 < lines.length && TABLE_SEPARATOR.test(lines[index + 1])) {
      const header = splitTableRow(line);
      const rows: TableCell[][] = [
        header.map((cell) => ({ runs: inlineMarkdown(cell), header: true, align: 'left' as const })),
      ];
      index += 2;
      while (index < lines.length && lines[index].includes('|') && lines[index].trim() !== '') {
        const cells = splitTableRow(lines[index]);
        rows.push(
          cells.map((value) => {
            const numeric = /^-?\d+(?:\.\d+)?$/.test(value);
            return { runs: inlineMarkdown(value), align: numeric ? ('right' as const) : ('left' as const) };
          }),
        );
        index += 1;
      }
      const width = rows.reduce((max, row) => Math.max(max, row.length), 0);
      const padded = rows.map((row) => Array.from({ length: width }, (_, k) => row[k] ?? { runs: [] }));
      const table: TableBlock = { kind: 'table', rows: padded, header: true };
      blocks.push(table);
      continue;
    }

    const bullet = /^(\s*)[-*+]\s+(.*)$/.exec(line);
    const ordered = /^(\s*)(\d{1,3})[.)]\s+(.*)$/.exec(line);
    if (bullet || ordered) {
      const indent = (bullet?.[1] ?? ordered?.[1] ?? '').length;
      const level = Math.min(4, Math.floor(indent / 2));
      const marker = ordered ? `${ordered[2]}.` : '•';
      const body = bullet ? bullet[2] : ordered ? ordered[3] : '';
      const built = paragraph(inlineMarkdown(body.trim()), 'body', { ordered: Boolean(ordered), marker, level });
      if (built) blocks.push(built);
      index += 1;
      // Continuation lines of the same list item are indented and have no marker.
      continue;
    }

    // A paragraph: consecutive plain lines, joined with spaces unless the line ends with two spaces.
    const body: string[] = [];
    while (index < lines.length) {
      const current = lines[index];
      if (current.trim() === '') break;
      if (/^(#{1,6})\s+/.test(current) || /^\s*```/.test(current) || /^\s*>/.test(current)) break;
      if (/^(\s*)[-*+]\s+/.test(current) || /^(\s*)\d{1,3}[.)]\s+/.test(current)) break;
      if (current.includes('|') && index + 1 < lines.length && TABLE_SEPARATOR.test(lines[index + 1])) break;
      const hardBreak = / {2}$/.test(current);
      const cleaned = current.trim();
      body.push(hardBreak ? `${cleaned}\n` : cleaned);
      index += 1;
    }
    if (body.length > 0) {
      let joined = '';
      for (const part of body) joined = !joined ? part : joined.endsWith('\n') ? joined + part : `${joined} ${part}`;
      const built = paragraph(inlineMarkdown(joined.trim()), 'body');
      if (built) blocks.push(built);
    }
  }

  if (blocks.length === 0) warnings.add('No text was found in this file.');

  return { title, blocks, warnings: [...warnings] };
}

export function readPlainText(text: string, title: string): ImportedDoc {
  const paragraphs = text.replace(/\r\n?/g, '\n').split(/\n{2,}/);
  const blocks: DocBlock[] = [];
  for (const part of paragraphs) {
    const built = paragraph(plainRuns(part.replace(/^\n+|\n+$/g, '')), 'body');
    if (built) blocks.push(built);
  }
  return {
    title,
    blocks,
    warnings: blocks.length === 0 ? ['No text was found in this file.'] : [],
  };
}
