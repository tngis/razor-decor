import { AIMAGS, ULAANBAATAR_CODE } from "@/lib/geo/locations";
import type { ShippingZone } from "@/lib/geo/zone";

/**
 * Which хороо each delivery zone covers, as one map (хороо -> zone) instead of
 * a list per zone: moving a хороо is one write, and it cannot be in two zones.
 * The stored shape stays `zone.areas`.
 */

/** The districts of the capital with their хороо. */
export const DISTRICTS = AIMAGS.find((a) => a.code === ULAANBAATAR_CODE)!.children.flatMap((d) =>
  d.khoroos?.length ? [{ code: d.code, name: d.name, khoroos: d.khoroos }] : [],
);
export type District = (typeof DISTRICTS)[number];
export const UNIT_TOTAL = DISTRICTS.reduce((n, d) => n + d.khoroos.length, 0);

export const unitKey = (district: string, khoroo: number) => `${district}:${khoroo}`;
const DISTRICT_CODES = new Set(DISTRICTS.map((d) => d.code));

/** хороо key -> zone code */
export type Assignments = ReadonlyMap<string, string>;

/** A хороо named on its own wins over its whole district, as resolveZone() has it at checkout. */
export function readAssignments(zones: readonly ShippingZone[]): Assignments {
  const out = new Map<string, string>();
  for (const z of zones)
    for (const d of DISTRICTS) if (z.areas.includes(d.code)) for (const k of d.khoroos) out.set(unitKey(d.code, k), z.code);
  for (const z of zones) for (const a of z.areas) if (a.includes(":") && DISTRICT_CODES.has(a.split(":")[0])) out.set(a, z.code);
  return out;
}

/** A district wholly in one zone goes back to the bare district code. Areas outside the capital stay as they were. */
export function writeAssignments(zones: readonly ShippingZone[], assignments: Assignments): ShippingZone[] {
  return zones.map((z) => ({
    ...z,
    areas: [
      ...z.areas.filter((a) => !DISTRICT_CODES.has(a.split(":")[0])),
      ...DISTRICTS.flatMap((d) => {
        const mine = d.khoroos.filter((k) => assignments.get(unitKey(d.code, k)) === z.code);
        return mine.length === d.khoroos.length ? [d.code] : mine.map((k) => unitKey(d.code, k));
      }),
    ],
  }));
}
