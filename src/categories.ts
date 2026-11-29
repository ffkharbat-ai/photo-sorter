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
