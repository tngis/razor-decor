import { describe, expect, it } from "vitest";
import { DISTRICTS, UNIT_TOTAL, readAssignments, unitKey, writeAssignments } from "@/features/admin/delivery/zone-model";
import { DEFAULT_SHIPPING, resolveZone, type ShippingZone } from "@/lib/geo/zone";

const [first, second] = DISTRICTS;
const zone = (code: string, areas: string[]): ShippingZone => ({ code, name: code, fee: 1000, deliverable: true, remote: false, areas });

describe("zone model", () => {
  it("keeps the shipped zones as they are", () => {
    const zones = DEFAULT_SHIPPING.zones;
    const written = writeAssignments(zones, readAssignments(zones));
    expect(written.map((z) => [...z.areas].sort())).toEqual(zones.map((z) => [...z.areas].sort()));
    expect(readAssignments(zones).size).toBeLessThanOrEqual(UNIT_TOTAL);
  });

  it("lets a хороо named on its own win over its district", () => {
    const own = unitKey(first.code, first.khoroos[1]);
    const zones = [zone("A", [first.code]), zone("B", [own])];
    const assignments = readAssignments(zones);
    expect(assignments.get(own)).toBe("B");
    expect(assignments.get(unitKey(first.code, first.khoroos[0]))).toBe("A");

    const written = writeAssignments(zones, assignments);
    expect(written[0].areas).toHaveLength(first.khoroos.length - 1);
    expect(written[1].areas).toEqual([own]);
    // Checkout reads the rewritten list the same way as the stored one.
    for (const khoroo of first.khoroos) {
      const address = { city: "Улаанбаатар", district: first.name, khoroo };
      expect(resolveZone(written, address)?.code).toBe(resolveZone(zones, address)?.code);
    }
  });

  it("moves a хороо and folds a full district back into one code", () => {
    const zones = [zone("A", [first.code]), zone("B", [])];
    const moved = new Map(readAssignments(zones));
    for (const k of first.khoroos) moved.set(unitKey(first.code, k), "B");
    expect(writeAssignments(zones, moved).map((z) => z.areas)).toEqual([[], [first.code]]);
  });

  it("leaves areas outside the capital alone", () => {
    const zones = [zone("R", ["MN65", second.code])];
    expect(writeAssignments(zones, new Map())[0].areas).toEqual(["MN65"]);
  });
});
