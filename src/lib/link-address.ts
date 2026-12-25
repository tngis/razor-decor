/**
 * What was typed as the address of a link, made into one the shop keeps
 * (lib/sanitize): https, mail, phone or a page of our own. `null` for anything
 * else, as the link would be dropped when the text is saved.
 */
export function toHref(typed: string): string | null {
  const v = typed.trim();
  if (/^(https:\/\/|mailto:|tel:)\S+$/i.test(v) || /^\/(?!\/)\S*$/.test(v) || /^#\S+$/.test(v)) return v;
  if (/^http:\/\/\S+$/i.test(v)) return v.replace(/^http:/i, "https:");
  if (/^[^\s@/:]+@[^\s@/:]+\.[^\s@/:]+$/.test(v)) return `mailto:${v}`;
  const digits = v.replace(/[\s()-]/g, "");
  if (/^\+?\d{8,15}$/.test(digits)) return `tel:${digits}`;
  if (/^[\p{L}\d-]+(\.[\p{L}\d-]+)*\.\p{L}{2,}(:\d+)?([/?#]\S*)?$/u.test(v)) return `https://${v}`;
  return null;
}
