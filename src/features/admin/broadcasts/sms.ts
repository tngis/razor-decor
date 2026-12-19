/** SMS length rules used by WeSend pricing (client-safe). */
export const SMS_PRICE_PER_PART = 80;
export const SMS_MAX_PARTS = 4;
export const SMS_UNICODE_PER_PART = 65;
export const SMS_LATIN_PER_PART = 155;

export type SmsInfo = {
  length: number;
  unicode: boolean;
  perPart: number;
  parts: number;
  maxLength: number;
  tooLong: boolean;
};

/** Anything outside printable ASCII (Cyrillic, Ө/Ү, emoji, curly quotes…) makes the whole SMS unicode. */
const LATIN_RE = /^[\x20-\x7E\r\n]*$/;

export function smsInfo(text: string): SmsInfo {
  const unicode = !LATIN_RE.test(text);
  const perPart = unicode ? SMS_UNICODE_PER_PART : SMS_LATIN_PER_PART;
  const length = Array.from(text).length;
  const parts = length === 0 ? 0 : Math.ceil(length / perPart);
  return { length, unicode, perPart, parts, maxLength: perPart * SMS_MAX_PARTS, tooLong: parts > SMS_MAX_PARTS };
}

export function smsCost(parts: number, recipients: number) {
  return parts * recipients * SMS_PRICE_PER_PART;
}
