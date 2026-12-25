/**
 * Words typed into a search, for `ilike.%…%`. The signs that LIKE or PostgREST
 * would read as their own stand for any one letter instead, so a name with
 * brackets in it is still found; around the words they are left out.
 */
export const likeTerm = (words: string) => words.replace(/^[\s%,()"\\*]+|[\s%,()"\\*]+$/g, "").replace(/[%,()"\\*]/g, "_");
