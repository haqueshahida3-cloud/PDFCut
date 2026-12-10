#!/usr/bin/env node
/**
 * Verifies an unpacked Microsoft Store package (APPX/MSIX) before it is uploaded.
 *
 * Usage:
 *   node scripts/verify-appx.mjs <path-to-expanded-package>
 *
 * On Windows CI:
 *   Copy-Item release\*.appx "$env:RUNNER_TEMP\pkg.zip"
 *   Expand-Archive "$env:RUNNER_TEMP\pkg.zip" -DestinationPath "$env:RUNNER_TEMP\appx"
 *   node scripts/verify-appx.mjs "$env:RUNNER_TEMP\appx"
 *
 * Checks, in order:
 *   1. AppxManifest.xml exists and is parseable.
 *   2. Identity Name / Publisher / PublisherDisplayName / DisplayName match the
 *      Microsoft Partner Center registration for PDFCut.
 *   3. Identity Version equals "<package.json version>.0" (the four-part form Microsoft requires).
 *   4. TargetDeviceFamily is Windows.Desktop with the declared Windows 10/11 bounds, and the only
 *      capability is runFullTrust.
 *   5. Every `assets\*.png` the manifest references exists inside the package.
 *   6. No electron-builder SampleAppx placeholder asset survived into the package.
 *   7. resources/app.asar exists and contains the built web app, the Electron shell and
 *      package.json, with no node_modules bloat.
 *
 * Exits with code 1 (and prints FAIL lines) if any check fails, so a broken package can
 * never reach the Store listing.
 */
import { closeSync, existsSync, openSync, readFileSync, readSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Lists the entries of an Electron asar archive without any dependency.
 * Layout: uint32 4, uint32 pickle size, uint32 JSON size + 3, uint32 JSON size,
 * then the JSON directory tree (offset 16).
 */
function listAsar(archivePath) {
  const fd = openSync(archivePath, 'r');
  try {
    const head = Buffer.alloc(16);
    readSync(fd, head, 0, 16, 0);
    const jsonSize = head.readUInt32LE(12);
    const json = Buffer.alloc(jsonSize);
    readSync(fd, json, 0, jsonSize, 16);
    const tree = JSON.parse(json.toString('utf8'));
    const entries = [];
    const walkTree = (node, prefix) => {
      for (const [name, value] of Object.entries(node.files ?? {})) {
        const entryPath = `${prefix}/${name}`;
        entries.push(entryPath);
        if (value.files) walkTree(value, entryPath);
      }
    };
    walkTree(tree, '');
    return entries;
  } finally {
    closeSync(fd);
  }
}

const packageDir = process.argv[2];
if (!packageDir) {
  console.error('usage: node scripts/verify-appx.mjs <path-to-expanded-package>');
  process.exit(2);
}

const failures = [];
const check = (label, condition, detail = '') => {
  if (condition) {
    console.log(`PASS  ${label}${detail ? ` — ${detail}` : ''}`);
  } else {
    failures.push(label);
    console.log(`FAIL  ${label}${detail ? ` — ${detail}` : ''}`);
  }
};

// fileURLToPath (not url.pathname) so this also works on Windows, where "C:\a\b" would
// otherwise turn into "/C:/a/b" and every subsequent path would be wrong.
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let pkg;
try {
  pkg = JSON.parse(readFileSync(path.join(projectRoot, 'package.json'), 'utf8'));
} catch (error) {
  console.error(`Cannot read package.json from ${projectRoot}: ${error.message}`);
  process.exit(2);
}

const manifestPath = path.join(packageDir, 'AppxManifest.xml');
check('AppxManifest.xml present', existsSync(manifestPath), manifestPath);
if (!existsSync(manifestPath)) {
  console.log(`\n${failures.length} check(s) failed.`);
  process.exit(1);
}
const manifest = readFileSync(manifestPath, 'utf8');

const identityBlock = manifest.match(/<Identity[\s\S]*?\/>/);
check('<Identity> element found', identityBlock != null);
const attr = (block, name) => (block?.match(new RegExp(`${name}="([^"]+)"`)) ?? [])[1] ?? '';
const element = (name) => (manifest.match(new RegExp(`<${name}>([^<]+)</${name}>`)) ?? [])[1] ?? '';

const name = attr(identityBlock?.[0], 'Name');
const version = attr(identityBlock?.[0], 'Version');
const publisher = attr(identityBlock?.[0], 'Publisher');
const architecture = attr(identityBlock?.[0], 'ProcessorArchitecture');
const publisherDisplayName = element('PublisherDisplayName');
const displayName = element('DisplayName');

const expectedVersion = `${pkg.version}.0`;
check('Identity Name is NAHER.PDFCut', name === 'NAHER.PDFCut', name);
check('Publisher is the Partner Center publisher', publisher === 'CN=8E119CC8-6BE6-4B1F-BFE0-F2432A28428D', publisher);
check('PublisherDisplayName is NAHER', publisherDisplayName === 'NAHER', publisherDisplayName);
check('DisplayName is PDFCut', displayName === 'PDFCut', displayName);
check(`Identity Version is ${expectedVersion}`, version === expectedVersion, version);
check('ProcessorArchitecture is x64', architecture === 'x64', architecture);

// --- OS floor / ceiling and capabilities. These are release decisions: changing them requires
// updating this contract, docs/RELEASE-2.0.md and the Store listing.
const deviceFamily = (manifest.match(/<TargetDeviceFamily\s[^>]*\/>/) ?? [])[0] ?? '';
const dfAttr = (name) => (deviceFamily.match(new RegExp(`${name}="([^"]+)"`)) ?? [])[1] ?? '';
check('TargetDeviceFamily is Windows.Desktop', dfAttr('Name') === 'Windows.Desktop', dfAttr('Name'));
check('TargetDeviceFamily MinVersion is 10.0.17763.0', dfAttr('MinVersion') === '10.0.17763.0', dfAttr('MinVersion'));
check('TargetDeviceFamily MaxVersionTested is 10.0.26100.0', dfAttr('MaxVersionTested') === '10.0.26100.0', dfAttr('MaxVersionTested'));
const capabilities = [...manifest.matchAll(/<(?:[A-Za-z0-9]+:)?Capability\s+Name="([^"]+)"/g)].map((m) => m[1]);
check('only runFullTrust capability', capabilities.length === 1 && capabilities[0] === 'runFullTrust', capabilities.join(', ') || 'none');

// --- tile / logo assets referenced by the manifest
const assetRefs = [...new Set([...manifest.matchAll(/assets\\([A-Za-z0-9._-]+\.png)/g)].map((m) => m[1]))];
check('manifest references tile assets', assetRefs.length > 0, `${assetRefs.length} distinct assets`);
for (const ref of assetRefs) {
  const assetPath = path.join(packageDir, 'assets', ref);
  const present = existsSync(assetPath);
  check(`asset present: ${ref}`, present, present ? `${(statSync(assetPath).size / 1024).toFixed(1)} KB` : 'MISSING');
}

// --- no placeholder artwork anywhere in the package
const allFiles = [];
const walk = (dir) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else allFiles.push(full);
  }
};
walk(packageDir);
const placeholders = allFiles.filter((f) => /SampleAppx/i.test(path.basename(f)));
check('no SampleAppx placeholder icons', placeholders.length === 0, placeholders.join(', ') || `${allFiles.length} files scanned`);
const referencedPlaceholders = /SampleAppx/i.test(manifest);
check('manifest does not mention SampleAppx', !referencedPlaceholders);

