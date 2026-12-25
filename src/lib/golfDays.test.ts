import { describe, expect, it } from "vitest";
import { matchCourse, passes, sliceDays, type GolfDaysData, type GolfPartRow } from "./golfDays";

const sunny: GolfPartRow = [1, 0, 10, 6, 3, 9];
const rainy: GolfPartRow = [63, 4.2, 90, 12, 5, 8];
const cold: GolfPartRow = [0, 0, 0, 3, -6, 2];

describe("golfDays", () => {
  it("칩 기준은 판정 카드 문턱과 같다", () => {
    expect(passes(sunny, "dry")).toBe(true);
    expect(passes(rainy, "dry")).toBe(false);
    expect(passes([1, 0.5, 70, 5, 3, 9], "dry")).toBe(false);
    expect(passes([95, 0, 10, 5, 3, 9], "dry")).toBe(false);
    expect(passes(rainy, "calm")).toBe(false);
    expect(passes(sunny, "mild")).toBe(true);
    expect(passes(cold, "mild")).toBe(false);
    expect(passes([0, 0, 0, 3, 25, 31], "mild")).toBe(false);
    expect(passes([3, 0, 0, 3, 5, 9], "clear")).toBe(false);
  });

  it("기간 중 하루·한 부라도 맞으면 그 날·부를 돌려준다", () => {
    const rows = [
      [rainy, sunny, null],
      [rainy, rainy, rainy],
    ];
    const dates = ["2026-12-26", "2026-12-27"];
    expect(matchCourse(rows, dates, [], null)).toBeNull();
    expect(matchCourse(rows, dates, ["dry"], null)).toEqual([{ date: "2026-12-26", parts: [1] }]);
    expect(matchCourse(rows, dates, ["dry"], 0)).toEqual([]);
    expect(matchCourse(undefined, dates, ["dry"], null)).toEqual([]);
  });

  it("고른 기간만 잘라 낸다", () => {
    const data: GolfDaysData = { generated: "x", dates: ["2026-12-25", "2026-12-26", "2026-12-27"], courses: { a: [[sunny, null, null], [rainy, null, null], [cold, null, null]] } };
    const s = sliceDays(data, "2026-12-26", "2026-12-27");
    expect(s.dates).toEqual(["2026-12-26", "2026-12-27"]);
    expect(s.courses.a[0][0]).toEqual(rainy);
  });
});
