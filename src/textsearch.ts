/**
 * Normalises text so English and Arabic can be searched forgivingly:
 * case-insensitive, Arabic diacritics/tatweel removed, alef/yaa/taa-marbuta variants merged,
 * Arabic-Indic digits turned into ASCII digits.
 */
export function normalize(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[آأإٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\s+/g, " ")
    .trim();
}

/** Tidies raw OCR output for storing and showing. */
export function cleanOcrText(raw: string): string {
  return raw.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, 5000);
}

/** Every word of the query must appear somewhere in the (already normalised) text. */
export function matches(searchText: string | undefined, query: string): boolean {
  const q = normalize(query);
  if (!q) return true;
  if (!searchText) return false;
  return q.split(" ").every((word) => searchText.includes(word));
}