// --- app payload. makeappx maps the whole win-unpacked folder under "app\", so the
// archive lives at app\resources\app.asar and the launcher at app\PDFCut.exe.
const exePath = path.join(packageDir, 'app', 'PDFCut.exe');
check('app/PDFCut.exe present', existsSync(exePath), existsSync(exePath) ? `${(statSync(exePath).size / 1048576).toFixed(1)} MB` : 'MISSING');

const asarCandidates = [
  path.join(packageDir, 'app', 'resources', 'app.asar'),
  path.join(packageDir, 'resources', 'app.asar'),
];
const asarPath = asarCandidates.find((candidate) => existsSync(candidate));
check('app/resources/app.asar present', asarPath != null, asarPath ? `${(statSync(asarPath).size / 1048576).toFixed(1)} MB at ${path.relative(packageDir, asarPath)}` : 'MISSING');
if (asarPath != null) {
  const entries = listAsar(asarPath);
  const has = (suffix) => entries.some((e) => e === suffix || e.endsWith(suffix));
  check('app.asar contains dist/index.html', has('/dist/index.html'));
  check('app.asar contains electron/main.cjs', has('/electron/main.cjs'));
  check('app.asar contains electron/preload.cjs', has('/electron/preload.cjs'));
  check('app.asar contains dist-electron/cli.cjs', has('/dist-electron/cli.cjs'));
  check('app.asar contains package.json', has('/package.json'));
  check('app.asar contains bundled PDF assets', has('/dist/pdfjs/pdf.worker.min.mjs') && has('/dist/ocr/worker.min.js'));
  check('app.asar has no node_modules', !entries.some((e) => e.includes('/node_modules/')));
  check('app.asar has no unpacked source folders', !entries.some((e) => /^\/(src|website|android|e2e)\//.test(e)));
  console.log(`      app.asar entries: ${entries.length}`);
}

if (asarPath == null) {
  console.log(`      package layout: ${readdirSync(packageDir).join(', ')}`);
  const resources = path.join(packageDir, 'app', 'resources');
  if (existsSync(resources)) console.log(`      app/resources: ${readdirSync(resources).join(', ')}`);
}

const appxFiles = allFiles.filter((f) => /\.(appx|msix)$/i.test(f));
if (appxFiles.length > 0) console.log(`      packages in folder: ${appxFiles.map((f) => path.basename(f)).join(', ')}`);

console.log('');
if (failures.length > 0) {
  console.error(`${failures.length} check(s) failed — the package must not be submitted.`);
  process.exit(1);
}
console.log(`All checks passed for PDFCut ${pkg.version} (AppX ${version}).`);
