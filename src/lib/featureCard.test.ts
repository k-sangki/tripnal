import { describe, expect, it } from "vitest";
import { cardHtml, isFeatureCard, validCardId } from "./featureCard";

describe("기능 소개 미리보기", () => {
  const card = { path: "/weather/philos-cc?tee=2026-12-27T12:04", title: '후반엔 "눈" <b>', desc: "전반·후반 따로" };

  it("미리보기 그림·제목을 넣고 기능 화면으로 보낸다", () => {
    const h = cardHtml("1226a-golf-tee", card);
    expect(h).toContain('<meta property="og:image" content="https://tripnalc.com/t/1226a-golf-tee/card.png">');
    expect(h).toContain("후반엔 &quot;눈&quot; &lt;b&gt;");
    expect(h).toContain('location.replace("https://tripnalc.com/weather/philos-cc?tee=');
    expect(h).toContain("utm_source=threads");
    expect(h).not.toContain("<b>");
  });

  it("사이트 밖 주소와 이상한 id는 받지 않는다", () => {
    expect(isFeatureCard(card)).toBe(true);
    expect(isFeatureCard({ ...card, path: "//evil.com" })).toBe(false);
    expect(isFeatureCard(null)).toBe(false);
    expect(validCardId("../x")).toBe(false);
  });
});
