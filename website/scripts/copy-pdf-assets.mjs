// Copies the browser PDF runtime into public/, following the same rule as the
// app: large third-party binaries are generated, not committed.
//
// Run: npm run pdf-assets   (after npm install, before npm run build)
//
//   public/qpdf/qpdf.js      qpdf's Emscripten wrapper, loaded as a classic script
//   public/wasm/qpdf.wasm    the qpdf engine itself (AES encryption)
//   public/pdfjs/*           the pdf.js worker, character maps, fonts and wasm
//
// Everything here is served from this origin. No CDN is contacted at run time.
import { cpSync, mkdirSync, copyFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const publicDir = join(root, "public");

const qpdfDir = dirname(require.resolve("@neslinesli93/qpdf-wasm/dist/qpdf.wasm"));
const pdfjsDir = dirname(require.resolve("pdfjs-dist/package.json"));

mkdirSync(join(publicDir, "qpdf"), { recursive: true });
mkdirSync(join(publicDir, "wasm"), { recursive: true });

copyFileSync(join(qpdfDir, "qpdf.js"), join(publicDir, "qpdf", "qpdf.js"));
copyFileSync(join(qpdfDir, "qpdf.wasm"), join(publicDir, "wasm", "qpdf.wasm"));

const pdfjs = join(publicDir, "pdfjs");
mkdirSync(pdfjs, { recursive: true });
copyFileSync(join(pdfjsDir, "build", "pdf.worker.min.mjs"), join(pdfjs, "pdf.worker.min.mjs"));
for (const folder of ["cmaps", "standard_fonts", "wasm"]) {
  cpSync(join(pdfjsDir, folder), join(pdfjs, folder), { recursive: true });
}

console.log("PDF runtime copied into website/public/");
