import { unstable_isUnrecognizedActionError } from "next/navigation";
import { SIGNED_OUT } from "@/lib/signed-out";

/** Some actions also name the field that is wrong; here it is none. */
type Failed = { error: string; field?: undefined };

/**
 * What stands in for a server action's answer when none came. Without it the
 * error page takes the place of the form, with everything typed in it.
 *
 *   const r = await saveThing(value).catch(offline);
 *   if ("error" in r) return void toast.error(r.error);
 */
export const offline = (e: unknown): Failed => ({ error: refusal(e) ?? "Сервертэй холбогдож чадсангүй. Дахин оролдоно уу." });

/** The same for what must not be done twice: perhaps it was done, and only the answer was lost. */
export const unsure = (e: unknown): Failed => ({ error: refusal(e) ?? "Холболт тасарлаа. Хийгдсэн эсэхийг шалгаад дахин оролдоно уу." });

/** The server did answer, and did nothing. */
function refusal(e: unknown): string | null {
  if (unstable_isUnrecognizedActionError(e)) return "Сайт шинэчлэгдсэн байна. Хуудсаа дахин ачаалаад оролдоно уу.";
  if (e instanceof Error && e.message === SIGNED_OUT) return "Нэвтрэлт дууссан байна. Шинэ цонхонд нэвтэрч ороод энд дахин оролдоно уу.";
  return null;
}
