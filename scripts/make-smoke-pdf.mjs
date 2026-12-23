// Generates the small PDF used by the packaged-app smoke test. It deliberately uses the same
// pdf-lib dependency the app ships, so no sample binary needs to be committed to the repository.
import { writeFileSync } from 'node:fs';
import { PDFDocument, StandardFonts } from 'pdf-lib';

const out = process.argv[2] ?? 'release/selftest.pdf';
const doc = await PDFDocument.create();
const page = doc.addPage([420, 595]);
const font = await doc.embedFont(StandardFonts.Helvetica);
page.drawText('PDFCut smoke test', { x: 40, y: 520, size: 24, font });
page.drawText('The viewer must render this page.', { x: 40, y: 480, size: 14, font });
writeFileSync(out, await doc.save());
console.log(`Wrote ${out}`);
