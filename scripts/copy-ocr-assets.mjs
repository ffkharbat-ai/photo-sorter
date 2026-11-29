// Copies the OCR engine and language data into public/ocr so the app serves them itself
// (no third-party CDN, works offline). Runs before dev and build.
import { mkdirSync, readdirSync, copyFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const nm = join(root, "node_modules");
const out = join(root, "public", "ocr");

mkdirSync(join(out, "core"), { recursive: true });
mkdirSync(join(out, "lang"), { recursive: true });

copyFileSync(join(nm, "tesseract.js", "dist", "worker.min.js"), join(out, "worker.min.js"));

const coreDir = join(nm, "tesseract.js-core");
for (const f of readdirSync(coreDir)) {
  if (f.endsWith("-lstm.wasm.js")) copyFileSync(join(coreDir, f), join(out, "core", f));
}

for (const lang of ["eng", "ara"]) {
  const src = join(nm, "@tesseract.js-data", lang, "4.0.0_best_int", `${lang}.traineddata.gz`);
  if (!existsSync(src)) throw new Error(`Missing language data: ${src}`);
  copyFileSync(src, join(out, "lang", `${lang}.traineddata.gz`));
}
console.log("OCR assets copied to public/ocr");
