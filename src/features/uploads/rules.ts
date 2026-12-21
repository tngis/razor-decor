import type { UploadKind } from "./upload";

const MB = 1024 * 1024;

export const UPLOAD_RULES: Record<
  UploadKind,
  { maxBytes: number; types: string[]; label: string }
> = {
  // Any picture will do (a photo, a screenshot): staff redraw it as SVG for the cutter.
  plate_logo: {
    maxBytes: 15 * MB,
    types: [
      "image/png",
      "image/jpeg",
      "image/webp",
      "image/heic",
      "image/heif",
      "image/gif",
      "image/svg+xml",
      "image/avif",
    ],
    label: "Ямар ч зураг · 15MB хүртэл",
  },
  cnc_drawing: {
    maxBytes: 20 * MB,
    types: [
      "application/dxf",
      "image/vnd.dxf",
      "image/vnd.dwg",
      "application/acad",
      "image/svg+xml",
      "application/pdf",
      "image/jpeg",
      "image/png",
      "image/heic",
      "application/octet-stream",
    ],
    label: "DXF, DWG, SVG, PDF, зураг · 20MB хүртэл",
  },
  review_photo: {
    maxBytes: 8 * MB,
    types: ["image/jpeg", "image/png", "image/webp", "image/heic"],
    label: "Зураг · 8MB хүртэл",
  },
  custom_request: {
    maxBytes: 20 * MB,
    types: [
      "application/pdf",
      "image/jpeg",
      "image/png",
      "image/svg+xml",
      "application/octet-stream",
    ],
    label: "PDF, зураг · 20MB хүртэл",
  },
};

const EXT_OK: Record<UploadKind, RegExp> = {
  plate_logo: /\.(png|jpe?g|webp|heic|heif|gif|svg|avif)$/i,
  cnc_drawing: /\.(dxf|dwg|svg|pdf|jpe?g|png|heic)$/i,
  review_photo: /\.(jpe?g|png|webp|heic)$/i,
  custom_request: /\.(pdf|jpe?g|png|svg|dxf|dwg)$/i,
};

/** Returns an error message in Mongolian, or null when the file is acceptable. */
export function validateUpload(
  kind: UploadKind,
  file: { name: string; size: number; type: string },
) {
  const rule = UPLOAD_RULES[kind];
  if (file.size > rule.maxBytes) return `Файл хэт том байна (${rule.label})`;
  // Browsers often report CAD files with an empty or generic type, so the extension decides.
  if (!EXT_OK[kind].test(file.name))
    return `Энэ төрлийн файл оруулах боломжгүй (${rule.label})`;
  if (
    file.type &&
    !rule.types.includes(file.type) &&
    file.type !== "application/octet-stream"
  ) {
    if (!/\.(dxf|dwg)$/i.test(file.name))
      return `Энэ төрлийн файл оруулах боломжгүй (${rule.label})`;
  }
  return null;
}
