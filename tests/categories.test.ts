import { describe, expect, it } from "vitest";
import { DEFAULT_CATEGORIES, addCategory, makeCategoryId, validateCategoryName } from "../src/categories";

describe("categories", () => {
  it("rejects empty, long and duplicate names", () => {
    expect(validateCategoryName("  ", DEFAULT_CATEGORIES)).not.toBeNull();
    expect(validateCategoryName("x".repeat(31), DEFAULT_CATEGORIES)).not.toBeNull();
    expect(validateCategoryName("family", DEFAULT_CATEGORIES)).not.toBeNull();
  });
  it("accepts a new name and allows keeping a category's own name", () => {
    expect(validateCategoryName("Work", DEFAULT_CATEGORIES)).toBeNull();
    expect(validateCategoryName("Family", DEFAULT_CATEGORIES, "family")).toBeNull();
  });
  it("makes unique ids", () => {
    const a = { id: makeCategoryId("Work!", DEFAULT_CATEGORIES), name: "Work!", emoji: "💼" };
    expect(a.id).toBe("custom-work");
    expect(makeCategoryId("Work", [...DEFAULT_CATEGORIES, a])).toBe("custom-work-2");
    expect(makeCategoryId("!!!", DEFAULT_CATEGORIES)).toBe("custom-category");
  });
  it("keeps Unsorted last when adding", () => {
    const out = addCategory(DEFAULT_CATEGORIES, { id: "custom-work", name: "Work", emoji: "💼" });
    expect(out[out.length - 1].id).toBe("unsorted");
    expect(out[out.length - 2].id).toBe("custom-work");
  });
});
