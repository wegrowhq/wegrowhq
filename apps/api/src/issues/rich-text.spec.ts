import { isBlankRichText, sanitizeRichText } from "./rich-text";

describe("rich-text", () => {
  it("strips script tags from html", () => {
    const cleaned = sanitizeRichText(
      '<p>Hello</p><script>alert(1)</script><span data-id="u1" data-label="Ada" class="mention">@Ada</span>',
    );
    expect(cleaned).toContain("<p>Hello</p>");
    expect(cleaned).not.toContain("script");
    expect(cleaned).toContain('data-id="u1"');
  });

  it("detects blank documents", () => {
    expect(isBlankRichText("<p></p>")).toBe(true);
    expect(isBlankRichText("<p>Hi</p>")).toBe(false);
  });
});
