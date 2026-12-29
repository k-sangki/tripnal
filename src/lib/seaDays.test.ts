import { describe, expect, it } from "vitest";
import { rankSeas, seaDates, seaParts, seaRow, tideCurve, type SeaRow } from "@/lib/seaDays";
import type { DayForecast } from "@/lib/weather/types";

/** 보령 대천항 12/31~1/2 실제 만조·간조 */
const T = (time: string, type: "high" | "low", level: number) => ({ time, type, level });
const day = (date: string, tides: ReturnType<typeof T>[]) =>
  ({ date, sunrise: "07:43", sunset: "17:28", tides, slots: [3, 6, 9, 12, 15, 18].map((hour) => ({ hour, wave: hour === 3 ? 3 : 1 + hour / 100, gust: hour === 18 ? 30 : 12.34, feels: -3 })) }) as unknown as DayForecast;
const days = [
  day("2026-12-31", [T("03:07", "low", -2), T("08:47", "high", 1.4), T("15:15", "low", -1.6), T("21:03", "high", 1.2)]),
  day("2027-01-01", [T("04:00", "low", -1.8), T("09:53", "high", 1.3), T("16:28", "low", -1.7), T("22:06", "high", 1)]),
  day("2027-01-02", [T("05:01", "low", -1.6), T("11:11", "high", 1.3), T("17:53", "low", -1.5), T("23:19", "high", 1)]),
];

describe("바다 하루 요약", () => {
  it("낮 파도·돌풍만 세고, 해 있는 동안의 간조를 고른다", () => {
    expect(seaRow(days, "2027-01-01")).toEqual([1.2, 12.3, ["04:00", "16:28"], ["09:53", "22:06"], "16:28", 3]);
    expect(seaRow(days, "2027-01-02")?.slice(4)).toEqual([null, null]);
    expect(seaRow(days, "2027-02-01")).toBeNull();
  });
  it("날짜 칩은 오늘·내일·연휴·주말", () => {
    expect(seaDates("2026-12-29").map((d) => d.label)).toEqual(["오늘(화)", "내일(수)", "1/1(금) 신정", "1/2(토)", "1/3(일)"]);
  });
});

describe("바다 순서", () => {
  const rows: Record<string, SeaRow> = {
    a: [1.3, 14, [], [], "12:00", 3.2],
    b: [0.8, 16, [], [], "13:00", 0.2],
    c: [null, 9, [], [], null, null],
  };
  const items = [{ slug: "a", name: "가" }, { slug: "b", name: "나" }, { slug: "c", name: "다" }, { slug: "d", name: "라" }];
  const order = (p: "wave" | "calm" | "low") => rankSeas(items, (s) => rows[s] ?? null, p).map((x) => x.item.slug);
  it("값이 없는 곳은 빼고 고른 순서대로", () => {
    expect(order("wave")).toEqual(["b", "a"]);
    expect(order("calm")).toEqual(["c", "a", "b"]);
    expect(order("low")).toEqual(["a"]);
    expect(seaParts(rows.a, "low")).toEqual(["낮 간조 12:00", "물 3.2m 빠짐"]);
    expect(seaParts(rows.c)).toEqual(["돌풍 9m/s"]);
  });
});

describe("물때 곡선", () => {
  it("만조·간조 시각에서 그 높이를 지난다", () => {
    const c = tideCurve(days, "2027-01-01")!;
    expect(c.events).toHaveLength(4);
    for (const e of c.events) expect(c.levelAt(e.at)).toBeCloseTo(e.level, 5);
    const mid = c.levelAt(0);
    expect(mid).toBeGreaterThan(-1.8);
    expect(mid).toBeLessThan(1.2);
  });
  it("예보 첫날·마지막 날도 0시부터 24시까지 이어진다", () => {
    for (const d of ["2026-12-31", "2027-01-02"]) {
      const c = tideCurve(days, d)!;
      expect(Number.isFinite(c.levelAt(0)) && Number.isFinite(c.levelAt(24))).toBe(true);
    }
    expect(tideCurve([day("2027-01-05", [])], "2027-01-05")).toBeNull();
  });
});
