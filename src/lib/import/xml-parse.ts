// A small, tolerant XML reader for OOXML parts (WordprocessingML, SpreadsheetML, PresentationML).
//
// It is deliberately not a validating parser: Office writes well-formed XML, so a scanner that
// understands elements, attributes, text, CDATA and entities is enough — and it keeps the import
// feature free of new dependencies. Malformed markup never throws; the scanner skips what it cannot
// read so a slightly damaged file still produces a PDF.

export interface XmlNode {
  name: string;
  attrs: Record<string, string>;
  children: XmlNode[];
  /** Text directly inside this element (descendant text lives on the descendants). */
  text: string;
}

const ROOT_NAME = '#root';

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00a0',
  ensp: '\u2002',
  emsp: '\u2003',
  thinsp: '\u2009',
  mdash: '\u2014',
  ndash: '\u2013',
  hellip: '\u2026',
  lsquo: '\u2018',
  rsquo: '\u2019',
  sbquo: '\u201a',
  ldquo: '\u201c',
  rdquo: '\u201d',
  bdquo: '\u201e',
  bull: '\u2022',
  dagger: '\u2020',
  copy: '\u00a9',
  reg: '\u00ae',
  trade: '\u2122',
  euro: '\u20ac',
  pound: '\u00a3',
  yen: '\u00a5',
  cent: '\u00a2',
  deg: '\u00b0',
  plusmn: '\u00b1',
  times: '\u00d7',
  divide: '\u00f7',
  frac12: '\u00bd',
  frac14: '\u00bc',
  frac34: '\u00be',
  laquo: '\u00ab',
  raquo: '\u00bb',
  sect: '\u00a7',
  para: '\u00b6',
  middot: '\u00b7',
};

/** `w:p` → `p`; tags without a prefix are returned unchanged. */
export function localName(name: string): string {
  const colon = name.indexOf(':');
  return colon === -1 ? name : name.slice(colon + 1);
}

export function decodeEntities(value: string): string {
  return value.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);/g, (whole, body: string) => {
    if (body.startsWith('#')) {
      const hex = body[1] === 'x' || body[1] === 'X';
      const code = Number.parseInt(hex ? body.slice(2) : body.slice(1), hex ? 16 : 10);
      if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return whole;
      try {
        return String.fromCodePoint(code);
      } catch {
        return whole;
      }
    }
    return NAMED_ENTITIES[body.toLowerCase()] ?? whole;
  });
}

function parseAttributes(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const pattern = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source))) {
    const name = match[1];
    const raw = match[2] ?? match[3] ?? match[4] ?? '';
    attrs[name] = decodeEntities(raw);
  }
  return attrs;
}

/** Index of the `>` that ends the tag starting at `start`, ignoring `>` inside quoted values. */
function tagEnd(source: string, start: number): number {
  let quote: string | null = null;
  for (let i = start + 1; i < source.length; i++) {
    const char = source[i];
    if (quote) {
      if (char === quote) quote = null;
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === '>') {
      return i;
    }
  }
  return -1;
}

function addText(stack: XmlNode[], raw: string): void {
  if (!raw) return;
  stack[stack.length - 1].text += decodeEntities(raw);
}

export function parseXml(source: string): XmlNode {
  const root: XmlNode = { name: ROOT_NAME, attrs: {}, children: [], text: '' };
  const stack: XmlNode[] = [root];
  let i = 0;

  // A byte-order mark or stray whitespace before the declaration is harmless.
  if (source.charCodeAt(0) === 0xfeff) i = 1;

  while (i < source.length) {
    const lt = source.indexOf('<', i);
    if (lt === -1) {
      addText(stack, source.slice(i));
      break;
    }
    if (lt > i) addText(stack, source.slice(i, lt));

    if (source.startsWith('<!--', lt)) {
      const end = source.indexOf('-->', lt + 4);
      i = end === -1 ? source.length : end + 3;
      continue;
    }
    if (source.startsWith('<![CDATA[', lt)) {
      const end = source.indexOf(']]>', lt + 9);
      const raw = source.slice(lt + 9, end === -1 ? source.length : end);
      stack[stack.length - 1].text += raw;
      i = end === -1 ? source.length : end + 3;
      continue;
    }
    if (source.startsWith('<?', lt)) {
      const end = source.indexOf('?>', lt);
      i = end === -1 ? source.length : end + 2;
      continue;
    }
    if (source.startsWith('<!', lt)) {
      const end = source.indexOf('>', lt);
      i = end === -1 ? source.length : end + 1;
      continue;
    }

    const end = tagEnd(source, lt);
    if (end === -1) {
      // Unterminated tag: keep the rest as text so nothing silently disappears.
      addText(stack, source.slice(lt));
      break;
    }
    const inside = source.slice(lt + 1, end);
    i = end + 1;

    if (inside.startsWith('/')) {
      const name = inside.slice(1).trim();
      for (let depth = stack.length - 1; depth > 0; depth--) {
        if (stack[depth].name === name) {
          stack.length = depth;
          break;
        }
      }
      continue;
    }

    const selfClosing = inside.trimEnd().endsWith('/');
    const body = selfClosing ? inside.trimEnd().slice(0, -1) : inside;
    const space = body.search(/\s/);
    const name = (space === -1 ? body : body.slice(0, space)).trim();
    if (!name) continue;
    const node: XmlNode = {
      name,
      attrs: parseAttributes(space === -1 ? '' : body.slice(space)),
      children: [],
      text: '',
    };
    stack[stack.length - 1].children.push(node);
    if (!selfClosing) stack.push(node);
  }

  return root;
}

/** The single document element under the virtual `#root`, e.g. `<w:document>` or `<workbook>`. */
export function documentRoot(node: XmlNode): XmlNode {
  return node.name === ROOT_NAME && node.children.length > 0 ? node.children[0] : node;
}

function matches(node: XmlNode, name: string): boolean {
  return node.name === name || localName(node.name) === name;
}

/** First direct child with that name (full `w:p` or local `p` both work). */
export function child(node: XmlNode | undefined, name: string): XmlNode | undefined {
  if (!node) return undefined;
  return node.children.find((c) => matches(c, name));
}

export function childrenNamed(node: XmlNode | undefined, name: string): XmlNode[] {
  if (!node) return [];
  return node.children.filter((c) => matches(c, name));
}

/** Follows a slash-separated path, e.g. `w:document/w:body`. */
export function findPath(node: XmlNode | undefined, path: string): XmlNode | undefined {
  let current = node;
  for (const part of path.split('/')) {
    current = child(current, part);
    if (!current) return undefined;
  }
  return current;
}

/** Every descendant (document order) whose name matches. */
export function descendants(node: XmlNode, name: string, out: XmlNode[] = [], depth = 0): XmlNode[] {
  if (depth > 64) return out;
  for (const c of node.children) {
    if (matches(c, name)) out.push(c);
    descendants(c, name, out, depth + 1);
  }
  return out;
}

/** All text below a node, in document order. */
export function textContent(node: XmlNode | undefined, depth = 0): string {
  if (!node || depth > 64) return '';
  let out = node.text;
  for (const c of node.children) out += textContent(c, depth + 1);
  return out;
}

/** An OOXML boolean property: present means on unless it says `0` / `false` / `off`. */
export function isOn(node: XmlNode | undefined): boolean {
  if (!node) return false;
  const value = node.attrs['w:val'] ?? node.attrs.val;
  if (value === undefined) return true;
  return !['0', 'false', 'off'].includes(value.toLowerCase());
}
