import { mkdirSync, copyFileSync, readdirSync } from "node:fs";
mkdirSync("public/ocr", { recursive: true });
for (const file of readdirSync("node_modules/tesseract.js-core").filter((s) =>
  s.endsWith("lstm.wasm.js"),
))
  copyFileSync("node_modules/tesseract.js-core/" + file, "public/ocr/" + file);
copyFileSync(
  "node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
  "public/ocr/eng.traineddata.gz",
);
copyFileSync(
  "node_modules/tesseract.js/dist/worker.min.js",
  "public/ocr/worker.min.js",
);
