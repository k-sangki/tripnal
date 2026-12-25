import { describe, expect, it } from "vitest";
import { dayChip, isSnow, rankByWeather, rankSky, weekendDays } from "@/lib/hubRank";

const day = { code: 1, rain: 0, prob: 0, gust: 4, tMin: 12, tMax: 20, wave: null };
const item = (name: string, o = {}) => ({ slug: name, name, region: "경기", day: { ...day, ...o } });

describe("hubRank", () => {
  it("다가오는 토·일, 일요일이면 오늘과 다음 주말", () => {
    expect(weekendDays("2026-12-25")).toEqual(["2026-12-26", "2026-12-27"]);
    expect(weekendDays("2026-12-26")).toEqual(["2026-12-26", "2026-12-27"]);
    expect(weekendDays("2026-12-27")).toEqual(["2026-12-27", "2027-01-02", "2027-01-03"]);
    expect(dayChip("2026-12-27")).toBe("27 일");
    expect(dayChip("2027-01-02", "2026-12-25")).toBe("1/2 토");
  });
  it("영하권 강수는 눈, 확률이 높고 양이 있으면 비·눈 그림", () => {
    const cold = { ...day, tMax: -3, rain: 0.4, prob: 79 };
    expect([isSnow(cold), rankSky(cold)]).toEqual([true, 71]);
    expect(rankSky({ ...day, rain: 2, prob: 80 })).toBe(61);
    expect(rankSky({ ...day, rain: 0, prob: 80 })).toBe(1);
  });
  it("비·돌풍이 덜한 곳이 앞, 같으면 이름 순", () => {
    const list = [item("비", { rain: 12, prob: 90, code: 63 }), item("나"), item("바람", { gust: 14 }), item("가")];
    const names = rankByWeather(list, "golf", "golf").map((x) => x.name);
    expect(names.slice(0, 2)).toEqual(["가", "나"]);
    expect(names.at(-1)).toBe("비");
  });
});
