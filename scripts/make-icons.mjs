// Generates all desktop, Windows NSIS, Windows Microsoft Store (AppX/MSIX), Linux, and tray icons
// from the official PDFCut brand mark (public/icon.svg).
//
// Outputs:
//   build/icons/<size>x<size>.png  -> Linux desktop/AppImage/deb icons (16..512 px)
//   build/icon.ico                 -> Windows executable & NSIS installer icon (16..256 px)
//   build/appx/*.png               -> Microsoft Store AppX/MSIX tiles, StoreLogo, taskbar & splash assets
//   electron/assets/icon.png       -> Cross-platform window icon (512x512)
//   electron/assets/icon.ico       -> Windows native BrowserWindow icon (16..256 px)
//   electron/assets/tray.png       -> Cross-platform system tray icon (64x64)
//   electron/assets/tray.ico       -> Windows native system tray icon (16..64 px)
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const WACK_MAX_BYTES = 204_800; // Windows App Certification Kit 200 KB limit per manifest image

const badgeSvg = readFileSync('public/icon.svg');

/**
 * Full-bleed square tile SVG (edge-to-edge brand gradient + centered PDFCut document & cut mark).
 * `glyphScale` controls safe-zone padding so Windows Start tile labels never collide with artwork.
 */
function makeSquareTileSvg({ glyphScale = 0.78, offsetY = 0 } = {}) {
  const tx = 256 * (1 - glyphScale);
  const ty = 256 * (1 - glyphScale) + offsetY;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#6366f1"/>
      <stop offset="1" stop-color="#7c3aed"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.22" cy="0.18" r="0.75">
      <stop offset="0" stop-color="#a5b4fc" stop-opacity="0.28"/>
      <stop offset="1" stop-color="#a5b4fc" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="page" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset="1" stop-color="#e9e7ff"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" fill="url(#bg)"/>
  <rect width="512" height="512" fill="url(#glow)"/>
  <g transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${glyphScale})">
    <path d="M150 96h150l84 84v236a16 16 0 0 1-16 16H150a16 16 0 0 1-16-16V112a16 16 0 0 1 16-16z" fill="url(#page)"/>
    <path d="M300 96v64a20 20 0 0 0 20 20h64" fill="none" stroke="#c4b5fd" stroke-width="10" stroke-linejoin="round"/>
    <line x1="120" y1="290" x2="392" y2="290" stroke="#6366f1" stroke-width="14" stroke-linecap="round" stroke-dasharray="26 22"/>
    <circle cx="142" cy="290" r="26" fill="none" stroke="#6366f1" stroke-width="12"/>
    <circle cx="370" cy="290" r="26" fill="none" stroke="#6366f1" stroke-width="12"/>
    <rect x="170" y="150" width="120" height="16" rx="8" fill="#c7d2fe"/>
    <rect x="170" y="184" width="150" height="16" rx="8" fill="#c7d2fe"/>
    <rect x="170" y="218" width="96" height="16" rx="8" fill="#c7d2fe"/>
  </g>
</svg>`);
}

/**
 * Full-bleed 310x150 Wide Start tile SVG (viewBox 620x300) with layered PDF sheets and central PDFCut mark.
 */
const wideTileSvg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 620 300" width="620" height="300">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#6366f1"/>
      <stop offset="1" stop-color="#7c3aed"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.25" cy="0.2" r="0.8">
      <stop offset="0" stop-color="#a5b4fc" stop-opacity="0.26"/>
      <stop offset="1" stop-color="#a5b4fc" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="page" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset="1" stop-color="#e9e7ff"/>
    </linearGradient>
  </defs>
  <rect width="620" height="300" fill="url(#bg)"/>
  <rect width="620" height="300" fill="url(#glow)"/>
  <rect x="184" y="64" width="92" height="122" rx="10" transform="rotate(-9 230 125)" fill="#ffffff" fill-opacity="0.14"/>
  <rect x="344" y="64" width="92" height="122" rx="10" transform="rotate(9 390 125)" fill="#ffffff" fill-opacity="0.14"/>
  <g transform="translate(192.32 18.88) scale(0.46)">
    <path d="M150 96h150l84 84v236a16 16 0 0 1-16 16H150a16 16 0 0 1-16-16V112a16 16 0 0 1 16-16z" fill="url(#page)"/>
    <path d="M300 96v64a20 20 0 0 0 20 20h64" fill="none" stroke="#c4b5fd" stroke-width="10" stroke-linejoin="round"/>
    <line x1="120" y1="290" x2="392" y2="290" stroke="#6366f1" stroke-width="14" stroke-linecap="round" stroke-dasharray="26 22"/>
    <circle cx="142" cy="290" r="26" fill="none" stroke="#6366f1" stroke-width="12"/>
    <circle cx="370" cy="290" r="26" fill="none" stroke="#6366f1" stroke-width="12"/>
    <rect x="170" y="150" width="120" height="16" rx="8" fill="#c7d2fe"/>
    <rect x="170" y="184" width="150" height="16" rx="8" fill="#c7d2fe"/>
    <rect x="170" y="218" width="96" height="16" rx="8" fill="#c7d2fe"/>
  </g>
</svg>`);

