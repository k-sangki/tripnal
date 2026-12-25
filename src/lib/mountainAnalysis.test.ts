import { describe, expect, it } from "vitest";
import { buildMountainDetailReport, isEnhancedMountain } from "./mountainAnalysis";
import { getPlace } from "./places";
import type { DayForecast, Forecast, Slot } from "./weather/types";

function makeSlot(hour: number, opts: Partial<Slot> = {}): Slot {
  return {
    time: `2026-12-15T${String(hour).padStart(2, "0")}:00`,
    hour,
    temp: -6,
    feels: -12,
    precip: 0.4,
    precipProb: 50,
    cloud: 60,
    wind: 7,
    gust: 14,
    windDir: 310,
    code: 71,
    isDay: hour >= 6 && hour < 18,
    snow: 0.5,
    visibility: 1.8,
    uv: 1,
    cape: 0,
    wave: null,
    windWave: null,
    tide: null,
    pm10: 15,
    pm25: 8,
    ...opts,
  };
}

function makeForecast(slots: Slot[], elevation = 1563): Forecast {
  const day: DayForecast = {
    date: "2026-12-15",
    slots,
    tMin: -10,
    tMax: -3,
    precipSum: slots.reduce((a, s) => a + (s.precip ?? 0), 0),
    precipProbMax: 60,
    windMax: 9,
    gustMax: 16,
    code: 71,
    sunrise: "07:32",
    sunset: "17:09",
    tides: [],
    predictability: 60,
  };
  return {
    latitude: 37.7948,
    longitude: 128.5434,
    elevation,
    source: "ECMWF·GFS·ICON",
    generatedAt: "2026-12-14T15:00:00Z",
    days: [day],
  };
}

describe("mountainAnalysis", () => {
  it("실험 대상 대표 산 3곳을 정확히 판별하고 대조군은 제외한다", () => {
    for (const s of ["odaesan-birobong", "bukhansan-baegundae", "seoraksan-daecheongbong"]) {
      expect(isEnhancedMountain(s), s).toBe(true);
      expect(getPlace(s), `${s} exists`).toBeDefined();
    }
    expect(isEnhancedMountain("taebaeksan")).toBe(false);
    expect(isEnhancedMountain("chiaksan-birobong")).toBe(false);
  });

  it("오대산 비로봉 고도 보정 차이, 일출·하산 체감온도, 적설·결빙·가시거리, 인근 산 비교를 산출한다", () => {
    const place = getPlace("odaesan-birobong")!;
    const fc = makeForecast([
      makeSlot(6, { temp: -10, feels: -17, wind: 8, gust: 15, snow: 0.6, visibility: 1.5 }),
      makeSlot(9, { temp: -7, feels: -13, wind: 7, gust: 14, snow: 0.4, visibility: 2.5 }),
      makeSlot(12, { temp: -4, feels: -10, wind: 6, gust: 12, snow: 0, visibility: 8 }),
      makeSlot(15, { temp: -5, feels: -11, wind: 7, gust: 13, snow: 0, visibility: 6 }),
      makeSlot(18, { temp: -8, feels: -14, wind: 8, gust: 15, snow: 0, visibility: 5 }),
    ]);
    const nb = getPlace("seoraksan-daecheongbong")!;
    const nbFc = makeForecast([makeSlot(9, { feels: -16, gust: 18, snow: 1.2 })], 1708);

    const report = buildMountainDetailReport(
      place,
      fc,
      [{ place: nb, km: 36.8, forecast: nbFc }],
      new Date("2026-12-15T00:00:00Z"),
    );

    expect(report).not.toBeNull();
    expect(report!.summitElevM).toBe(1563);
    expect(report!.lapseDiffC).toBeCloseTo(4.3, 1);
    expect(report!.sunriseFeelsC).toBe(-17);
    expect(report!.descentFeelsC).toBe(-11);
    expect(report!.summitSlots).toHaveLength(5);
    expect(report!.hazardSummary.snowSumCm).toBe(1);
    expect(report!.hazardSummary.minVisibilityKm).toBe(1.5);
    expect(report!.hazardSummary.iceNote).toContain("결빙");
    expect(report!.hazardSummary.fogNote).toContain("운무");
    expect(report!.nearestAsos.station.name).toBe("대관령");
    expect(report!.nearbyComparison).toHaveLength(1);
  });
});
