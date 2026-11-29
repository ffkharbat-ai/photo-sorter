import type { Worker } from "tesseract.js";
import { cleanOcrText, normalize } from "./textsearch";

const OCR_EDGE = 1800;

let workerPromise: Promise<Worker> | null = null;

function assetUrl(path: string): string {
  return new URL(`ocr/${path}`, document.baseURI).href;
}

/** Loads the OCR engine once, from files bundled with the app (English + Arabic). */
function getWorker(): Promise<Worker> {
  if (!workerPromise) {
    workerPromise = import("tesseract.js")
      .then(({ createWorker }) =>
        createWorker(["eng", "ara"], 1, {
          workerPath: assetUrl("worker.min.js"),
          corePath: assetUrl("core"),
          langPath: assetUrl("lang"),
          cacheMethod: "none", // the service worker already caches these files
        }),
      )
      .catch((err) => {
        workerPromise = null; // allow a retry on the next photo
        throw err;
      });
  }
  return workerPromise;
}

async function toCanvas(file: Blob): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file);
  try {
    const scale = Math.min(1, OCR_EDGE / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bmp.width * scale));
    canvas.height = Math.max(1, Math.round(bmp.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    bmp.close();
  }
}

export interface OcrResult {
  text: string; // for showing
  search: string; // normalised, for matching
}

export async function readText(file: Blob): Promise<OcrResult> {
  const [worker, canvas] = await Promise.all([getWorker(), toCanvas(file)]);
  const { data } = await worker.recognize(canvas);
  const text = cleanOcrText(data.text);
  return { text, search: normalize(text) };
}
