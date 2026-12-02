// Copies the runtime assets that are not bundled by Vite from node_modules into public/.
// They are served from public/ (and end up in dist/) by the web, Electron and Android builds:
//
//   wasm/qpdf.wasm                              qpdf (encrypt, decrypt, linearize, repair)
//   ocr/lang/eng.traineddata.gz                 Tesseract English model (offline OCR)
//   ocr/lang/index.json                         list of the installed OCR models
//   ocr/tesseract-core-*-lstm.wasm.js           Tesseract WASM cores for every SIMD level
//   pdfjs/cmaps, pdfjs/standard_fonts, pdfjs/wasm   pdf.js CJK maps, fonts and JPX/JBIG2 decoders
//
// The copy is skipped when the destination already has the same size, so it is cheap to run before
// every build. It runs automatically through the predev / prebuild / pretest npm hooks.
//
// English OCR is always installed. Set PDFCUT_OCR_LANGS (or pass --ocr-langs=) to a comma-separated
// list of Tesseract language codes, or "all", to install more; the Android build does this so that OCR
// works for every language with no network at all. Models that are not installed are downloaded by
// the app on first use, so this only changes what works offline. Languages are never removed: delete
// public/ocr/lang to go back to English only.
import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const modules = join(root, 'node_modules');
const publicDir = join(root, 'public');
const langDir = join(publicDir, 'ocr/lang');

// Keep in sync with LANGUAGES in src/tools/Ocr.tsx.
const ALL_OCR_LANGS = [
  'eng', 'spa', 'fra', 'deu', 'ita', 'por', 'nld', 'rus', 'ara', 'fas', 'urd', 'hin', 'ben',
  'tam', 'chi_sim', 'chi_tra', 'jpn', 'kor', 'tha', 'vie', 'ind', 'tur', 'pol',
];

let copied = 0;
let skipped = 0;

function sameSize(src, dest) {
  try {
    return statSync(dest).size === statSync(src).size;
  } catch {
    return false;
  }
}

function copyFile(from, to) {
  const src = join(modules, from);
  const dest = join(publicDir, to);
  if (!existsSync(src)) throw new Error(`Missing ${from}. Run "npm install" first.`);
  if (sameSize(src, dest)) {
    skipped++;
    return;
  }
  mkdirSync(dirname(dest), { recursive: true });
  cpSync(src, dest);
  copied++;
}

function copyDir(from, to) {
  const src = join(modules, from);
  const dest = join(publicDir, to);
  if (!existsSync(src)) throw new Error(`Missing ${from}. Run "npm install" first.`);
  let current = true;
  try {
    const files = readdirSync(src);
    current =
      files.length > 0 &&
      files.every((f) => {
        const a = join(src, f);
        const b = join(dest, f);
        return statSync(a).isFile() ? sameSize(a, b) : existsSync(b);
      });
  } catch {
    current = false;
  }
  if (current) {
    skipped++;
    return;
  }
  mkdirSync(dest, { recursive: true });
  cpSync(src, dest, { recursive: true });
  copied++;
}

/** Pulls one file out of a gzipped tar (the npm package format) without any extra dependency. */
function extractFromTarGz(tarGz, wanted) {
  const tar = gunzipSync(tarGz);
  for (let offset = 0; offset + 512 <= tar.length; ) {
    const header = tar.subarray(offset, offset + 512);
    if (header.every((b) => b === 0)) break;
    const text = (start, end) => tar.subarray(offset + start, offset + end).toString('utf8').replace(/\0.*$/s, '');
    const name = text(0, 100);
    const prefix = text(345, 500);
    const size = parseInt(text(124, 136).trim(), 8) || 0;
    const type = String.fromCharCode(header[156]);
    const start = offset + 512;
    if ((type === '0' || type === '\0') && `${prefix ? `${prefix}/` : ''}${name}` === wanted) {
      return tar.subarray(start, start + size);
    }
    offset = start + Math.ceil(size / 512) * 512;
  }
  return null;
}

/** Downloads one Tesseract model (the quantized "best" variant) from its npm package. */
async function installLanguage(code) {
  const dest = join(langDir, `${code}.traineddata.gz`);
  if (existsSync(dest) && statSync(dest).size > 100_000) {
    skipped++;
    return;
  }
  const meta = await (await fetch(`https://registry.npmjs.org/@tesseract.js-data/${code}`)).json();
  const version = meta['dist-tags']?.latest;
  const tarball = version ? meta.versions?.[version]?.dist?.tarball : undefined;
  if (!tarball) throw new Error(`No npm package found for OCR language "${code}"`);
  const res = await fetch(tarball);
  if (!res.ok) throw new Error(`Download failed for OCR language "${code}" (HTTP ${res.status})`);
  const data = extractFromTarGz(Buffer.from(await res.arrayBuffer()), `package/4.0.0_best_int/${code}.traineddata.gz`);
  if (!data || data[0] !== 0x1f || data[1] !== 0x8b) throw new Error(`The package for OCR language "${code}" has no traineddata file`);
  mkdirSync(langDir, { recursive: true });
  writeFileSync(dest, data);
  copied++;
}

// qpdf: AES-256 encryption, decryption, linearization and repair.
copyFile('@neslinesli93/qpdf-wasm/dist/qpdf.wasm', 'wasm/qpdf.wasm');

// Tesseract: the quantized "best" English model is 2.9 MB (the float model is 10.9 MB) and is
// accurate enough for scanned documents.
copyFile('@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'ocr/lang/eng.traineddata.gz');

// tesseract.js picks one core at run time based on the browser's SIMD support, so all three
// LSTM-only cores must be present (the app always requests oem = 1).
for (const core of ['lstm', 'simd-lstm', 'relaxedsimd-lstm']) {
  copyFile(`tesseract.js-core/tesseract-core-${core}.wasm.js`, `ocr/tesseract-core-${core}.wasm.js`);
}

// pdf.js: CJK character maps, the standard 14 fonts and the JPX/JBIG2 decoders, so documents
// render the same offline as they do online.
copyDir('pdfjs-dist/cmaps', 'pdfjs/cmaps');
copyDir('pdfjs-dist/standard_fonts', 'pdfjs/standard_fonts');
copyDir('pdfjs-dist/wasm', 'pdfjs/wasm');

// Extra OCR languages (see the note at the top).
const flag = process.argv.find((a) => a.startsWith('--ocr-langs='));
const requested = (flag ? flag.slice('--ocr-langs='.length) : (process.env.PDFCUT_OCR_LANGS ?? ''))
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const wanted = requested.includes('all') ? ALL_OCR_LANGS : [...new Set(['eng', ...requested])];
for (const code of wanted) {
  if (!/^[a-z_]+$/.test(code)) throw new Error(`Invalid OCR language code "${code}"`);
}
for (const code of wanted) {
  if (code === 'eng') continue;
  await installLanguage(code);
}

// The app reads this to tell installed models from the ones it has to download first.
const installed = readdirSync(langDir)
  .filter((f) => f.endsWith('.traineddata.gz'))
  .map((f) => f.replace('.traineddata.gz', ''))
  .sort();
writeFileSync(join(langDir, 'index.json'), `${JSON.stringify({ languages: installed }, null, 2)}\n`);

console.log(
  `Runtime assets ready in public/ (${copied} copied, ${skipped} already up to date; OCR languages: ${installed.join(', ')}).`,
);
