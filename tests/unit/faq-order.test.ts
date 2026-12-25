import { describe, expect, it } from "vitest";
import { orderWith } from "@/features/faq/schema";

const rows = [
  { id: "a1", category: "A" },
  { id: "b1", category: "B" },
  { id: "a2", category: "A" },
  { id: "c1", category: "C" },
];

describe("orderWith", () => {
  it("puts a moved question last in its new group", () => expect(orderWith(rows, "a2", "B")).toEqual(["a1", "b1", "a2", "c1"]));

  it("keeps the groups in place when the first question of one leaves", () => expect(orderWith(rows, "a1", "C")).toEqual(["a2", "b1", "c1", "a1"]));

  it("puts a new group last", () => expect(orderWith(rows, "b1", "D")).toEqual(["a1", "a2", "c1", "b1"]));

  it("holds every question once", () => {
    for (const { id } of rows) for (const category of ["A", "B", "C", "D"]) expect([...orderWith(rows, id, category)].sort()).toEqual(["a1", "a2", "b1", "c1"]);
  });
});
