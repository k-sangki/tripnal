import { describe, expect, it } from "vitest";
import { GUIDES } from "@/data/guides";
import { feedItems, renderFeed } from "@/lib/rss";

describe("rss", () => {
  it("가이드 글을 모두 넣고 최근 순으로 정렬한다", () => {
    const items = feedItems();
    for (const g of GUIDES) expect(items.some((i) => i.link.endsWith(`/guide/${g.slug}`))).toBe(true);
    for (let i = 1; i < items.length; i++) expect(items[i - 1].date.getTime()).toBeGreaterThanOrEqual(items[i].date.getTime());
    expect(items.some((i) => i.link.includes("/weather/"))).toBe(true);
  });
  it("XML 특수 문자를 이스케이프한다", () => {
    const xml = renderFeed([{ title: "A & <B>", link: "https://tripnalc.com/x", description: '"q"', date: new Date("2026-12-09T00:00:00Z") }]);
    expect(xml).toContain("A &amp; &lt;B&gt;");
    expect(xml).toContain("&quot;q&quot;");
    expect(xml).toContain("<pubDate>Wed, 09 Dec 2026 00:00:00 GMT</pubDate>");
  });
});
