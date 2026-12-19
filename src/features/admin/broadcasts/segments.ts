import { z } from "zod";
import { MN_PHONE_RE, normalizePhone } from "@/lib/phone";

/** Client-safe segment definitions shared by the composer and the server action. */
export const MAX_BROADCAST_RECIPIENTS = 5000;

export const segmentSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("all") }),
  z.object({ type: z.literal("recent"), days: z.number().int().min(1).max(3650) }),
  z.object({ type: z.literal("never") }),
  z.object({ type: z.literal("list"), phones: z.string().max(200_000) }),
]);

export type Segment = z.infer<typeof segmentSchema>;
export type SegmentType = Segment["type"];

export const SEGMENT_OPTIONS: { type: SegmentType; label: string; hint: string }[] = [
  { type: "all", label: "Бүх харилцагч", hint: "Бүртгэлтэй харилцагчид + төлбөртэй захиалга хийсэн бүх утас" },
  { type: "recent", label: "Сүүлийн N хоногт захиалсан", hint: "Энэ хугацаанд төлбөр төлсөн захиалгын утас" },
  { type: "never", label: "Захиалга хийгээгүй", hint: "Бүртгэлтэй боловч төлбөртэй захиалгагүй" },
  { type: "list", label: "Утасны жагсаалт", hint: "Мөр, таслал эсвэл зайгаар тусгаарлана" },
];

/** Parse a pasted list: keeps valid, de-duplicated 8-digit Mongolian mobile numbers. */
export function parsePhoneList(text: string) {
  const tokens = text.split(/[\s,;]+/).filter(Boolean);
  const valid = new Set<string>();
  let invalid = 0;
  for (const t of tokens) {
    const p = normalizePhone(t);
    if (MN_PHONE_RE.test(p)) valid.add(p);
    else invalid += 1;
  }
  return { phones: [...valid], invalid, duplicates: tokens.length - invalid - valid.size };
}

/** Stored in broadcasts.segment (pasted numbers are not stored, only their count). */
export type StoredSegment =
  | { type: "all" }
  | { type: "recent"; days: number }
  | { type: "never" }
  | { type: "list"; count: number };

export function describeSegment(s: StoredSegment | null | undefined): string {
  switch (s?.type) {
    case "all":
      return "Бүх харилцагч";
    case "recent":
      return `Сүүлийн ${s.days} хоногт захиалсан`;
    case "never":
      return "Захиалга хийгээгүй";
    case "list":
      return `Утасны жагсаалт (${s.count})`;
    default:
      return "—";
  }
}
