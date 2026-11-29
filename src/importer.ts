import { classify } from "./classify";
import { thumbBlob, type PhotoRecord, type Store } from "./db";
import { fileHasCameraExif } from "./exif";
import { decode } from "./image";
import { readText } from "./ocr";

export interface ImportResult {
  added: number;
  skipped: number;
  failed: number;
  repaired: number; // photos whose lost thumbnail was rebuilt
  read: number; // photos whose text was read
  unread: number; // photos still without searchable text (stopped early or OCR failed)
  stopped: boolean;
}

export type Phase = "import" | "read";

export interface Control {
  stop: boolean;
}

export function photoId(f: File): string {
  return `${f.name}|${f.size}|${f.lastModified}`;
}

/**
 * Two passes: first every photo is added (fast, so they show up right away),
 * then text is read from each one (slow). The user can stop the second pass.
 */
export async function importFiles(
  files: File[],
  store: Store,
  onProgress: (phase: Phase, done: number, total: number) => void,
  control: Control = { stop: false },
  reader: (f: Blob) => ReturnType<typeof readText> = readText,
): Promise<ImportResult> {
  const result: ImportResult = { added: 0, skipped: 0, failed: 0, repaired: 0, read: 0, unread: 0, stopped: false };
  const needText: { id: string; file: File }[] = [];

  let done = 0;
  for (const file of files) {
    try {
      const id = photoId(file);
      const existing = await store.get(id);
      if (existing) {
        if (!thumbBlob(existing)) {
          // The thumbnail was lost earlier; rebuild it and keep the category and text.
          const decoded = await decode(file);
          await store.put({ ...existing, thumbData: await decoded.thumb.arrayBuffer(), thumbType: decoded.thumb.type });
          result.repaired++;
        } else {
          result.skipped++;
        }
        if (!existing.ocr) needText.push({ id, file }); // adding again finishes unread photos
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
          thumbData: await decoded.thumb.arrayBuffer(),
          thumbType: decoded.thumb.type,
        };
        await store.put(rec);
        result.added++;
        needText.push({ id, file });
      }
    } catch (err) {
      console.warn("Import failed for", file.name, err);
      result.failed++;
    }
    onProgress("import", ++done, files.length);
  }

  done = 0;
  for (const { id, file } of needText) {
    if (control.stop) {
      result.stopped = true;
      result.unread += needText.length - done;
      break;
    }
    try {
      const { text, search } = await reader(file);
      const latest = await store.get(id); // the user may have moved it meanwhile
      if (latest) await store.put({ ...latest, text, search, ocr: true });
      result.read++;
    } catch (err) {
      console.warn("Text reading failed for", file.name, err);
      result.unread++;
    }
    onProgress("read", ++done, needText.length);
  }
  return result;
}
