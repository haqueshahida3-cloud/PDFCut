#!/usr/bin/env node
/**
 * Bundle budget gate.
 *
 * The renderer is code-split: only the shell and the first screen are loaded at startup, every tool
 * is a lazy chunk, and the heavy PDF worker is a separate file loaded on the first background job.
 * This script caps both the startup files referenced by index.html and the total renderer assets, so
 * a new import cannot silently turn the app back into one huge startup bundle.
 *
 * Run after `npm run build`:  npm run check:budget
 * Override for a deliberate bump:  PDFCUT_STARTUP_KB=1100 PDFCUT_BUNDLE_KB=3600 npm run check:budget
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const htmlPath = path.join(dist, 'index.html');
const assetsDir = path.join(dist, 'assets');
const cliPath = path.join(root, 'dist-electron', 'cli.cjs');

const limits = {
  startupRaw: Number(process.env.PDFCUT_STARTUP_KB ?? 900) * 1024,
  startupGzip: Number(process.env.PDFCUT_STARTUP_GZIP_KB ?? 320) * 1024,
  // Font embedding adds Fontkit to the on-demand object editor worker.
  totalRaw: Number(process.env.PDFCUT_BUNDLE_KB ?? 4400) * 1024,
  totalGzip: Number(process.env.PDFCUT_BUNDLE_GZIP_KB ?? 1600) * 1024,
  cli: Number(process.env.PDFCUT_CLI_KB ?? 1600) * 1024,
};

const failures = [];
const report = (label, actual, limit) => {
  const ok = actual <= limit;
  const kb = (n) => `${(n / 1024).toFixed(0)} kB`;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}: ${kb(actual)} (limit ${kb(limit)})`);
  if (!ok) failures.push(label);
};

if (!existsSync(htmlPath)) {
  console.error('dist/index.html is missing — run "npm run build" first.');
  process.exit(1);
}
if (!existsSync(assetsDir)) {
  console.error('dist/assets is missing — the build is not code-split.');
  process.exit(1);
}

const html = readFileSync(htmlPath);
const htmlText = html.toString('utf8');
const startupFiles = new Set();
for (const match of htmlText.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)) {
  startupFiles.add(path.join(dist, match[1].replace(/^\//, '')));
}

let startupRaw = html.length;
let startupGzip = gzipSync(html, { level: 9 }).length;
for (const file of startupFiles) {
  if (!existsSync(file)) {
    failures.push(`startup asset missing: ${path.relative(dist, file)}`);
    continue;
  }
  startupRaw += statSync(file).size;
  startupGzip += gzipSync(readFileSync(file), { level: 9 }).length;
}

const assets = readdirSync(assetsDir)
  .filter((name) => /\.(?:js|css)$/.test(name))
  .map((name) => path.join(assetsDir, name));
let totalRaw = html.length;
let totalGzip = gzipSync(html, { level: 9 }).length;
for (const file of assets) {
  totalRaw += statSync(file).size;
  totalGzip += gzipSync(readFileSync(file), { level: 9 }).length;
}

console.log(`Startup files: index.html${startupFiles.size ? ` + ${startupFiles.size} entry asset(s)` : ''}`);
report('startup bundle (raw)', startupRaw, limits.startupRaw);
report('startup bundle (gzip)', startupGzip, limits.startupGzip);
report('all renderer assets (raw)', totalRaw, limits.totalRaw);
report('all renderer assets (gzip)', totalGzip, limits.totalGzip);

if (existsSync(cliPath)) report('CLI bundle', statSync(cliPath).size, limits.cli);
else console.log('SKIP  CLI bundle: dist-electron/cli.cjs not built yet');

if (failures.length > 0) {
  console.error(`\nBundle budget exceeded: ${failures.join(', ')}`);
  process.exit(1);
}
console.log('\nBundle is within budget.');