/**
 * Branded 620x300 SplashScreen SVG on solid #6366f1 (matching AppxManifest BackgroundColor="#6366f1"
 * seamlessly and keeping even scale-400 well under WACK's 200 KB image size ceiling).
 */
const splashSvg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 620 300" width="620" height="300">
  <defs>
    <linearGradient id="badge" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#4f46e5"/>
      <stop offset="1" stop-color="#7c3aed"/>
    </linearGradient>
    <linearGradient id="page" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset="1" stop-color="#e9e7ff"/>
    </linearGradient>
  </defs>
  <rect width="620" height="300" fill="#6366f1"/>
  <g transform="translate(228.08 68.08) scale(0.32)">
    <rect width="512" height="512" rx="112" fill="url(#badge)" stroke="#a5b4fc" stroke-opacity="0.35" stroke-width="8"/>
    <path d="M150 96h150l84 84v236a16 16 0 0 1-16 16H150a16 16 0 0 1-16-16V112a16 16 0 0 1 16-16z" fill="url(#page)"/>
    <path d="M300 96v64a20 20 0 0 0 20 20h64" fill="none" stroke="#c4b5fd" stroke-width="10" stroke-linejoin="round"/>
    <line x1="120" y1="290" x2="392" y2="290" stroke="#6366f1" stroke-width="14" stroke-linecap="round" stroke-dasharray="26 22"/>
    <circle cx="142" cy="290" r="26" fill="none" stroke="#6366f1" stroke-width="12"/>
    <circle cx="370" cy="290" r="26" fill="none" stroke="#6366f1" stroke-width="12"/>
    <rect x="170" y="150" width="120" height="16" rx="8" fill="#c7d2fe"/>
    <rect x="170" y="184" width="150" height="16" rx="8" fill="#c7d2fe"/>
    <rect x="170" y="218" width="96" height="16" rx="8" fill="#c7d2fe"/>
  </g>
