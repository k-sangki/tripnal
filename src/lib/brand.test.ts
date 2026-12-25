import { describe, expect, it } from "vitest";
import { DESCRIPTION_MAX, HOME_DESCRIPTION, homeDescription } from "@/lib/brand";

describe("homeDescription", () => {
  it("기본 설명은 80자 이내", () => {
    expect(HOME_DESCRIPTION.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
    expect(homeDescription(null)).toBe(HOME_DESCRIPTION);
  });
  it("길면 뒤쪽 장소부터 빼서 80자 이내", () => {
    const d = homeDescription({ range: "12/26~12/27", items: ["캠핑장 지리산 내원사 자동차야영장", "산 사량도 지리산", "바다낚시 소매물도"] });
    expect(d.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
    expect(d).toContain("캠핑장 지리산 내원사 자동차야영장!");
  });
  it("짧으면 모두 넣는다", () => {
    const d = homeDescription({ range: "1/2~1/3", items: ["캠핑장 A", "산 B", "바다낚시 C"] });
    expect(d).toContain("캠핑장 A·산 B·바다낚시 C!");
  });
  it("한 곳도 안 들어가면 기본 설명", () => {
    expect(homeDescription({ range: "1/2~1/3", items: ["가".repeat(60)] })).toBe(HOME_DESCRIPTION);
  });
});
