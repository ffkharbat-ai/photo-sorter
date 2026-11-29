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
  thumb: Blob;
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

export class Store {
  private constructor(private db: IDBDatabase) {}

  static async create(): Promise<Store> {
    return new Store(await open());
  }

  async getAll(): Promise<PhotoRecord[]> {
    const tx = this.db.transaction("photos");
    const all = await wrap(tx.objectStore("photos").getAll() as IDBRequest<PhotoRecord[]>);
    return all.sort((a, b) => b.takenAt - a.takenAt);
  }

  async has(id: string): Promise<boolean> {
    const tx = this.db.transaction("photos");
    return (await wrap(tx.objectStore("photos").count(id))) > 0;
  }

  async get(id: string): Promise<PhotoRecord | undefined> {
    const tx = this.db.transaction("photos");
    return wrap(tx.objectStore("photos").get(id) as IDBRequest<PhotoRecord | undefined>);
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
