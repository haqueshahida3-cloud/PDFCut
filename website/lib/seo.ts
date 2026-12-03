/** Canonical URLs must include the deployment base path (e.g. /PDFCut on GitHub Pages). */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function canonicalPath(path: string): string {
  const clean = path === "/" || path === "" ? "/" : path.startsWith("/") ? path : `/${path}`;
  return `${basePath}${clean}`;
}
