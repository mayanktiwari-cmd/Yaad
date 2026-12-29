import { MAX_PDF_PAGES, MAX_UPLOAD_BYTES } from "./image-server";

// A compressed textbook can be small in bytes but have hundreds of pages.
export function isShortPdf(bytes: number, pages: number) {
  return bytes > 0 && bytes <= MAX_UPLOAD_BYTES && pages > 0 && pages <= MAX_PDF_PAGES;
}

// Keep only the last page and references to explicitly saved readings.
// The PDF and its extracted text never go into browser storage.
export function bookPrefix(scope: string) {
  return "yaad.book." + scope + ".";
}

export function resumePage(value: string | null, total: number) {
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 && page <= total ? page : 1;
}

export function bookTitle(filename: string, page: number) {
  const title = filename.replace(/\.pdf$/i, "").replace(/\s+/g, " ").trim() || "Book";
  return title.slice(0, 134).replace(/[\uD800-\uDBFF]$/, "") + " · Page " + page;
}

export function pageText(items: ({ str: string; hasEOL: boolean } | { type: string })[]) {
  return items.map(item => "str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "")
    .join("").replaceAll("\0", "").replace(/[ \t]+/g, " ").trim();
}

export function clearBookmarks(scope: string) {
  const prefix = bookPrefix(scope);
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(prefix)) localStorage.removeItem(key);
  }
}
