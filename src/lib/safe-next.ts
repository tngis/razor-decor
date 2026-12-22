/**
 * Cleans a `?next=` value down to a path on this site (Vonscent).
 *
 * `//evil.com` and `/\evil.com` also start with «/», but browsers read them as
 * another host, which would turn the sign-in page into a trusted stepping
 * stone for a phishing link.
 */
export function safeNext(raw: string | null | undefined, fallback = "/"): string {
  const value = raw?.trim();
  if (!value || !value.startsWith("/") || /^\/[/\\]/.test(value)) return fallback;
  // Browsers drop tabs and newlines inside a URL, so «/<tab>/evil.com» is the same trick.
  if (/[\u0000-\u001f]/.test(value)) return fallback;
  return value;
}
