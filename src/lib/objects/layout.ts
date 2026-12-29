import fontkit from '@pdf-lib/fontkit';
import {
  PDFDocument,
  PDFArray,
  PDFDict,
  PDFName,
  PDFString,
  PDFHexString,
  StandardFonts,
  rgb,
  degrees,
  beginMarkedContent,
  endMarkedContent,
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
      customFont?: Uint8Array;
      rotation?: number;
      tracking?: number;
      lineSpacing?: number;
      paragraphSpacing?: number;
      opacity?: number;
      reflow?: boolean;
    }
  | { action: 'pasteObjects'; source: Uint8Array; sourcePage: number; bounds: Box; box: Box; group?: boolean }
  | { action: 'table'; cells: string[][]; box: Box; size: number; color: string }
  | { action: 'image'; png: Uint8Array; box: Box; opacity?: number }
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
      const standardFont = (edit.family + (suffix ? '-' + suffix : '')) as StandardFonts;
      if (edit.customFont) {
        doc.registerFontkit(fontkit);
      }
      const font = edit.customFont
        ? await doc.embedFont(edit.customFont, { subset: true })
        : await doc.embedFont(standardFont);
      if (!edit.value || !Number.isFinite(edit.size) || !(edit.size > 0)) throw Error('Enter text and a positive font size.');
      const rotation = edit.rotation ?? 0;
      const tracking = edit.tracking ?? 0;
      const lineSpacing = edit.lineSpacing ?? edit.size * 1.2;
      const paragraphSpacing = edit.paragraphSpacing ?? 0;
      const opacity = edit.opacity ?? 1;
      if (![rotation, tracking, lineSpacing, paragraphSpacing, opacity].every(Number.isFinite) ||
          lineSpacing <= 0 || paragraphSpacing < 0 || opacity < 0 || opacity > 1)
        throw Error('Invalid text spacing, rotation, or opacity.');
      const angle = rotation * Math.PI / 180;
      const point = (x: number, y: number) => ({
        x: edit.box.x + x * Math.cos(angle) - y * Math.sin(angle),
        y: edit.box.y + x * Math.sin(angle) + y * Math.cos(angle),
      });
      const measure = (line: string) => font.widthOfTextAtSize(line, edit.size) + Math.max(0, Array.from(line).length - 1) * tracking;
      const style = { font, size: edit.size, color: color(edit.color), rotate: degrees(rotation), opacity };
      let y = 0;
      for (const paragraph of edit.value.replace(/\r\n?/g, '\n').split('\n')) {
        const lines: string[] = [];
        let current = '';
        if (edit.reflow) {
          for (const word of paragraph.trim().split(/\s+/)) {
            const candidate = current ? current + ' ' + word : word;
            if (current && measure(candidate) > edit.box.w) {
              lines.push(current);
              current = word;
            } else current = candidate;
          }
          lines.push(current);
        } else lines.push(paragraph);
        for (const line of lines) {
          const width = measure(line);
          const x = (edit.box.w - width) * (edit.align === 'right' ? 1 : edit.align === 'center' ? 0.5 : 0);
          if (tracking) {
            let offset = x;
            for (const glyph of line) {
              page.drawText(glyph, { ...style, ...point(offset, y) });
              offset += font.widthOfTextAtSize(glyph, edit.size) + tracking;
            }
          } else if (line) page.drawText(line, { ...style, ...point(x, y) });
          if (edit.underline && line)
            page.drawLine({
              start: point(x, y - 2), end: point(x + width, y - 2),
              thickness: edit.size / 18, color: style.color, opacity,
            });
          y -= lineSpacing;
        }
        y -= paragraphSpacing;
      }
      break;
    }
    case 'pasteObjects': {
      const source = await PDFDocument.load(edit.source);
      const sourcePage = source.getPage(edit.sourcePage);
      if (sourcePage.getRotation().angle % 360 !== 0) throw Error('Copying from a rotated source page is currently unsupported.');
      const { x, y, w, h } = edit.bounds;
      if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0) {
        throw Error('The copied objects have no visible area.');
      }
      const embedded = await doc.embedPage(sourcePage, { left: x, bottom: y, right: x + w, top: y + h });
      if (edit.group) page.pushOperators(beginMarkedContent('PDFCutGroup'));
      page.drawPage(embedded, { x: edit.box.x, y: edit.box.y, width: edit.box.w, height: edit.box.h });
      if (edit.group) page.pushOperators(endMarkedContent());
      break;
    }
    case 'table': {
      const cols = edit.cells[0]?.length;
      if (!cols || edit.cells.length > 200 || cols > 30 || edit.cells.some(row => row.length !== cols))
        throw Error('Use a rectangular table with up to 200 rows and 30 columns.');
      if (!Number.isFinite(edit.size) || edit.size <= 0) throw Error('Enter a positive table text size.');
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const width = edit.box.w / cols;
      const height = edit.box.h / edit.cells.length;
      if (height < edit.size + 4 || width < 8) throw Error('Increase the table size or reduce the font size.');
      for (const [rowIndex, row] of edit.cells.entries()) {
        for (const [columnIndex, text] of row.entries()) {
          if (font.widthOfTextAtSize(text, edit.size) > width - 8) throw Error('A table cell is too narrow for its text.');
          const x = edit.box.x + columnIndex * width;
          const y = edit.box.y + edit.box.h - (rowIndex + 1) * height;
          page.drawRectangle({ x, y, width, height, borderWidth: 0.5, borderColor: color(edit.color) });
          if (text) page.drawText(text, { x: x + 4, y: y + (height - edit.size) / 2, size: edit.size, color: color(edit.color), font });
        }
      }
      break;
    }
    case 'image':
      page.drawImage(await doc.embedPng(edit.png), {
        x: edit.box.x,
        y: edit.box.y,
        width: edit.box.w,
        height: edit.box.h,
        opacity: edit.opacity,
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
