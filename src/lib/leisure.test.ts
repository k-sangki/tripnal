import { describe, expect, it } from "vitest";
import { BASE_METRICS, EXTRA_METRICS, GROUPS, LEISURES, TOP_METRICS, getLeisure, guessLeisure } from "./leisure";

describe("activities", () => {
  it("모든 활동은 지표를 한 번씩만 보여주고, 기본 지표는 접지 않는다", () => {
    for (const l of LEISURES) {
      const all = [...l.rows, ...l.more];
      expect(new Set(all).size).toBe(all.length);
      expect(all.length).toBe(BASE_METRICS.length + EXTRA_METRICS.length);
      for (const k of BASE_METRICS) expect(l.rows).toContain(k);
    }
  });
  it("강수·기온·체감이 맨 위, 그다음 그룹의 주 지표가 주어진 순서대로", () => {
    for (const g of GROUPS) {
      const l = LEISURES.find((x) => x.group === g.id)!;
      const primary = g.primary.filter((k) => !TOP_METRICS.includes(k));
      expect(l.rows.slice(0, 3)).toEqual(TOP_METRICS);
      expect(l.rows.slice(3, 3 + primary.length)).toEqual(primary);
    }
  });
  it("낚시는 파고·물때·풍랑이 강수·기온·체감 바로 아래, 캠핑은 일교차", () => {
    expect(getLeisure("fishing").rows.slice(3, 6)).toEqual(["wave", "tide", "windWave"]);
    expect(getLeisure("camping").rows[3]).toBe("range");
    expect(getLeisure("camping").more).toContain("wave");
  });
  it("강수 확률은 따로 줄을 두지 않고, 구름은 여행에서만 밖에 둔다", () => {
    for (const l of LEISURES) expect([...l.rows, ...l.more]).not.toContain("precipProb");
    expect(getLeisure("travel").rows).toContain("cloud");
    expect(getLeisure("camping").more[0]).toBe("cloud");
  });
  it("예전 사진촬영 링크는 골프, 드라이브·일출은 여행", () => {
    expect(getLeisure("photo").id).toBe("golf");
    expect(getLeisure("drive").id).toBe("travel");
    expect(getLeisure("sunview").id).toBe("travel");
    expect(getLeisure("golf").rows.slice(3, 7)).toEqual(["wind", "gust", "thunder", "visibility"]);
  });
  it("검색한 곳 이름으로 활동을 고른다", () => {
    expect(guessLeisure("아산 CC")).toBe("golf");
    expect(guessLeisure("아산CC")).toBe("golf");
    expect(guessLeisure("레이크사이드컨트리클럽")).toBe("golf");
    expect(guessLeisure("스카이72 골프앤리조트")).toBe("golf");
    expect(guessLeisure("자라섬 오토캠핑장")).toBe("camping");
    expect(guessLeisure("오천항")).toBe("fishing");
    expect(guessLeisure("대진항 방파제")).toBe("fishing");
    expect(guessLeisure("북한산")).toBe("hiking");
    expect(guessLeisure("관악산 연주대")).toBe("travel");
    expect(guessLeisure("서울특별시 강남구")).toBe("travel");
    expect(guessLeisure("부산역")).toBe("travel");
  });
  it("모르는 활동은 여행", () => {
    expect(getLeisure("x").id).toBe("travel");
  });
});
