export interface Category {
  id: string;
  name: string;
  emoji: string;
}

export const UNSORTED_ID = "unsorted";

/** Starter set. Milestone 4 makes this list editable. */
export const DEFAULT_CATEGORIES: Category[] = [
  { id: "screenshots", name: "Screenshots", emoji: "📱" },
  { id: "family", name: "Family", emoji: "👨‍👩‍👧" },
  { id: "ads", name: "Insta ads", emoji: "📣" },
  { id: "receipts", name: "Receipts & docs", emoji: "🧾" },
  { id: "food", name: "Food", emoji: "🍽️" },
  { id: "pets-nature-travel", name: "Pets, nature & travel", emoji: "🌿" },
  { id: UNSORTED_ID, name: "Unsorted", emoji: "🗂️" },
];

export const MAX_NAME_LENGTH = 30;

/** Returns an error message, or null if the name is acceptable. */
export function validateCategoryName(name: string, existing: Category[], ignoreId?: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) return "Give the category a name.";
  if (trimmed.length > MAX_NAME_LENGTH) return `Keep it under ${MAX_NAME_LENGTH} characters.`;
  const taken = existing.some((c) => c.id !== ignoreId && c.name.toLowerCase() === trimmed.toLowerCase());
  return taken ? "A category with that name already exists." : null;
}

/** Makes a stable, unique id from a name. */
export function makeCategoryId(name: string, existing: Category[]): string {
  const base = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "category";
  let id = `custom-${base}`;
  for (let n = 2; existing.some((c) => c.id === id); n++) id = `custom-${base}-${n}`;
  return id;
}

/** New categories go before "Unsorted", which always stays last. */
export function addCategory(list: Category[], cat: Category): Category[] {
  const unsorted = list.filter((c) => c.id === UNSORTED_ID);
  return [...list.filter((c) => c.id !== UNSORTED_ID), cat, ...unsorted];
}
