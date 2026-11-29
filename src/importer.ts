import { classify } from "./classify";
import type { PhotoRecord, Store } from "./db";
import { fileHasCameraExif } from "./exif";
import { decode } from "./image";

export interface ImportResult {
  added: number;
  skipped: number;
  failed: number;
}

export function photoId(f: File): string {
  return `${f.name}|${f.size}|${f.lastModified}`;
}

export async function importFiles(
  files: File[],
  store: Store,
  onProgress: (done: number, total: number) => void,
): Promise<ImportResult> {
  const result: ImportResult = { added: 0, skipped: 0, failed: 0 };
  let done = 0;
  for (const file of files) {
    try {
      const id = photoId(file);
      if (await store.has(id)) {
        result.skipped++;
      } else {
        const [decoded, hasCameraExif] = await Promise.all([decode(file), fileHasCameraExif(file)]);
        const rec: PhotoRecord = {
          id,
          name: file.name,
          size: file.size,
          mimeType: file.type,
          width: decoded.width,
          height: decoded.height,
          takenAt: file.lastModified,
          addedAt: Date.now(),
          categoryId: classify({ mimeType: file.type, width: decoded.width, height: decoded.height, hasCameraExif }),
          manual: false,
          thumb: decoded.thumb,
        };
        await store.put(rec);
        result.added++;
      }
    } catch (err) {
      console.warn("Import failed for", file.name, err);
      result.failed++;
    }
    onProgress(++done, files.length);
  }
  return result;
}
