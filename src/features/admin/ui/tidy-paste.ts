const REST_OF_TAG = String.raw`\b(?:"[^"]*"|'[^']*'|[^"'>])*>`;
/** Around a picture, without a word. */
const AROUND = String.raw`(?:\s|&nbsp;|<\/?(?:a|span|b|strong|i|em|u|s)${REST_OF_TAG})*`;
const ONLY_PICTURES = new RegExp(String.raw`<p${REST_OF_TAG}(${AROUND}(?:<img${REST_OF_TAG}${AROUND})+)<\/p>`, "gi");

/** In the editor a picture stands between the lines, so a paragraph that holds nothing else would stay behind as an empty one. */
export const unwrapPictures = (html: string) => html.replace(ONLY_PICTURES, "$1");

/**
 * HTML pasted from Word, Excel, Google Docs or a web page, in the shapes the
 * text editor has: any heading becomes one of its two, a row of a table a line
 * of its own, and links are the secure ones the shop keeps.
 */
export function tidyPaste(html: string): string {
  return unwrapPictures(html)
    .replace(/<(\/?)h1\b/gi, "<$1h2")
    .replace(/<(\/?)h[4-6]\b/gi, "<$1h3")
    .replace(/<\/t[dh]>\s*(?=<t[dh]\b)/gi, " · ")
    .replace(/<(\/?)tr\b[^>]*>/gi, "<$1p>")
    .replace(/<\/?(table|thead|tbody|tfoot|caption|colgroup|col|td|th)\b[^>]*>/gi, "")
    .replace(/(<a\b[^>]*\shref\s*=\s*["']?)http:/gi, "$1https:");
}
