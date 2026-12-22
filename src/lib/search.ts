/**
 * Search-text normalization, adapted from Vonscent (`src/lib/search.ts`).
 *
 * Product names here are Mongolian Cyrillic, but customers often type Latin
 * ("dugaar", "haalga"), so both sides of a comparison are folded to the same
 * space: lowercase, accents stripped, Cyrillic transliterated to Latin.
 *
 * Differences from Vonscent, whose catalogue is Latin brand names:
 * - х is "h" and Latin "kh"/"x" fold to it: people type all three;
 * - ё stays "yo" (гоёл = "goyol"); й still becomes "i";
 * - ө is typed both as "o" and "u", so text is compared under both readings.
 *
 * Client-safe: the search palette uses `isSearchable`.
 */

export const MIN_SEARCH_LENGTH = 2;
export const MAX_SEARCH_LENGTH = 100;

const CYRILLIC_TO_LATIN: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "j", з: "z",
  и: "i", й: "i", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r",
  с: "s", т: "t", у: "u", ү: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh",
  щ: "sh", ъ: "", ы: "i", ь: "", э: "e", ю: "yu", я: "ya",
};

/** How ө is read: customers write өнгө both as "ongo" and "ungu". */
const OE_READINGS = ["o", "u"] as const;
type OeReading = (typeof OE_READINGS)[number];

export function normalizeSearchText(text: string, oe: OeReading = "o"): string {
  let out = "";
  // Compose first, so ё and й typed as letter + combining mark still match the table.
  for (const ch of text.normalize("NFC").toLowerCase()) {
    out += ch === "ө" ? oe : (CYRILLIC_TO_LATIN[ch] ?? ch);
  }
  return out
    .normalize("NFKD")
    .replace(/\p{Mn}/gu, "")
    .toLowerCase()
    .replace(/kh|x/g, "h")
    .replace(/zh/g, "j");
}

/** The query split into folded terms; empty terms are dropped. */
export function searchTerms(query: string, oe: OeReading = "o"): string[] {
  return normalizeSearchText(query, oe).split(/\s+/u).filter(Boolean);
}

/** Enough typed to search at all: one letter matches half the shop. */
export function isSearchable(query: string): boolean {
  return searchTerms(query).join("").length >= MIN_SEARCH_LENGTH;
}

export type SearchField = {
  text: string | null | undefined;
  weight: number;
  /** Also match in the middle of a word. Keep off for long texts. */
  infix?: boolean;
};

function termScore(fields: { text: string; weight: number; infix?: boolean }[], term: string): number {
  let best = 0;
  for (const f of fields) {
    let at = f.text.indexOf(term);
    while (at !== -1) {
      const quality = at === 0 ? 3 : /[^\p{L}\p{N}]/u.test(f.text[at - 1]) ? 2 : f.infix ? 1 : 0;
      best = Math.max(best, quality * f.weight);
      at = f.text.indexOf(term, at + 1);
    }
  }
  return best;
}

/**
 * Relevance of a record, 0 when it does not match. Every term must appear in
 * some field, in any order; the start of a field beats the start of a word,
 * which beats the middle of one.
 */
export function scoreSearch(fields: SearchField[], query: string): number {
  let best = 0;
  for (const oe of OE_READINGS) {
    const terms = searchTerms(query, oe);
    if (!terms.length) return 0;
    const folded = fields.flatMap((f) => (f.text ? [{ ...f, text: normalizeSearchText(f.text, oe) }] : []));
    let total = 0;
    for (const term of terms) {
      const s = termScore(folded, term);
      if (!s) {
        total = 0;
        break;
      }
      total += s;
    }
    best = Math.max(best, total / terms.length);
  }
  return best;
}
