import { DEFAULT_CATEGORIES, type Category } from "./categories";

export interface PhotoRecord {
  id: string; // name|size|lastModified
  name: string;
  size: number;
  mimeType: string;
  width: number;
  height: number;
  takenAt: number; // file lastModified
  addedAt: number;
  categoryId: string;
  manual: boolean; // user chose the category, never overwrite
  // Thumbnail bytes are kept as a plain ArrayBuffer, not a Blob: iOS Safari can lose a Blob
  // stored in IndexedDB when its record is saved again (for example after moving a photo).
  thumbData?: ArrayBuffer;
  thumbType?: string;
  /** Old format, replaced by thumbData on first load. */
  thumb?: Blob;
  text?: string; // words read from the photo (OCR)
  search?: string; // normalised copy of text, used for matching
  ocr?: boolean; // true once text reading has finished for this photo
}

const DB_NAME = "photo-sorter";
const VERSION = 1;

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      db.createObjectStore("photos", { keyPath: "id" });
      db.createObjectStore("meta");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function wrap<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** Returns the thumbnail as a Blob, or null if it was lost and the photo must be added again. */
export function thumbBlob(p: PhotoRecord): Blob | null {
  if (!p.thumbData || p.thumbData.byteLength === 0) return null;
  return new Blob([p.thumbData], { type: p.thumbType || "image/jpeg" });
}

export class Store {
  private constructor(private db: IDBDatabase) {}

  static async create(): Promise<Store> {
    return new Store(await open());
  }

  async getAll(): Promise<PhotoRecord[]> {
    const tx = this.db.transaction("photos");
    const raw = await wrap(tx.objectStore("photos").getAll() as IDBRequest<PhotoRecord[]>);
    const all = await Promise.all(raw.map((p) => this.migrate(p)));
    return all.sort((a, b) => b.takenAt - a.takenAt);
  }

  /** Converts a record saved with the old Blob thumbnail to the ArrayBuffer format. */
  private async migrate(p: PhotoRecord): Promise<PhotoRecord> {
    if (!p.thumb) return p;
    const { thumb, ...rest } = p;
    let migrated: PhotoRecord = rest;
    try {
      const data = await thumb.arrayBuffer();
      if (data.byteLength > 0) migrated = { ...rest, thumbData: data, thumbType: thumb.type || "image/jpeg" };
    } catch {
      // The old Blob was lost; the photo shows a placeholder until it is added again.
    }
    await this.put(migrated);
    return migrated;
  }

  async has(id: string): Promise<boolean> {
    const tx = this.db.transaction("photos");
    return (await wrap(tx.objectStore("photos").count(id))) > 0;
  }

  async get(id: string): Promise<PhotoRecord | undefined> {
    const tx = this.db.transaction("photos");
    const rec = await wrap(tx.objectStore("photos").get(id) as IDBRequest<PhotoRecord | undefined>);
    return rec ? this.migrate(rec) : undefined;
  }

  async put(p: PhotoRecord): Promise<void> {
    const tx = this.db.transaction("photos", "readwrite");
    await wrap(tx.objectStore("photos").put(p));
  }

  async remove(id: string): Promise<void> {
    const tx = this.db.transaction("photos", "readwrite");
    await wrap(tx.objectStore("photos").delete(id));
  }

  async getCategories(): Promise<Category[]> {
    const tx = this.db.transaction("meta");
    const saved = await wrap(tx.objectStore("meta").get("categories") as IDBRequest<Category[] | undefined>);
    return saved ?? DEFAULT_CATEGORIES;
  }

  async saveCategories(cats: Category[]): Promise<void> {
    const tx = this.db.transaction("meta", "readwrite");
    await wrap(tx.objectStore("meta").put(cats, "categories"));
  }

  /** Moves every photo from one category to another (used when a category is deleted). */
  async reassign(fromId: string, toId: string): Promise<void> {
    const moved = (await this.getAll()).filter((p) => p.categoryId === fromId);
    for (const p of moved) await this.put({ ...p, categoryId: toId, manual: true });
  }
}
