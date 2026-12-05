// Copies the human-translated strings the website needs from the app's own locale files
// (src/i18n/en.json + public/locales/<code>.json). Run: node tools/extract-app-lang.mjs
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const app = join(here, "..", "..");
const out = join(here, "..", "lib", "i18n", "app-strings.json");

const en = JSON.parse(readFileSync(join(app, "src/i18n/en.json"), "utf8"));

// Keys mirrored by the site's UI (navigation, taglines, common verbs).
const KEYS = [
  "app.tagline",
  "common.open", "common.save", "common.cancel", "common.download", "common.settings",
  "common.search", "common.pages", "common.share", "common.print", "common.next", "common.back",
  "common.close", "common.delete", "common.error", "common.done", "common.processing",
  "home.title", "home.search", "home.recent", "home.pinned", "home.empty_recent", "home.no_results",
  "nav.home", "nav.viewer", "nav.split", "nav.merge", "nav.pages", "nav.compress", "nav.convert",
  "nav.ocr", "nav.extract", "nav.compare", "nav.annotate", "nav.replace", "nav.forms", "nav.stamp",
  "nav.security", "nav.batch", "nav.automation", "nav.settings", "nav.diagnostics", "nav.help",
  "nav.group.start", "nav.group.organize", "nav.group.optimize", "nav.group.edit", "nav.group.secure",
  "nav.group.automate", "nav.group.system", "nav.menu",
  "desc.viewer", "desc.split", "desc.merge", "desc.pages", "desc.compress", "desc.convert", "desc.ocr",
  "desc.extract", "desc.compare", "desc.annotate", "desc.security", "desc.batch", "desc.automation",
  "desc.replace", "desc.forms", "desc.stamp", "desc.settings", "desc.diagnostics",
  "viewer.search", "viewer.thumbnails",
];

// Locales with human-written translations (docs/STATUS.md: English, Spanish, French, German,
// Arabic, Urdu, Bengali, Hindi, Simplified Chinese). Everything else falls back to English.
const TRANSLATED = ["es", "fr", "de", "ar", "ur", "bn", "hi", "zh-CN"];

const result = { en: {}, locales: {} };
for (const key of KEYS) if (key in en) result.en[key] = en[key];

for (const code of TRANSLATED) {
  let file;
  try {
    file = JSON.parse(readFileSync(join(app, "public/locales", `${code}.json`), "utf8"));
  } catch {
    console.warn(`missing locale ${code}`);
    continue;
  }
  const strings = {};
  let identical = 0;
  for (const key of KEYS) {
    if (!(key in file)) continue;
    strings[key] = file[key];
    if (file[key] === en[key]) identical++;
  }
  result.locales[code] = strings;
  console.log(`${code}: ${Object.keys(strings).length} strings (${identical} identical to English)`);
}

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(result, null, 2) + "\n");
console.log(`wrote ${out}`);
