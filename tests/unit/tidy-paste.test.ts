import { describe, expect, it } from "vitest";
import { tidyPaste, unwrapPictures } from "@/features/admin/ui/tidy-paste";

describe("tidyPaste", () => {
  it("makes any heading one of the two the editor has", () => {
    expect(tidyPaste('<h1 class="x">А</h1><H2>Б</H2><h3>В</h3><h4>Г</h4><h6 id="y">Д</h6>')).toBe('<h2 class="x">А</h2><H2>Б</H2><h3>В</h3><h3>Г</h3><h3 id="y">Д</h3>');
  });

  it("keeps the header and rule tags apart from headings", () => {
    expect(tidyPaste("<header>А</header><hr>")).toBe("<header>А</header><hr>");
  });

  it("writes each row of a table on its own line", () => {
    const excel = `<table border=0><col width=64><tr height=20><td class=xl65 width=64>Хэмжээ</td>\n  <td>Үнэ</td></tr><tr><td>10см</td><td>5,000</td></tr></table>`;
    expect(tidyPaste(excel)).toBe("<p>Хэмжээ · Үнэ</p><p>10см · 5,000</p>");
  });

  it("handles the parts of a table", () => {
    expect(tidyPaste("<table><thead><tr><th>А</th><th>Б</th></tr></thead><tbody><tr><td>1</td><td></td></tr></tbody></table>")).toBe("<p>А · Б</p><p>1 · </p>");
  });

  it("makes links secure and leaves the rest of the text alone", () => {
    expect(tidyPaste('<a class="k" href="http://a.mn/x">http://a.mn</a> <a href=http://b.mn>б</a> <a href="mailto:x@y.mn">и</a> http:')).toBe(
      '<a class="k" href="https://a.mn/x">http://a.mn</a> <a href=https://b.mn>б</a> <a href="mailto:x@y.mn">и</a> http:',
    );
  });

  it("takes a picture out of a paragraph of its own", () => {
    expect(unwrapPictures('<p>а</p><p><img src="/1.jpg"></p><p>б</p>')).toBe('<p>а</p><img src="/1.jpg"><p>б</p>');
    expect(unwrapPictures('<p> <a href="/x"><img src="/1.jpg"></a> <img src="/2.jpg" alt="б > в"></p>')).toBe(' <a href="/x"><img src="/1.jpg"></a> <img src="/2.jpg" alt="б > в">');
    expect(tidyPaste('<p dir="ltr"><span style="a"><img src="https://a.mn/1.png"></span></p>')).toBe('<span style="a"><img src="https://a.mn/1.png"></span>');
  });

  it("leaves one with words in it alone", () => {
    for (const html of ['<p>а <img src="/1.jpg"></p>', '<p><img src="/1.jpg"> тайлбар</p>', "<p></p><p>а</p>", '<p><a href="/x">а</a></p><p>б</p><img src="/1.jpg">']) expect(unwrapPictures(html)).toBe(html);
  });
});
