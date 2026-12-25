import { describe, expect, it } from "vitest";
import { getGuide } from "@/data/guides";
import { hubLinksForGuide, placeContextGuides, relatedGuidesFor } from "./internalLinks";

describe("internalLinks 문맥 중심 내부 링크", () => {
  it("골프장 상세 페이지에 골프 날씨 해석 가이드가 포함된다", () => {
    const guides = placeContextGuides({ leisure: "golf" });
    expect(guides.map((g) => g.slug)).toContain("golf-weather");
    expect(guides.map((g) => g.slug)).toContain("rain-probability");
  });

  it("산 상세 페이지에 정상 체감온도·눈·결빙·일몰 가이드가 포함된다", () => {
    const guides = placeContextGuides({ leisure: "hiking" });
    expect(guides.map((g) => g.slug)).toEqual(["mountain-feels-like", "snow-forecast", "black-ice", "hiking-sunset"]);
  });

  it("겨울 바다낚시 가이드에서 물때표·파고·강수확률 가이드와 전국 물때표·동해안 항구 링크가 우선 노출된다", () => {
    const wf = getGuide("winter-fishing")!;
    const rel = relatedGuidesFor(wf, 5);
    expect(rel[0].slug).toBe("tide-table");
    expect(rel.map((g) => g.slug)).toContain("wave-height");
    expect(rel.map((g) => g.slug)).toContain("rain-probability");
    expect(rel.some((g) => g.slug === "winter-fishing")).toBe(false);

    const hubs = hubLinksForGuide(wf);
    expect(hubs.some((h) => h.href === "/tide")).toBe(true);
    expect(hubs.some((h) => h.href === "/weather/jumunjin-port")).toBe(true);
  });
});
