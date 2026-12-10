// PDF → SVG. Each page is rendered once (OffscreenCanvas, same pipeline the image export already uses)
// and embedded in a standards-compliant SVG document, so the result opens in browsers, Illustrator,
// Inkscape, Office and CAD tools.
//
// Fidelity note: the page arrives as an embedded raster image — text is not converted to vector glyphs.
// That is stated in the tool UI; a vector text layer is a separate feature and is not claimed here.
import { XML_HEADER, escapeXml } from './xml';

export interface SvgPageInput {
  /** Base64 PNG bytes of the rendered page (no data: prefix). */
  pngBase64: string;
  /** Rendered pixel size. */
  width: number;
  height: number;
  /** Page title used for <title> and the accessible label. */
  title: string;
}

export function svgDocument(page: SvgPageInput): string {
  const { pngBase64, width, height, title } = page;
  return `${XML_HEADER}
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
     width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"
     role="img" aria-label="${escapeXml(title)}">
  <title>${escapeXml(title)}</title>
  <desc>Page rendered by PDFCut (embedded raster image).</desc>
  <image x="0" y="0" width="${width}" height="${height}" preserveAspectRatio="none"
         href="data:image/png;base64,${pngBase64}" xlink:href="data:image/png;base64,${pngBase64}"/>
</svg>`;
}
