// Small helpers for the Office/EPUB writers: XML escaping, deterministic dates and shared strings.
// Everything here is pure so the writers can be unit-tested in Node without a DOM.

/** Characters that are not allowed in XML 1.0 documents (control codes, lone surrogates). */
function isXmlChar(code: number): boolean {
  return (
    code === 0x9 ||
    code === 0xa ||
    code === 0xd ||
    (code >= 0x20 && code <= 0xd7ff) ||
    (code >= 0xe000 && code <= 0xfffd) ||
    (code >= 0x10000 && code <= 0x10ffff)
  );
}

/** Removes characters XML cannot represent, so a PDF with odd glyphs never produces a broken file. */
export function sanitizeText(value: string): string {
  let out = '';
  for (const char of value) {
    if (isXmlChar(char.codePointAt(0) ?? 0)) out += char;
  }
  return out;
}

export function escapeXml(value: string): string {
  return sanitizeText(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export const XML_HEADER = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

/** W3CDTF timestamp used by the OOXML core properties (`2026-12-07T10:00:00Z`). */
export function w3cdtf(date: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}Z`
  );
}

/** `<w:t>`/`<a:t>`/`<t>` require xml:space="preserve" to keep leading and trailing spaces. */
export function xmlText(value: string, tag: string): string {
  const text = escapeXml(value);
  return `<${tag} xml:space="preserve">${text}</${tag}>`;
}

/** A1-style column reference (0 → A, 25 → Z, 26 → AA). Used by the XLSX writer. */
export function columnName(index: number): string {
  let n = index + 1;
  let name = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    name = String.fromCharCode(65 + rem) + name;
    n = Math.floor((n - 1) / 26);
  }
  return name;
}

/** True when the value is a plain number, so XLSX can store it as a numeric cell. */
export function isNumeric(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 24) return false;
  return /^-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(trimmed);
}

/** Numbers may use thousands separators in a PDF table; XLSX needs the bare value. */
export function numericValue(value: string): string {
  return value.trim().replace(/,/g, '');
}

/** Stable identifier for the EPUB package (no randomness, so exports are reproducible). */
export function stableId(seed: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < seed.length; i++) {
    const code = seed.charCodeAt(i);
    h1 = (h1 ^ code) * 0x01000193;
    h2 = (h2 + code * (i + 1)) * 0x85ebca6b;
  }
  const part = (n: number): string => (n >>> 0).toString(16).padStart(8, '0');
  return `${part(h1)}-${part(h2)}-${part(h1 ^ h2)}-${part(h1 + h2)}`;
}
