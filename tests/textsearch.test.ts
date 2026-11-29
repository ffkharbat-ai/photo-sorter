import { describe, expect, it } from "vitest";
import { cleanOcrText, matches, normalize } from "../src/textsearch";

describe("normalize", () => {
  it("lowercases and collapses whitespace", () => {
    expect(normalize("  Total   AMOUNT \n Due ")).toBe("total amount due");
  });
  it("removes Arabic diacritics and tatweel", () => {
    expect(normalize("مَرْحَبًا")).toBe(normalize("مرحبا"));
    expect(normalize("مـــرحبا")).toBe("مرحبا");
  });
  it("merges alef, yaa and taa-marbuta variants", () => {
    expect(normalize("أحمد")).toBe(normalize("احمد"));
    expect(normalize("إسلام")).toBe(normalize("اسلام"));
    expect(normalize("مدرسة")).toBe(normalize("مدرسه"));
    expect(normalize("على")).toBe(normalize("علي"));
  });
  it("turns Arabic-Indic digits into ASCII", () => {
    expect(normalize("رقم ١٢٣٤")).toBe("رقم 1234");
    expect(normalize("۱۲۳")).toBe("123");
  });
});

describe("matches", () => {
  const text = normalize("Invoice #1234\nTotal: 55.00 AED\nمتجر الكتب");
  it("matches case-insensitively and by any word order", () => {
    expect(matches(text, "TOTAL invoice")).toBe(true);
  });
  it("matches Arabic regardless of diacritics", () => {
    expect(matches(text, "الكُتب")).toBe(true);
  });
  it("requires every word", () => {
    expect(matches(text, "invoice refund")).toBe(false);
  });
  it("empty query matches everything, missing text matches nothing", () => {
    expect(matches(undefined, "  ")).toBe(true);
    expect(matches(undefined, "x")).toBe(false);
  });
});

describe("cleanOcrText", () => {
  it("tidies spacing and trims", () => {
    expect(cleanOcrText("  a   b\n\n\n\nc  ")).toBe("a b\n\nc");
  });
  it("caps very long output", () => {
    expect(cleanOcrText("x".repeat(9000)).length).toBe(5000);
  });
});
