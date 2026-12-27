import {
  PDFDocument,
  PDFArray,
  PDFDict,
  PDFName,
  PDFString,
  PDFHexString,
  StandardFonts,
  rgb,
} from 'pdf-lib';
import type { Box, Item } from './native';

export type LayoutEdit =
  | {
      action: 'text';
      value: string;
      family: 'Helvetica' | 'Times' | 'Courier';
      size: number;
      bold: boolean;
      italic: boolean;
      underline: boolean;
      align: 'left' | 'center' | 'right';
      color: string;
      box: Box;
    }
  | { action: 'image'; png: Uint8Array; box: Box }
  | { action: 'shape'; points: string; color: string; box: Box }
  | { action: 'background'; color: string }
  | { action: 'link'; index?: number; url: string; box: Box }
  | { action: 'unlink'; index: number };

const name = PDFName.of;
function color(hex: string) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return rgb(c[0], c[1], c[2]);
}
export async function layoutPage(bytes: Uint8Array, pageNo: number, edit?: LayoutEdit) {
  const doc = await PDFDocument.load(bytes);
  const page = doc.getPage(pageNo);
  const annots = page.node.Annots();
  const links: Item[] = [];
  for (let index = 0; annots && index < annots.size(); index++) {
    const dict = annots.lookup(index);
    if (!(dict instanceof PDFDict) || dict.get(name('Subtype')) !== name('Link')) continue;
    const dest = dict.lookupMaybe(name('A'), PDFDict)?.lookup(name('URI'));
    const rect = dict.lookup(name('Rect'));
    if (!rect || !('asRectangle' in rect) || typeof rect.asRectangle !== 'function') continue;
    const { x, y, width, height } = rect.asRectangle();
    links.push({
      index,
      kind: 'link',
      text: dest instanceof PDFString || dest instanceof PDFHexString ? dest.decodeText() : '',
      x,
      y,
      w: width,
      h: height,
    });
  }
  if (!edit) return { bytes, links };
  if (
    'box' in edit &&
    (!Object.values(edit.box).every(Number.isFinite) || edit.box.w <= 0 || edit.box.h <= 0)
  )
    throw Error('Enter positive width and height.');
  switch (edit.action) {
    case 'text': {
      const suffix =
        edit.family === 'Times'
          ? (edit.bold ? 'Bold' : '') + (edit.italic ? 'Italic' : '') || 'Roman'
          : (edit.bold ? 'Bold' : '') + (edit.italic ? 'Oblique' : '');
      const font = await doc.embedFont((edit.family + (suffix ? '-' + suffix : '')) as StandardFonts);
      if (!edit.value || !(edit.size > 0)) throw Error('Enter text and a positive font size.');
      for (const [i, line] of edit.value.split('\n').entries()) {
        const width = font.widthOfTextAtSize(line, edit.size);
        const x =
          edit.box.x +
          (edit.box.w - width) * (edit.align === 'right' ? 1 : edit.align === 'center' ? 0.5 : 0);
        const y = edit.box.y - i * edit.size * 1.2;
        page.drawText(line, { x, y, font, size: edit.size, color: color(edit.color) });
        if (edit.underline)
          page.drawLine({
            start: { x, y: y - 2 },
            end: { x: x + width, y: y - 2 },
            thickness: edit.size / 18,
            color: color(edit.color),
          });
      }
      break;
    }
    case 'image':
      page.drawImage(await doc.embedPng(edit.png), {
        x: edit.box.x,
        y: edit.box.y,
        width: edit.box.w,
        height: edit.box.h,
      });
      break;
    case 'shape': {
      const points = edit.points
        .trim()
        .split(/\s+/)
        .map((pair) => pair.split(',').map(Number));
      if (points.length < 3 || points.some((p) => p.length !== 2 || !p.every(Number.isFinite)))
        throw Error('Enter three or more x,y points.');
      const path =
        points.map(([x, y], i) => (i ? 'L' : 'M') + ' ' + x * edit.box.w + ' ' + y * edit.box.h).join(' ') +
        ' Z';
      page.drawSvgPath(path, { x: edit.box.x, y: edit.box.y + edit.box.h, color: color(edit.color) });
      break;
    }
    case 'background': {
      const { x, y, width, height } = page.getMediaBox();
      const c = [1, 3, 5].map((i) => parseInt(edit.color.slice(i, i + 2), 16) / 255);
      const stream = doc.context.register(
        doc.context.flateStream('q ' + c.join(' ') + ' rg ' + [x, y, width, height].join(' ') + ' re f Q\n'),
      );
      page.node.normalize();
      const contents = page.node.Contents();
      if (!(contents instanceof PDFArray)) throw Error('Page content unavailable.');
      contents.insert(0, stream);
      // Replace our previous background on subsequent edits.
      const old = page.node.get(name('PDFCutBackground'));
      if (old && contents) {
        const pos = contents.indexOf(old);
        if (pos !== undefined) contents.remove(pos);
      }
      page.node.set(name('PDFCutBackground'), stream);
      break;
    }
    case 'unlink':
      if (!links.some((l) => l.index === edit.index)) throw Error('Link unavailable.');
      annots!.remove(edit.index);
      break;
    case 'link': {
      const url = new URL(edit.url);
      if (!['https:', 'http:', 'mailto:'].includes(url.protocol))
        throw Error('Use an HTTP, HTTPS or mailto link.');
      const b = edit.box;
      const dict =
        edit.index === undefined
          ? doc.context.obj({ Type: 'Annot', Subtype: 'Link', Border: [0, 0, 0] })
          : annots?.lookup(edit.index);
      if (!(dict instanceof PDFDict) || dict.get(name('Subtype')) !== name('Link'))
        throw Error('Link unavailable.');
      dict.delete(name('Dest'));
      dict.delete(name('QuadPoints'));
      dict.set(name('Rect'), doc.context.obj([b.x, b.y, b.x + b.w, b.y + b.h]));
      dict.set(name('A'), doc.context.obj({ S: 'URI', URI: PDFString.of(url.href) }));
      if (edit.index === undefined) page.node.addAnnot(doc.context.register(dict));
      break;
    }
  }
  return { bytes: await doc.save(), links };
}
