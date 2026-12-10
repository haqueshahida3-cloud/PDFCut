#!/usr/bin/env node
/**
 * Bundle budget gate.
 *
 * PDFCut ships as a single inlined HTML file (`vite-plugin-singlefile`), and the Windows/Linux
 * packages must stay comfortable on a 4 GB RAM machine. Every 2.0 phase adds features, so this
 * script fails the build when the renderer outgrows its budget instead of letting it creep silently.
 *
 * Run after `npm run build`:  npm run check:budget
 * Override for a deliberate bump:  PDFCUT_BUNDLE_KB=3600 PDFCUT_BUNDLE_GZIP_KB=1250 npm run check:budget
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bundlePath = path.join(root, 'dist', 'index.html');
const cliPath = path.join(root, 'dist-electron', 'cli.cjs');

const limits = {
  raw: Number(process.env.PDFCUT_BUNDLE_KB ?? 3400) * 1024,
  gzip: Number(process.env.PDFCUT_BUNDLE_GZIP_KB ?? 1150) * 1024,
  cli: Number(process.env.PDFCUT_CLI_KB ?? 1600) * 1024,
};

const failures = [];
const report = (label, actual, limit) => {
  const ok = actual <= limit;
  const kb = (n) => `${(n / 1024).toFixed(0)} kB`;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}: ${kb(actual)} (limit ${kb(limit)})`);
  if (!ok) failures.push(label);
};

if (!existsSync(bundlePath)) {
  console.error(`dist/index.html is missing — run "npm run build" first.`);
  process.exit(1);
}

const raw = statSync(bundlePath).size;
const gzip = gzipSync(readFileSync(bundlePath), { level: 9 }).length;
report('renderer bundle (raw)', raw, limits.raw);
report('renderer bundle (gzip)', gzip, limits.gzip);

if (existsSync(cliPath)) report('CLI bundle', statSync(cliPath).size, limits.cli);
else console.log('SKIP  CLI bundle: dist-electron/cli.cjs not built yet');

// The packaged app is a single file, so a stray source map or un-split chunk would show up as a
// second HTML entry. Keep the assertion cheap but meaningful.
const extraHtml = ['index.css', 'index.js'].filter((name) => existsSync(path.join(root, 'dist', name)));
if (extraHtml.length > 0) failures.push(`unexpected split asset(s): ${extraHtml.join(', ')}`);

if (failures.length > 0) {
  console.error(`\nBundle budget exceeded: ${failures.join(', ')}`);
  process.exit(1);
}
console.log('\nBundle is within budget.');
