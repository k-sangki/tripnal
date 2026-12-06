import { describe, expect, it } from "vitest";
import { GOOGLE_ONLY_NOINDEX, googleGraduated } from "./indexing";

describe("구글 전용 noindex", () => {
  it("구글봇만 noindex, 다른 검색엔진은 색인", () => {
    expect(GOOGLE_ONLY_NOINDEX.index).toBe(true);
    expect(GOOGLE_ONLY_NOINDEX.googleBot.index).toBe(false);
    expect(GOOGLE_ONLY_NOINDEX.googleBot.follow).toBe(true);
  });
  it("산행 길잡이를 마친 산만 구글에 보인다", () => {
    expect(googleGraduated("jirisan-cheonwangbong")).toBe(true);
    expect(googleGraduated("jeju-cc")).toBe(false);
    expect(googleGraduated("seoul")).toBe(false);
  });
});
