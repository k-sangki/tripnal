import { describe, expect, it } from "vitest";
import { buildGolfDetailReport, extractRainWindow, isEnhancedGolf } from "./golfAnalysis";
import { getPlace } from "./places";
import type { DayForecast, Forecast, Slot } from "./weather/types";

function makeSlot(hour: number, opts: Partial<Slot> = {}): Slot {
  return {
    time: `2026-12-15T${String(hour).padStart(2, "0")}:00`,
    hour,
    temp: 4,
    feels: 1,
    precip: 0,
    precipProb: 10,
    cloud: 20,
    wind: 3,
    gust: 6,
    windDir: 300,
    code: 0,
    isDay: hour >= 6 && hour < 18,
    snow: 0,
    visibility: 15,
    uv: 2,
    cape: 0,
    wave: null,
    windWave: null,
    tide: null,
    pm10: 25,
    pm25: 12,
    ...opts,
  };
}

function makeForecast(slots: Slot[]): Forecast {
  const day: DayForecast = {
    date: "2026-12-15",
    slots,
    tMin: -2,
    tMax: 8,
    precipSum: slots.reduce((a, s) => a + (s.precip ?? 0), 0),
    precipProbMax: Math.max(...slots.map((s) => s.precipProb ?? 0)),
    windMax: Math.max(...slots.map((s) => s.wind ?? 0)),
    gustMax: Math.max(...slots.map((s) => s.gust ?? 0)),
    code: 3,
    sunrise: "07:38",
    sunset: "17:15",
    tides: [],
    predictability: 70,
  };
  return {
    latitude: 37.9382,
    longitude: 127.3312,
    elevation: 285,
    source: "ECMWF·GFS·ICON",
    generatedAt: "2026-12-14T15:00:00Z",
    days: [day],
  };
}

describe("golfAnalysis", () => {
  it("실험 대상 대표 골프장 4곳을 정확히 판별하고 대조군은 제외한다", () => {
    for (const s of ["philos-cc", "jaeil-cc", "namseoul-cc", "sinan-cc"]) {
      expect(isEnhancedGolf(s), s).toBe(true);
      expect(getPlace(s), `${s} exists`).toBeDefined();
    }
    expect(isEnhancedGolf("yong-in-cc")).toBe(false);
    expect(isEnhancedGolf("cygnus-cc")).toBe(false);
  });

  it("오전/오후/야간 기상, 강수 시작·종료 시각, 인근 골프장 비교를 실제 데이터로 계산한다", () => {
    const place = getPlace("philos-cc")!;
    const selfFc = makeForecast([
      makeSlot(6, { temp: -2, feels: -5, wind: 2.5, gust: 5 }),
      makeSlot(9, { temp: 3, feels: 0, wind: 4, gust: 8, precip: 0.4, precipProb: 55 }),
      makeSlot(12, { temp: 7, feels: 4, wind: 5, gust: 10, precip: 1.2, precipProb: 70 }),
      makeSlot(15, { temp: 6, feels: 3, wind: 4, gust: 8, precip: 0, precipProb: 20 }),
      makeSlot(18, { temp: 1, feels: -2, wind: 2, gust: 4, precip: 0, precipProb: 10 }),
    ]);
    const nearbyFc = makeForecast([
      makeSlot(6, { temp: 0, feels: -2, wind: 2, gust: 4 }),
      makeSlot(9, { temp: 4, feels: 2, wind: 3, gust: 6, precip: 0, precipProb: 15 }),
      makeSlot(12, { temp: 8, feels: 6, wind: 3, gust: 6, precip: 0.3, precipProb: 50 }),
      makeSlot(15, { temp: 7, feels: 5, wind: 2.5, gust: 5, precip: 0, precipProb: 15 }),
    ]);

    const report = buildGolfDetailReport(
      place,
      selfFc,
      [{ place: { slug: "test-cc", name: "인근CC", region: "경기 포천시" }, km: 8.2, forecast: nearbyFc }],
      new Date("2026-12-15T00:00:00Z"),
    );

    expect(report).not.toBeNull();
    expect(report!.periods).toHaveLength(3);
    expect(report!.rainWindow.hasRain).toBe(true);
    expect(report!.rainWindow.startHour).toBe(9);
    expect(report!.rainWindow.endHour).toBe(15);
    expect(report!.localDifferenceReasons.some((r) => r.includes("285m"))).toBe(true);
    expect(report!.localDifferenceReasons.some((r) => r.includes("청계저수지"))).toBe(true);
    expect(report!.nearbyComparison).toHaveLength(1);
    expect(report!.nearbyInsight).toContain("인근CC");
    expect(report!.meta.predictability).toBe(70);
  });

  it("강수가 없을 때 extractRainWindow가 뚜렷한 강수 없음을 반환한다", () => {
    const fc = makeForecast([makeSlot(9, { precip: 0, precipProb: 10 }), makeSlot(12, { precip: 0, precipProb: 20 })]);
    const rw = extractRainWindow(fc.days[0]);
    expect(rw.hasRain).toBe(false);
    expect(rw.startHour).toBeNull();
    expect(rw.summary).toContain("강수 구간 없음");
  });
});
