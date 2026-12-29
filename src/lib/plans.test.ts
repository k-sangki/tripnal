import { describe, expect, it } from "vitest";
import { NEW_VISIT_MS, planChange, planNormal, plansOf, planWeather, planWhen, seeNow, spotsUrl } from "@/lib/plans";
import { savedSeas } from "@/lib/seas";
import { addDays } from "@/lib/time";
import type { DayForecast } from "@/lib/weather/types";

const mockDays = (from: string, n: number) =>
  Array.from({ length: n }, (_, i) => addDays(from, i)).map((date) => ({
    date,
    sunrise: "07:39",
    sunset: "17:26",
    tMin: -5,
    tMax: 3,
    precipSum: 0,
    precipProbMax: 10,
    gustMax: 9,
    code: 1,
    tides: [],
    slots: [0, 3, 6, 9, 12, 15, 18, 21].map((hour) => ({ time: `${date}T${String(hour).padStart(2, "0")}:00`, hour, temp: 0, feels: -4, precip: 0, precipProb: 10, cloud: 10, wind: 3, gust: 9, code: 1, isDay: true, snow: 0, visibility: 20, dew: -9, wave: 0.8 })),
  })) as unknown as DayForecast[];

const today = "2026-12-29";
const stores = {
  rounds: [{ slug: "philos-cc", name: "필로스CC", tee: "2027-01-02T08:00" }],
  hikes: [{ slug: "deogyusan", name: "덕유산 향적봉", date: "2027-01-02" }],
  stays: [{ slug: "jaraseom", name: "자라섬", night: "2027-01-09" }],
  trips: [{ slug: "osaka", name: "오사카", from: "2026-12-28", to: "2026-12-31" }],
  seas: [{ slug: "boryeong", name: "보령 대천항" }, { slug: "sokcho", name: "속초항", date: "2026-12-30" }],
};

describe("다가오는 일정", () => {
  it("가까운 순으로 모으고, 날짜 없는 바다는 뺀다", () => {
    const plans = plansOf(stores);
    expect(plans.map((p) => p.kind)).toEqual(["trip", "sea", "hike", "golf", "camp"]);
    expect(plans.map((p) => planWhen(p, today)[0])).toEqual(["여행", "D-1", "D-4", "D-4", "D-11"]);
    expect(spotsUrl(plans)).toBe("/api/plan-spots?s=deogyusan,jaraseom,philos-cc,sokcho&t=osaka");
  });

  it("종류마다 그 시간 날씨를 만든다", () => {
    const days = mockDays(today, 16);
    const at = { lat: 37, lon: 127 };
    for (const p of plansOf(stores)) {
      const w = planWeather(p, days, at, today);
      expect(w, p.kind).not.toBeNull();
      expect(w!.parts.length).toBeGreaterThan(1);
      expect(Object.keys(w!.values).length).toBeGreaterThan(0);
    }
  });

  it("예보 밖 여행은 날짜와 평년값", () => {
    const [p] = plansOf({ rounds: [], hikes: [], stays: [], seas: [], trips: [{ slug: "osaka", name: "오사카", from: "2027-03-01", to: "2027-03-03" }] });
    expect(planWeather(p, mockDays(today, 16), { lat: 0, lon: 0 }, today)).toBeNull();
    expect(planNormal(p, Array.from({ length: 12 }, () => [13, 4, 9] as const))).toHaveLength(3);
    expect(planNormal(p, undefined)).toHaveLength(1);
  });

  it("눈에 띄게 달라진 숫자 하나만", () => {
    const w = { parts: [], snow: true, values: { feels: -16, gust: 11, prob: 40 } };
    expect(planChange({ feels: -15, gust: 8, prob: 30 }, w)).toBe("돌풍 8 → 11m/s");
    expect(planChange({ feels: -15, gust: 8, prob: 0 }, w)).toBe("눈 0 → 40%");
    expect(planChange({ feels: -15, gust: 10, prob: 30 }, w)).toBeNull();
    expect(planChange({ wave: 0.8 }, { parts: [], snow: false, values: { wave: 1.3 } })).toBe("파도 0.8 → 1.3m");
    expect(planChange({}, w)).toBeNull();
  });

  it("한 시간 안에 다시 봐도 지난 방문 값과 견준다", () => {
    const first = seeNow(undefined, { gust: 8 }, 0);
    const later = seeNow(first, { gust: 11 }, NEW_VISIT_MS + 1);
    expect(later.base).toEqual({ gust: 8 });
    const again = seeNow(later, { gust: 11 }, NEW_VISIT_MS + 60_000);
    expect(again.base).toEqual({ gust: 8 });
    expect(seeNow(again, { gust: 11 }, 3 * NEW_VISIT_MS).base).toEqual({ gust: 11 });
  });
});

describe("내 바다", () => {
  it("지난 날짜는 지우고 곳은 남긴다", () => {
    const raw = JSON.stringify([{ slug: "a", name: "가", date: "2026-12-01" }, { slug: "b", name: "나", date: "2027-01-02" }, { slug: "c", name: "다" }, { slug: "X!", name: "라" }]);
    expect(savedSeas(raw, today)).toEqual([{ slug: "b", name: "나", date: "2027-01-02" }, { slug: "a", name: "가" }, { slug: "c", name: "다" }]);
    expect(savedSeas("엉망", today)).toEqual([]);
  });
});
