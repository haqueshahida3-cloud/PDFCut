// Zip helpers shared by the Office readers. JSZip is already a runtime dependency (the writers use it),
// so opening a .docx/.xlsx/.pptx adds nothing to the bundle.
import JSZip from 'jszip';

export async function openPackage(bytes: Uint8Array, label: string): Promise<JSZip> {
  try {
    const zip = await JSZip.loadAsync(bytes);
    if (Object.keys(zip.files).length === 0) throw new Error('empty');
    return zip;
  } catch {
    throw new Error(
      `This ${label} file could not be opened. Office files are zip archives of XML parts — the file may be damaged or password-protected.`,
    );
  }
}

/** Reads a part as UTF-8 text; the lookup ignores case because a few producers vary it. */
export async function readPart(zip: JSZip, path: string): Promise<string | null> {
  const wanted = path.replace(/^\/+/, '');
  let entry = zip.file(wanted);
  if (!entry) {
    const lower = wanted.toLowerCase();
    const key = Object.keys(zip.files).find((name) => name.toLowerCase() === lower);
    if (key) entry = zip.file(key);
  }
  if (!entry || entry.dir) return null;
  return entry.async('string');
}

/** Resolves a relationship target (`worksheets/sheet1.xml`) against its owning part (`xl/workbook.xml`). */
export function resolvePartPath(owner: string, target: string): string {
  if (target.startsWith('/')) return target.slice(1);
  const base = owner.split('/');
  base.pop();
  for (const segment of target.split('/')) {
    if (segment === '..') base.pop();
    else if (segment !== '.' && segment !== '') base.push(segment);
  }
  return base.join('/');
}
