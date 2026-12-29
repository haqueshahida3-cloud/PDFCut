import type { WrappedPdfiumModule } from '@embedpdf/pdfium';

export type Box = { x: number; y: number; w: number; h: number };
export type Item = Box & { index: number; kind: string; text: string; group?: boolean };
export type NativeEdit =
  | { action: 'remove'; index: number }
  | { action: 'removeMany'; indices: number[] }
  | { action: 'isolate'; indices: number[] }
  | { action: 'ungroup'; index: number }
  | { action: 'moveMany'; indices: number[]; dx: number; dy: number }
  | { action: 'layer'; index: number; direction: -1 | 1 }
  | { action: 'layerAt'; index: number; destination: number }
  | { action: 'transform'; index: number; box: Box }
  | { action: 'color'; index: number; color: string }
  | { action: 'crop'; index: number; margin: number }
  | { action: 'replaceImage'; index: number; png: Uint8Array }
  | { action: 'replaceText'; index: number; value: string }
  | { action: 'find'; search: string; value: string };

function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(message);
}

// Each call is an isolated transaction. Failed mutations are discarded along with the native document.
export function nativePage(m: WrappedPdfiumModule, bytes: Uint8Array, pageNumber: number, edit?: NativeEdit) {
  const mem = m.pdfium;
  const allocations: number[] = [];
  function alloc(size: number) {
    const p = mem.wasmExports.malloc(Math.max(size, 1));
    check(p, 'Insufficient editor memory.');
    allocations.push(p);
    return p;
  }
  let doc = 0,
    page = 0,
    textPage = 0,
    writer = 0;
  try {
    const source = alloc(bytes.length);
    mem.HEAPU8.set(bytes, source);
    doc = m.FPDF_LoadMemDocument(source, bytes.length, '');
    check(doc, 'Could not open this PDF. Unlock password-protected documents first.');
    page = m.FPDF_LoadPage(doc, pageNumber);
    check(page, 'Page unavailable.');
    textPage = m.FPDFText_LoadPage(page);
    const rect = alloc(16);
    const items: Item[] = [];
    const markLength = alloc(4);
    const markName = alloc(64);
    function isEditorGroup(object: number) {
      for (let i = 0; i < m.FPDFPageObj_CountMarks(object); i++) {
        const mark = m.FPDFPageObj_GetMark(object, i);
        if (m.FPDFPageObjMark_GetName(mark, markName, 64, markLength)) {
          const length = mem.HEAPU32[markLength / 4];
          if (length >= 2 && length <= 64 &&
              new TextDecoder('utf-16le').decode(mem.HEAPU8.subarray(markName, markName + length - 2)) === 'PDFCutGroup') return true;
        }
      }
      return false;
    }
    for (let index = 0; index < m.FPDFPage_CountObjects(page); index++) {
      const obj = m.FPDFPage_GetObject(page, index);
      const type = m.FPDFPageObj_GetType(obj);
      if (!m.FPDFPageObj_GetBounds(obj, rect, rect + 4, rect + 8, rect + 12)) continue;
      const [x, y, right, top] = mem.HEAPF32.slice(rect / 4, rect / 4 + 4);
      let text = '';
      if (type === 1 && textPage) {
        const length = m.FPDFTextObj_GetText(obj, textPage, 0, 0);
        if (length > 2) {
          const p = alloc(length);
          m.FPDFTextObj_GetText(obj, textPage, p, length);
          text = new TextDecoder('utf-16le').decode(mem.HEAPU8.subarray(p, p + length - 2));
        }
      }
      items.push({
        index,
        kind: ['unknown', 'text', 'path', 'image', 'shading', 'form'][type] || 'unknown',
        text,
        group: type === 5 && isEditorGroup(obj),
        x,
        y,
        w: right - x,
        h: top - y,
      });
    }
    if (textPage) {
      m.FPDFText_ClosePage(textPage);
      textPage = 0;
    }
    if (!edit) return { items, bytes, count: m.FPDF_GetPageCount(doc) };
    const targets =
      edit.action === 'find'
        ? items.filter((i) => edit.search && i.kind === 'text' && i.text.includes(edit.search))
        : edit.action === 'isolate'
          ? Array.from({ length: m.FPDFPage_CountObjects(page) }, (_, index) => ({ index, x: 0, y: 0, w: 0, h: 0, kind: '', text: '' })).filter(item => !edit.indices.includes(item.index)).reverse()
          : 'indices' in edit
          ? items.filter(i => edit.indices.includes(i.index)).reverse()
          : items.filter((i) => i.index === edit.index);
    if (edit.action === 'isolate' && !targets.length) return { items, bytes, count: m.FPDF_GetPageCount(doc) };
    check(targets.length, 'No matching page object.');
    for (const item of targets) {
      const obj = m.FPDFPage_GetObject(page, item.index);
      switch (edit.action) {
        case 'layerAt':
        case 'layer': {
          const destination = edit.action === 'layerAt' ? edit.destination : item.index + edit.direction;
          check(destination >= 0 && destination < m.FPDFPage_CountObjects(page), 'The object is already at the edge of the stack.');
          check(m.FPDFPage_RemoveObject(page, obj), 'Could not detach object.');
          if (!m.FPDFPage_InsertObjectAtIndex(page, obj, destination)) {
            m.FPDFPageObj_Destroy(obj);
            throw Error('Could not reorder object.');
          }
          break;
        }
        case 'moveMany': {
          check(Number.isFinite(edit.dx) && Number.isFinite(edit.dy), 'Invalid movement.');
          m.FPDFPageObj_Transform(obj, 1, 0, 0, 1, edit.dx, edit.dy);
          m.FPDFPageObj_TransformClipPath(obj, 1, 0, 0, 1, edit.dx, edit.dy);
          break;
        }
        case 'ungroup': {
          const count = m.FPDFFormObj_CountObjects(obj);
          check(item.group && count > 0, 'Select a non-empty group.');
          const matrix = alloc(24);
          check(m.FPDFPageObj_GetMatrix(obj, matrix), 'Could not read group position.');
          const [a, b, c, d, e, f] = mem.HEAPF32.slice(matrix / 4, matrix / 4 + 6);
          const children = Array.from({ length: count }, (_, index) => m.FPDFFormObj_GetObject(obj, index));
          for (const [index, child] of children.entries()) {
            check(child && m.FPDFFormObj_RemoveObject(obj, child), 'Could not separate group member.');
            m.FPDFPageObj_Transform(child, a, b, c, d, e, f);
            m.FPDFPageObj_TransformClipPath(child, a, b, c, d, e, f);
            if (!m.FPDFPage_InsertObjectAtIndex(page, child, item.index + index)) {
              m.FPDFPageObj_Destroy(child);
              throw Error('Could not restore group member.');
            }
          }
          check(m.FPDFPage_RemoveObject(page, obj), 'Could not remove empty group.');
          m.FPDFPageObj_Destroy(obj);
          break;
        }
        case 'isolate':
        case 'removeMany':
        case 'remove':
          check(m.FPDFPage_RemoveObject(page, obj), 'Could not remove object.');
          m.FPDFPageObj_Destroy(obj);
          break;
        case 'transform': {
          const b = edit.box;
          const sx = item.w ? b.w / item.w : 1,
            sy = item.h ? b.h / item.h : 1;
          check([sx, sy, b.x, b.y].every(Number.isFinite) && sx > 0 && sy > 0, 'Invalid dimensions.');
          const args = [sx, 0, 0, sy, b.x - item.x * sx, b.y - item.y * sy] as const;
          m.FPDFPageObj_Transform(obj, ...args);
          m.FPDFPageObj_TransformClipPath(obj, ...args);
          break;
        }
        case 'color': {
          const rgb = [1, 3, 5].map((p) => parseInt(edit.color.slice(p, p + 2), 16)) as [
            number,
            number,
            number,
          ];
          check(m.FPDFPageObj_SetFillColor(obj, ...rgb, 255), 'Could not set fill.');
          m.FPDFPageObj_SetStrokeColor(obj, ...rgb, 255);
          break;
        }
        case 'find':
        case 'replaceText': {
          const value = edit.action === 'find' ? item.text.split(edit.search).join(edit.value) : edit.value;
          const size = (value.length + 1) * 2;
          const p = alloc(size);
          mem.stringToUTF16(value, p, size);
          check(m.FPDFText_SetText(obj, p), 'This font cannot encode the replacement.');
          break;
        }
        case 'replaceImage': {
          const p = alloc(edit.png.length);
          mem.HEAPU8.set(edit.png, p);
          check(m.EPDFImageObj_SetPng(0, 0, obj, p, edit.png.length), 'Could not replace image.');
          break;
        }
        case 'crop': {
          const fraction = edit.margin / 100;
          check(fraction > 0 && fraction < 0.5, 'Crop margin must be between 0 and 50%.');
          const bm = m.FPDFImageObj_GetBitmap(obj);
          check(bm, 'Image pixels are unavailable.');
          let cropped = 0;
          try {
            const w = m.FPDFBitmap_GetWidth(bm),
              h = m.FPDFBitmap_GetHeight(bm);
            const dx = Math.round(w * fraction),
              dy = Math.round(h * fraction);
            const width = w - 2 * dx,
              height = h - 2 * dy;
            check(width > 0 && height > 0 && (dx || dy), 'Crop exceeds image resolution.');
            const format = m.FPDFBitmap_GetFormat(bm);
            const channels = [0, 1, 3, 4, 4][format];
            check(channels, 'Unsupported image pixel format.');
            cropped = m.FPDFBitmap_CreateEx(width, height, format, 0, 0);
            check(cropped, 'Could not allocate cropped image.');
            const src = m.FPDFBitmap_GetBuffer(bm),
              dst = m.FPDFBitmap_GetBuffer(cropped);
            const stride = m.FPDFBitmap_GetStride(bm),
              outStride = m.FPDFBitmap_GetStride(cropped);
            for (let row = 0; row < height; row++) {
              const start = src + (row + dy) * stride + dx * channels;
              mem.HEAPU8.copyWithin(dst + row * outStride, start, start + width * channels);
            }
            check(m.FPDFImageObj_SetBitmap(0, 0, obj, cropped), 'Could not save cropped pixels.');
          } finally {
            if (cropped) m.FPDFBitmap_Destroy(cropped);
            m.FPDFBitmap_Destroy(bm);
          }
          break;
        }
      }
    }
    check(m.FPDFPage_GenerateContent(page), 'Could not regenerate page content.');
    writer = m.PDFiumExt_OpenFileWriter();
    check(writer, 'Could not allocate PDF writer.');
    m.PDFiumExt_SaveAsCopy(doc, writer);
    const size = m.PDFiumExt_GetFileWriterSize(writer);
    check(size, 'PDF export failed.');
    const p = alloc(size);
    m.PDFiumExt_GetFileWriterData(writer, p, size);
    return { bytes: mem.HEAPU8.slice(p, p + size), items, count: m.FPDF_GetPageCount(doc) };
  } finally {
    if (writer) m.PDFiumExt_CloseFileWriter(writer);
    if (textPage) m.FPDFText_ClosePage(textPage);
    if (page) m.FPDF_ClosePage(page);
    if (doc) m.FPDF_CloseDocument(doc);
    allocations.reverse().forEach((p) => mem.wasmExports.free(p));
  }
}
