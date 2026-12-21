/**
 * Mongolian administrative divisions for address forms and delivery zones.
 *
 * Data: HDX / OCHA "Mongolia - Subnational Administrative Boundaries" (COD-AB),
 * CC BY-IGO — provenance is in mn-locations.json.
 *   adm1 (22) = 21 аймаг + Улаанбаатар
 *   adm2 (339) = сум, and for Улаанбаатар the 9 дүүрэг (with хороо numbers)
 */
import data from "./mn-locations.json";

export interface Adm2 {
  /** Stable p-code, e.g. "MN1107" (Баянгол). */
  code: string;
  name: string;
  nameEn: string;
  /** Хороо numbers 1..N — capital districts only. */
  khoroos?: number[];
}

export interface Adm1 extends Omit<Adm2, "code"> {
  code: string;
  isCapital: boolean;
  children: Adm2[];
}

export const AIMAGS: Adm1[] = data.aimags;

export const ULAANBAATAR_CODE = "MN11";
export const UB_NAME = "Улаанбаатар";

const BY_NAME = new Map(AIMAGS.map((a) => [a.name, a]));
const CHILD_BY_CODE = new Map(AIMAGS.flatMap((a) => a.children.map((c) => [c.code, { aimag: a, child: c }])));
const ADM2_BY_NAME = new Map(AIMAGS.flatMap((a) => a.children.map((c) => [`${a.name}|${c.name}`, c.code] as const)));

export function getAimagByName(name: string | null | undefined): Adm1 | null {
  return name ? (BY_NAME.get(name) ?? null) : null;
}

/** сум / дүүрэг names of an аймаг (by name). */
export function childrenOf(city: string | null | undefined): Adm2[] {
  return getAimagByName(city)?.children ?? [];
}

/** «Дүүрэг» in the capital, «Сум» elsewhere. */
export function childLabel(city: string | null | undefined): string {
  if (!getAimagByName(city)) return "Дүүрэг / Сум";
  return city === UB_NAME ? "Дүүрэг" : "Сум";
}

export function resolveAdm2(code: string | null | undefined) {
  return code ? (CHILD_BY_CODE.get(code) ?? null) : null;
}

/** adm2 p-code for a stored (аймаг, сум/дүүрэг) name pair. */
export function adm2CodeFor(city: string, district: string): string | null {
  return ADM2_BY_NAME.get(`${city}|${district}`) ?? null;
}

export function khoroosOf(city: string, district: string): number[] {
  return childrenOf(city).find((c) => c.name === district)?.khoroos ?? [];
}

/** Хороо is required wherever the district has a хороо list (UB districts). */
export function khorooRequired(city: string, district: string): boolean {
  return khoroosOf(city, district).length > 0;
}

export function formatKhoroo(n: number): string {
  return `${n}-р хороо`;
}
