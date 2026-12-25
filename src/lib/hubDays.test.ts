import { describe, expect, it } from "vitest";
import { rowDay, toHubDays } from "@/lib/hubDays";

const d = (date: string, o = {}) => ({ date, tMin: -3.4, tMax: 5.6, rain: 0.26, prob: 40, gust: 9.6, code: 3, ...o });

describe("toHubDays", () => {
  it("고른 기간만 남기고 없는 날은 null", () => {
    const r = toHubDays("t", { a: [d("2026-12-25"), d("2026-12-26"), d("2026-12-27")], b: [d("2026-12-27")] }, "2026-12-26", "2026-12-27");
    expect(r.dates).toEqual(["2026-12-26", "2026-12-27"]);
    expect(r.places.a[0]).toEqual([3, 0.3, 40, 10, -3, 6]);
    expect(r.places.b[0]).toBeNull();
    expect(rowDay(r.places.a[0]!)).toMatchObject({ code: 3, rain: 0.3, tMin: -3, tMax: 6 });
  });
  it("필요한 장소만", () => {
    expect(Object.keys(toHubDays("t", { a: [d("2026-12-26")], b: [d("2026-12-26")] }, "2026-12-26", "2026-12-26", (s) => s === "a").places)).toEqual(["a"]);
  });
});
