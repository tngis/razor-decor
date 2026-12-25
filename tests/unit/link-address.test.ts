import { describe, expect, it } from "vitest";
import { toHref } from "@/lib/link-address";

describe("toHref", () => {
  it.each([
    ["https://razordecor.mn/a?b=1#c", "https://razordecor.mn/a?b=1#c"],
    ["/products/fire-pit", "/products/fire-pit"],
    ["#faq", "#faq"],
    ["mailto:info@razordecor.mn", "mailto:info@razordecor.mn"],
    ["tel:+97699112233", "tel:+97699112233"],
  ])("keeps %s as it is", (typed, href) => expect(toHref(typed)).toBe(href));

  it.each([
    ["  http://razordecor.mn ", "https://razordecor.mn"],
    ["www.facebook.com/razordecor", "https://www.facebook.com/razordecor"],
    ["төмөр.мон", "https://төмөр.мон"],
    ["info@razordecor.mn", "mailto:info@razordecor.mn"],
    ["9911 2233", "tel:99112233"],
    ["+976 9911-2233", "tel:+97699112233"],
  ])("completes %s", (typed, href) => expect(toHref(typed)).toBe(href));

  it.each(["", "   ", "бараа үзэх", "products", "//evil.example", "javascript:alert(1)", "data:text/html,x", "https://", "12.5", "ftp://files.example"])(
    "refuses %s",
    (typed) => expect(toHref(typed)).toBeNull(),
  );
});