</svg>`);

function buildIco(buffers, sizes) {
  const header = Buffer.alloc(6 + buffers.length * 16);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(buffers.length, 4);

  let offset = header.length;
  buffers.forEach((buffer, index) => {
    const size = sizes[index];
    const entry = 6 + index * 16;
    header[entry] = size >= 256 ? 0 : size;
    header[entry + 1] = size >= 256 ? 0 : size;
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(buffer.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += buffer.length;
  });

  return Buffer.concat([header, ...buffers]);
}

async function renderPng(svgBuffer, width, height, outPath) {
  const density = Math.min(1200, Math.max(384, Math.ceil((Math.max(width, height) / 300) * 144)));
  await sharp(svgBuffer, { density })
    .resize(width, height, { fit: 'fill' })
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toFile(outPath);

  const bytes = statSync(outPath).size;
  if (bytes > WACK_MAX_BYTES) {
    // Re-encode with 256-color palette quantization if needed so WACK's 200 KB cap is never exceeded.
    const quantized = await sharp(svgBuffer, { density })
      .resize(width, height, { fit: 'fill' })
      .png({ compressionLevel: 9, palette: true, quality: 95 })
      .toBuffer();
    writeFileSync(outPath, quantized);
  }
}

mkdirSync('build/icons', { recursive: true });
mkdirSync('electron/assets', { recursive: true });
rmSync('build/appx', { recursive: true, force: true });
mkdirSync('build/appx', { recursive: true });

// 1. Linux desktop / hicolor PNG icons & Electron runtime icons
const LINUX_SIZES = [16, 24, 32, 48, 64, 128, 256, 512];
for (const size of LINUX_SIZES) {
  await sharp(badgeSvg, { density: 384 }).resize(size, size).png({ compressionLevel: 9 }).toFile(`build/icons/${size}x${size}.png`);
}
await sharp(badgeSvg, { density: 384 }).resize(512, 512).png({ compressionLevel: 9 }).toFile('electron/assets/icon.png');
await sharp(badgeSvg, { density: 384 }).resize(64, 64).png({ compressionLevel: 9 }).toFile('electron/assets/tray.png');

console.log(`Linux & Electron PNG icons written: ${LINUX_SIZES.join(', ')} px`);

// 2. Multi-resolution Windows ICO files (EXE, NSIS, BrowserWindow, System Tray)
const icoSizes = [16, 24, 32, 48, 64, 128, 256];
const icoBuffers = await Promise.all(
  icoSizes.map((size) => sharp(badgeSvg, { density: 384 }).resize(size, size).png({ compressionLevel: 9 }).toBuffer()),
);
const mainIco = buildIco(icoBuffers, icoSizes);
writeFileSync('build/icon.ico', mainIco);
writeFileSync('electron/assets/icon.ico', mainIco);

const traySizes = [16, 20, 24, 32, 48, 64];
const trayBuffers = await Promise.all(
  traySizes.map((size) => sharp(badgeSvg, { density: 384 }).resize(size, size).png({ compressionLevel: 9 }).toBuffer()),
);
writeFileSync('electron/assets/tray.ico', buildIco(trayBuffers, traySizes));
console.log('Windows ICO files generated (build/icon.ico, electron/assets/icon.ico, electron/assets/tray.ico).');

// 3. Microsoft Store AppX / MSIX tile, logo, taskbar & splash assets (build/appx/)
const compactTileSvg = makeSquareTileSvg({ glyphScale: 0.82, offsetY: 0 });
const namedTileSvg = makeSquareTileSvg({ glyphScale: 0.68, offsetY: -14 });

const SCALES = [
  { suffix: '', factor: 1 },
  { suffix: '.scale-125', factor: 1.25 },
  { suffix: '.scale-150', factor: 1.5 },
  { suffix: '.scale-200', factor: 2 },
  { suffix: '.scale-400', factor: 4 },
];

const APPX_SERIES = [
  { name: 'StoreLogo', baseW: 50, baseH: 50, svg: badgeSvg },
  { name: 'Square44x44Logo', baseW: 44, baseH: 44, svg: compactTileSvg },
  { name: 'SmallTile', baseW: 71, baseH: 71, svg: compactTileSvg },
  { name: 'Square150x150Logo', baseW: 150, baseH: 150, svg: namedTileSvg },
  { name: 'Wide310x150Logo', baseW: 310, baseH: 150, svg: wideTileSvg },
  { name: 'LargeTile', baseW: 310, baseH: 310, svg: namedTileSvg },
  { name: 'SplashScreen', baseW: 620, baseH: 300, svg: splashSvg },
];

for (const asset of APPX_SERIES) {
  for (const { suffix, factor } of SCALES) {
    const w = Math.ceil(asset.baseW * factor);
    const h = Math.ceil(asset.baseH * factor);
    await renderPng(asset.svg, w, h, join('build/appx', `${asset.name}${suffix}.png`));
  }
}

// Target-size & unplated Square44x44Logo variants for Windows 10/11 Taskbar, Start Menu, Search & Alt+Tab
const TARGET_SIZES = [16, 24, 32, 48, 256];
const ALT_FORMS = ['', '_altform-unplated', '_altform-lightunplated'];
for (const size of TARGET_SIZES) {
  for (const alt of ALT_FORMS) {
    await renderPng(badgeSvg, size, size, join('build/appx', `Square44x44Logo.targetsize-${size}${alt}.png`));
  }
}

const appxFiles = readdirSync('build/appx').sort();
console.log(`Windows AppX assets written (${appxFiles.length} files in build/appx/).`);
