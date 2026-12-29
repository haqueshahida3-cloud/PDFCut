import { beforeAll, expect, it } from 'vitest';
import { init, type WrappedPdfiumModule } from '@embedpdf/pdfium';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { PDFDocument } from 'pdf-lib';
import { nativePage } from './native';
import { layoutPage } from './layout';

let engine: WrappedPdfiumModule;
const box = { x: 12, y: 20, w: 130, h: 50 };
beforeAll(async () => {
  const wasm = await readFile(createRequire(import.meta.url).resolve('@embedpdf/pdfium/pdfium.wasm'));
  engine = await init({ wasmBinary: Uint8Array.from(wasm).buffer });
  engine.PDFiumExt_Init();
});
async function blank() {
  const doc = await PDFDocument.create();
  doc.addPage([300, 400]);
  doc.addPage();
  return doc.save();
}
it('reopens styled searchable text, edits the original object, finds text and deletes it', async () => {
  let bytes = (
    await layoutPage(await blank(), 0, {
      action: 'text',
      value: 'Sample',
      family: 'Times',
      size: 15,
      bold: true,
      italic: true,
      underline: true,
      align: 'right',
      color: '#335599',
      box,
    })
  ).bytes;
  const items = () => nativePage(engine, bytes, 0).items;
  const text = items().find((i) => i.kind === 'text')!;
  expect(text.text).toBe('Sample');
  expect(text.x).toBeGreaterThan(box.x);
  expect(items().some((i) => i.kind === 'path')).toBe(true);
  bytes = nativePage(engine, bytes, 0, { action: 'replaceText', index: text.index, value: 'Changed' }).bytes;
  expect(items().find((i) => i.kind === 'text')?.text).toBe('Changed');
  bytes = nativePage(engine, bytes, 0, { action: 'find', search: 'ang', value: 'eck' }).bytes;
  expect(items().find((i) => i.kind === 'text')?.text).toBe('Checked');
  bytes = nativePage(engine, bytes, 0, { action: 'remove', index: text.index }).bytes;
  expect(items().some((i) => i.kind === 'text')).toBe(false);
});
it('moves, resizes and colors a native vector, updates a background and preserves external links', async () => {
  let bytes = (
    await layoutPage(await blank(), 0, { action: 'shape', points: '0,0 1,0 1,1', color: '#3399cc', box })
  ).bytes;
  const vector = nativePage(engine, bytes, 0).items[0];
  bytes = nativePage(engine, bytes, 0, {
    action: 'transform',
    index: vector.index,
    box: { x: 60, y: 70, w: 100, h: 120 },
  }).bytes;
  expect(nativePage(engine, bytes, 0).items[0]).toMatchObject({
    x: expect.closeTo(60),
    y: expect.closeTo(70),
    w: expect.closeTo(100),
    h: expect.closeTo(120),
  });
  bytes = nativePage(engine, bytes, 0, { action: 'color', index: 0, color: '#ff7755' }).bytes;
  for (const color of ['#ffffff', '#ccee33'])
    bytes = (await layoutPage(bytes, 0, { action: 'background', color })).bytes;
  expect(nativePage(engine, bytes, 0).items.filter((i) => i.kind === 'path')).toHaveLength(2);
  bytes = (await layoutPage(bytes, 0, { action: 'link', url: 'https://example.org', box })).bytes;
  const link = (await layoutPage(bytes, 0)).links[0];
  bytes = (await layoutPage(bytes, 0, { action: 'link', index: link.index, url: 'https://example.com', box }))
    .bytes;
  expect((await layoutPage(bytes, 0)).links[0].text).toBe('https://example.com/');
  bytes = (await layoutPage(bytes, 0, { action: 'unlink', index: link.index })).bytes;
  expect((await layoutPage(bytes, 0)).links).toHaveLength(0);
});
it('inserts, replaces, crops and deletes a native image and keeps the second page', async () => {
  const png = new Uint8Array(await readFile('electron/assets/icon.png'));
  let bytes = (await layoutPage(await blank(), 0, { action: 'image', png, box })).bytes;
  bytes = nativePage(engine, bytes, 0, { action: 'replaceImage', index: 0, png }).bytes;
  bytes = nativePage(engine, bytes, 0, { action: 'crop', index: 0, margin: 10 }).bytes;
  expect(nativePage(engine, bytes, 0).items[0]).toMatchObject({ kind: 'image', ...box });
  bytes = nativePage(engine, bytes, 0, { action: 'remove', index: 0 }).bytes;
  expect(nativePage(engine, bytes, 0)).toMatchObject({ items: [], count: 2 });
});

it('reorders native layers and moves and deletes multiple objects in one transaction', async () => {
  const doc = await PDFDocument.create();
  const page = doc.addPage();
  page.drawText('First', { x: 30, y: 40 });
  page.drawText('Second', { x: 60, y: 80 });
  let bytes = await doc.save();
  const inspect = () => nativePage(engine, bytes, 0).items;
  bytes = nativePage(engine, bytes, 0, { action: 'layer', index: 0, direction: 1 }).bytes;
  expect(inspect().map(item => item.text)).toEqual(['Second', 'First']);
  const before = inspect();
  bytes = nativePage(engine, bytes, 0, { action: 'moveMany', indices: [0, 1], dx: 10, dy: 20 }).bytes;
  expect(inspect().map(item => item.x)).toEqual(before.map(item => expect.closeTo(item.x + 10)));
  bytes = nativePage(engine, bytes, 0, { action: 'removeMany', indices: [0, 1] }).bytes;
  expect(inspect()).toHaveLength(0);
});

it('wraps styled text into editable PDF lines and applies paragraph spacing', async () => {
  const { bytes } = await layoutPage(await blank(), 0, {
    action: 'text', value: 'Hello world\nFinal', family: 'Helvetica', size: 15,
    bold: false, italic: false, underline: false, align: 'left', color: '#335599',
    box: { ...box, w: 50 }, reflow: true, lineSpacing: 20, paragraphSpacing: 12, opacity: 0.5,
  });
  const items = nativePage(engine, bytes, 0).items;
  expect(items.map(item => item.text)).toEqual(['Hello', 'world', 'Final']);
  expect(items[0].y - items[2].y).toBeCloseTo(52, 0);
});

it('copies appearance as a PDF form and restores group objects', async () => {
  const source = await PDFDocument.create();
  const page = source.addPage([300, 400]);
  page.drawText('Keep', { x: 40, y: 50 });
  page.drawRectangle({ x: 70, y: 80, width: 20, height: 15 });
  page.drawText('Exclude', { x: 150, y: 100 });
  const isolated = nativePage(engine, await source.save(), 0, { action: 'isolate', indices: [0, 1] });
  const pasted = await layoutPage(await blank(), 0, {
    action: 'pasteObjects', source: isolated.bytes, sourcePage: 0,
    group: true, bounds: { x: 35, y: 40, w: 65, h: 60 }, box: { x: 55, y: 60, w: 65, h: 60 },
  });
  const form = nativePage(engine, pasted.bytes, 0).items;
  expect(form.map(item => [item.kind, item.group])).toEqual([['form', true]]);
  const flat = nativePage(engine, pasted.bytes, 0, { action: 'ungroup', index: form[0].index });
  const items = nativePage(engine, flat.bytes, 0).items;
  expect(items.map(item => item.kind)).toEqual(['text', 'path']);
  expect(items[0].text).toBe('Keep');
  expect(items[1].x).toBeCloseTo(90);
});
