// Generates favicons and social images from the official PDFCut app icon.
// Run: npm run assets   (writes into public/)
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "public");

const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#6366f1"/>
      <stop offset="1" stop-color="#7c3aed"/>
    </linearGradient>
    <linearGradient id="page" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset="1" stop-color="#e9e7ff"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="112" fill="url(#bg)"/>
  <path d="M150 96h150l84 84v236a16 16 0 0 1-16 16H150a16 16 0 0 1-16-16V112a16 16 0 0 1 16-16z" fill="url(#page)"/>
  <path d="M300 96v64a20 20 0 0 0 20 20h64" fill="none" stroke="#c4b5fd" stroke-width="10" stroke-linejoin="round"/>
  <line x1="120" y1="290" x2="392" y2="290" stroke="#6366f1" stroke-width="14" stroke-linecap="round" stroke-dasharray="26 22"/>
  <circle cx="142" cy="290" r="26" fill="none" stroke="#6366f1" stroke-width="12"/>
  <circle cx="370" cy="290" r="26" fill="none" stroke="#6366f1" stroke-width="12"/>
  <rect x="170" y="150" width="120" height="16" rx="8" fill="#c7d2fe"/>
  <rect x="170" y="184" width="150" height="16" rx="8" fill="#c7d2fe"/>
  <rect x="170" y="218" width="96" height="16" rx="8" fill="#c7d2fe"/>
</svg>`;

async function main() {
  mkdirSync(out, { recursive: true });
  const icon = Buffer.from(iconSvg);

  // Favicons
  await sharp(icon).resize(32, 32).png().toFile(join(out, "favicon-32.png"));
  await sharp(icon).resize(180, 180).png().toFile(join(out, "apple-touch-icon.png"));
  await sharp(icon).resize(192, 192).png().toFile(join(out, "icon-192.png"));
  await sharp(icon).resize(512, 512).png().toFile(join(out, "icon-512.png"));
  writeFileSync(join(out, "icon.svg"), iconSvg);
  await sharp(icon).resize(48, 48).png().toFile(join(out, "favicon.ico"));

  // Open Graph / social card (1200 × 630)
  const title = "Private PDF tools that never upload your files";
  const card = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#0b1020"/>
        <stop offset="0.55" stop-color="#141a3a"/>
        <stop offset="1" stop-color="#1e1650"/>
      </linearGradient>
      <radialGradient id="glow" cx="0.82" cy="0.18" r="0.7">
        <stop offset="0" stop-color="#6a63f7" stop-opacity="0.55"/>
        <stop offset="1" stop-color="#6a63f7" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="glow2" cx="0.1" cy="0.95" r="0.6">
        <stop offset="0" stop-color="#8b5cf6" stop-opacity="0.35"/>
        <stop offset="1" stop-color="#8b5cf6" stop-opacity="0"/>
      </radialGradient>
      <pattern id="grid" width="56" height="56" patternUnits="userSpaceOnUse">
        <path d="M56 0H0V56" fill="none" stroke="#ffffff" stroke-opacity="0.05"/>
      </pattern>
    </defs>
    <rect width="1200" height="630" fill="url(#bg)"/>
    <rect width="1200" height="630" fill="url(#grid)"/>
    <rect width="1200" height="630" fill="url(#glow)"/>
    <rect width="1200" height="630" fill="url(#glow2)"/>
    <g transform="translate(96 96)">
      <rect width="96" height="96" rx="22" fill="#6a63f7"/>
      <path d="M28 18h28l16 16v44H28z" fill="#ffffff" fill-opacity="0.95"/>
      <path d="M56 18v16h16" fill="none" stroke="#c4b5fd" stroke-width="2.6"/>
      <path d="M20 54h56" stroke="#fff" stroke-width="3.4" stroke-dasharray="5 4"/>
      <circle cx="23" cy="54" r="5" fill="none" stroke="#fff" stroke-width="3.2"/>
      <circle cx="73" cy="54" r="5" fill="none" stroke="#fff" stroke-width="3.2"/>
      <text x="124" y="44" font-family="Inter, Arial, sans-serif" font-size="40" font-weight="800" fill="#ffffff">PDFCut</text>
      <text x="124" y="78" font-family="Inter, Arial, sans-serif" font-size="20" font-weight="600" letter-spacing="4" fill="#9aa3c4">OFFLINE PDF TOOLKIT</text>
    </g>
    <text x="96" y="330" font-family="Plus Jakarta Sans, Inter, Arial, sans-serif" font-size="60" font-weight="800" fill="#ffffff">Private PDF tools that</text>
    <text x="96" y="404" font-family="Plus Jakarta Sans, Inter, Arial, sans-serif" font-size="60" font-weight="800" fill="#a5a8ff">never upload your files.</text>
    <text x="96" y="466" font-family="Inter, Arial, sans-serif" font-size="23" fill="#c9cfe2">Split · Merge · Compress · OCR · Redact · Sign · Secure — on every platform.</text>
    <g font-family="Inter, Arial, sans-serif" font-size="17" font-weight="600" fill="#e6e9f2">
      <rect x="96" y="512" width="178" height="48" rx="24" fill="#ffffff" fill-opacity="0.08" stroke="#ffffff" stroke-opacity="0.16"/>
      <text x="122" y="542">Free · No ads</text>
      <rect x="300" y="512" width="286" height="48" rx="24" fill="#ffffff" fill-opacity="0.08" stroke="#ffffff" stroke-opacity="0.16"/>
      <text x="326" y="542">No uploads · No account</text>
      <rect x="612" y="512" width="196" height="48" rx="24" fill="#ffffff" fill-opacity="0.08" stroke="#ffffff" stroke-opacity="0.16"/>
      <text x="638" y="542">Works offline</text>
    </g>
  </svg>`;
  await sharp(Buffer.from(card)).png().toFile(join(out, "og.png"));

  // Manifest icon reference is written by the app/manifest.ts file.
  console.log("Website assets written to public/");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
