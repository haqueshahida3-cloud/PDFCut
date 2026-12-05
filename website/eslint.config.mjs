import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    "out/**",
    "next-env.d.ts",
    "scripts/**",
    // Vendored runtimes copied from node_modules by scripts/copy-pdf-assets.mjs.
    // They are third-party builds and are never linted or edited by hand.
    "public/qpdf/**",
    "public/pdfjs/**",
  ]),
]);
