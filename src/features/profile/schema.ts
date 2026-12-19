import { z } from "zod";

export const GENDERS = ["male", "female", "other"] as const;
export type Gender = (typeof GENDERS)[number];

export const GENDER_LABEL: Record<Gender, string> = {
  male: "Эрэгтэй",
  female: "Эмэгтэй",
  other: "Бусад",
};

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Empty strings from the form become null so optional fields can be cleared. */
const optionalText = (max: number, msg: string) =>
  z
    .string()
    .trim()
    .max(max, msg)
    .transform((v) => (v === "" ? null : v));

function isPastDate(v: string) {
  const d = new Date(`${v}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) return false;
  return v >= "1900-01-01" && d.getTime() <= Date.now();
}

export const profileSchema = z.object({
  fullName: z.string().trim().min(2, "Нэрээ бичнэ үү").max(120, "Нэр хэт урт байна"),
  email: z
    .string()
    .trim()
    .max(254, "Имэйл хэт урт байна")
    .refine((v) => v === "" || z.email().safeParse(v).success, "Имэйл хаяг буруу байна")
    .transform((v) => (v === "" ? null : v.toLowerCase())),
  birthday: z
    .string()
    .trim()
    .refine((v) => v === "" || isPastDate(v), "Төрсөн өдөр буруу байна")
    .transform((v) => (v === "" ? null : v)),
  gender: z
    .union([z.enum(GENDERS), z.literal("")])
    .transform((v) => (v === "" ? null : v)),
  carMake: optionalText(60, "Машины үйлдвэр хэт урт байна"),
  carModel: optionalText(60, "Загвар хэт урт байна"),
  carPlate: z
    .string()
    .trim()
    .max(20, "Улсын дугаар хэт урт байна")
    .transform((v) => (v === "" ? null : v.toUpperCase().replace(/\s+/g, " "))),
});

export type ProfileInput = z.input<typeof profileSchema>;
export type ProfileFieldErrors = Partial<Record<keyof ProfileInput, string>>;
