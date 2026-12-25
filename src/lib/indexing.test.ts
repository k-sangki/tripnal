import { describe, expect, it } from "vitest";
import { GOOGLE_ONLY_NOINDEX, foreignPageIndexed, golfRegionGoogleIndexed, googleGraduated } from "./indexing";

describe("구글 전용 noindex", () => {
  it("구글봇만 noindex, 다른 검색엔진은 색인", () => {
    expect(GOOGLE_ONLY_NOINDEX.index).toBe(true);
    expect(GOOGLE_ONLY_NOINDEX.googleBot.index).toBe(false);
    expect(GOOGLE_ONLY_NOINDEX.googleBot.follow).toBe(true);
  });
  it("산행 길잡이를 마친 산과 골프장만 구글에 보인다", () => {
    expect(googleGraduated("jirisan-cheonwangbong", "hiking")).toBe(true);
    expect(googleGraduated("jeju-cc", "golf")).toBe(true);
    expect(googleGraduated("seoul", "travel")).toBe(false);
    expect(golfRegionGoogleIndexed()).toBe(true);
  });
});

describe("외국어 페이지 색인", () => {
  it("혜택 모음만 색인, 나머지 외국어는 noindex", () => {
    expect(foreignPageIndexed("ja", "/deals")).toBe(true);
    expect(foreignPageIndexed("zh", "/deals")).toBe(true);
    expect(foreignPageIndexed("en", "/deals")).toBe(false);
    expect(foreignPageIndexed("ja", "/")).toBe(false);
    expect(foreignPageIndexed("ja", "/weather/seoul")).toBe(false);
  });
});
