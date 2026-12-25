/** What admin_adjust_stock() refused, in words. */
export function stockErrorText(message: string): string {
  const [code, arg] = message.split(":");
  switch (code) {
    case "FORBIDDEN":
      return "Эрх хүрэхгүй байна";
    case "NOTE_REQUIRED":
      return "Тайлбар заавал бичнэ үү";
    case "VARIANT_NOT_FOUND":
      return "Хувилбар олдсонгүй";
    case "STOCK_CHANGED":
      return `Үлдэгдэл энэ хооронд өөрчлөгдсөн (одоо ${arg}). Тоогоо шалгаад дахин хадгална уу`;
    case "NEGATIVE_STOCK":
      return "Үлдэгдэл 0-ээс бага болох боломжгүй";
    case "BELOW_RESERVED":
      return `Төлбөр хүлээж буй захиалгад ${arg} ширхэг түгжигдсэн байна. Үлдэгдэл үүнээс бага болох боломжгүй`;
    case "NO_CHANGE":
      return "Үлдэгдэл өөрчлөгдөхгүй байна";
    default:
      return message;
  }
}
