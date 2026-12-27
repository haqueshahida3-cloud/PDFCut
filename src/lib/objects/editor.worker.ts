import { init } from '@embedpdf/pdfium';
import wasm from '@embedpdf/pdfium/pdfium.wasm?url';
import { nativePage, type NativeEdit } from './native';
import { layoutPage, type LayoutEdit } from './layout';

export type Request = { bytes: Uint8Array; page: number; native?: NativeEdit; layout?: LayoutEdit };
const engine = fetch(wasm).then(async (res) => {
  if (!res.ok) throw Error('Could not load the offline PDF engine.');
  const module = await init({ wasmBinary: await res.arrayBuffer() });
  module.PDFiumExt_Init();
  return module;
});
self.onmessage = async ({ data }: { data: Request }) => {
  try {
    const m = await engine;
    let bytes = data.bytes;
    const native = data.native;
    let expected: string[] | undefined;
    if (native) {
      const result = nativePage(m, bytes, data.page, native);
      bytes = result.bytes;
      if (native.action === 'replaceText' || native.action === 'find') {
        expected = result.items
          .filter((i) => i.kind === 'text')
          .map((i) =>
            native.action === 'find'
              ? i.text.split(native.search).join(native.value)
              : i.index === native.index
                ? native.value
                : i.text,
          );
      }
    }
    if (data.layout) bytes = (await layoutPage(bytes, data.page, data.layout)).bytes;
    const { items, count } = nativePage(m, bytes, data.page);
    if (
      expected &&
      JSON.stringify(expected.filter(Boolean)) !==
        JSON.stringify(items.filter((i) => i.kind === 'text' && i.text).map((i) => i.text))
    ) {
      throw Error(
        'The original PDF font cannot represent this replacement. Choose a supported font and use Replace with styled text.',
      );
    }
    const { links } = await layoutPage(bytes, data.page);
    self.postMessage({ bytes, items: items.concat(links), count });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : String(error) });
  }
};
