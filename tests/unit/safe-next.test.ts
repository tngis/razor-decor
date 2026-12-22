import { describe, expect, it } from "vitest";
import { safeNext } from "@/lib/safe-next";

describe("safeNext", () => {
  it("keeps paths on this site", () => {
    expect(safeNext("/checkout")).toBe("/checkout");
    expect(safeNext("/products?color=a#x", "/account")).toBe("/products?color=a#x");
  });
  it("refuses anything that leads to another host", () => {
    for (const bad of ["//evil.com", "/\\evil.com", "https://evil.com", "javascript:alert(1)", "/\t/evil.com", "/\n/evil.com", "", null, undefined])
      expect(safeNext(bad, "/account")).toBe("/account");
  });
});
