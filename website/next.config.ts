import type { NextConfig } from "next";
import path from "node:path";

const root = path.resolve(process.cwd());

/**
 * The site is a fully static export so it can be hosted anywhere: GitHub Pages,
 * Cloudflare Pages, Netlify, an S3 bucket or a plain nginx directory.
 *
 * - `basePath` is applied only when NEXT_PUBLIC_BASE_PATH is set (the GitHub
 *   Pages workflow sets it to "/PDFCut" because project pages live under
 *   https://<owner>.github.io/PDFCut/). Local builds stay at "/".
 * - Images are unoptimized because the export has no server for the image API.
 */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  basePath: basePath || undefined,
  assetPrefix: basePath || undefined,
  images: { unoptimized: true },
  poweredByHeader: false,
  reactStrictMode: true,
  turbopack: { root },
  env: {
    NEXT_PUBLIC_BASE_PATH: basePath,
  },
};

export default nextConfig;
