import { describe, expect, it } from "vitest";
import { likeTerm } from "@/features/admin/like-term";

describe("likeTerm", () => {
  it("finds a name with signs in it", () => {
    expect(likeTerm("Гал голомт (fire pit)")).toBe("Гал голомт _fire pit");
    expect(likeTerm("50% хямдрал, 2 өдөр")).toBe("50_ хямдрал_ 2 өдөр");
  });
  it("leaves them out around the words", () => {
    expect(likeTerm(" (99112233) ")).toBe("99112233");
    expect(likeTerm("%")).toBe("");
    expect(likeTerm("RD-1024")).toBe("RD-1024");
  });
});
