import type { DayForecast } from "@/lib/weather/types";
import { GOLF_PARTS } from "@/lib/verdict";

/**
 * 전국 골프장 보기(/golf) 날씨 필터용 자료.
 * 수집 작업(collector/golf_days.py)이 골프장마다 16일 × 1·2·3부 요약을 R2 golf/days.json에 올리고,
 * /api/golf-days가 고른 기간만 잘라 돌려준다.
 *
 * 부 하나 = [날씨 코드(가장 나쁜 것), 강수 합 mm, 강수확률 최대 %, 돌풍 최대 m/s, 최저 °C, 최고 °C]
 */
export type GolfPartRow = [code: number | null, rain: number, prob: number | null, gust: number | null, tMin: number | null, tMax: number | null];

export interface GolfDaysData {
  generated: string;
  dates: string[];
  /** slug → 날짜 순서대로 [1부, 2부, 3부] (자료 없는 부는 null) */
  courses: Record<string, (GolfPartRow | null)[][]>;
}

const nums = (xs: (number | null)[]) => xs.filter((x): x is number => x != null);
const round1 = (x: number) => Math.round(x * 10) / 10;

/** 하루 예보를 1·2·3부 요약으로 (src/lib/verdict.ts golfParts와 같은 기준) */
export function partRows(d: DayForecast): (GolfPartRow | null)[] {
  return GOLF_PARTS.map((p) => {
    const ss = d.slots.filter((s) => s.hour >= p.from && s.hour < p.to);
    if (!ss.length) return null;
    const codes = nums(ss.map((s) => s.code));
    const temps = nums(ss.map((s) => s.temp));
    const gusts = nums(ss.map((s) => s.gust));
    const probs = nums(ss.map((s) => s.precipProb));
    return [
      codes.length ? Math.max(...codes) : null,
      round1(ss.reduce((a, s) => a + (s.precip ?? 0), 0)),
      probs.length ? Math.max(...probs) : null,
      gusts.length ? Math.round(Math.max(...gusts)) : null,
      temps.length ? Math.round(Math.min(...temps)) : null,
      temps.length ? Math.round(Math.max(...temps)) : null,
    ];
  });
}

export type GolfWeatherFilter = "dry" | "calm" | "mild" | "clear";

/**
 * 날씨 필터 기준. 판정 카드(verdict.ts judge, 골프)의 "괜찮아요" 선과 같게 맞춘다.
 * - 비 안 옴: 강수 1mm 미만, 강수확률 60% 미만, 뇌우 아님
 * - 바람 약함: 돌풍 10m/s 미만
 * - 춥지·덥지 않음: 그 시간대 최고 5°C 이상, 31°C 미만
 * - 맑음: 맑음·구름 조금 (흐림·안개·비·눈 아님)
 */
export const GOLF_WEATHER_FILTERS: { id: GolfWeatherFilter; label: string; hint: string }[] = [
  { id: "dry", label: "☔ 비 안 옴", hint: "강수 1mm 미만·확률 60% 미만" },
  { id: "calm", label: "💨 바람 약함", hint: "돌풍 10m/s 미만" },
  { id: "mild", label: "🌡️ 춥지·덥지 않음", hint: "기온 5~30°C" },
  { id: "clear", label: "☀️ 맑음", hint: "맑음·구름 조금" },
];

export function passes(row: GolfPartRow, f: GolfWeatherFilter): boolean {
  const [code, rain, prob, gust, , tMax] = row;
  switch (f) {
    case "dry":
      return rain < 1 && (prob ?? 0) < 60 && !(code != null && code >= 95);
    case "calm":
      return gust == null || gust < 10;
    case "mild":
      return tMax != null && tMax >= 5 && tMax < 31;
    case "clear":
      return code != null && code <= 2;
  }
}

/** 0=1부, 1=2부, 2=3부. null이면 아무 부나 */
export type GolfPartPick = 0 | 1 | 2 | null;

export interface GolfMatch {
  date: string;
  /** 조건에 맞는 부 (0~2) */
  parts: number[];
}

/**
 * 고른 기간 안에서 조건을 모두 만족하는 날·부. 하루라도 맞으면 그 골프장을 보여 준다.
 * filters가 비어 있으면 null (필터 안 씀).
 */
export function matchCourse(
  rows: (GolfPartRow | null)[][] | undefined,
  dates: string[],
  filters: GolfWeatherFilter[],
  part: GolfPartPick,
): GolfMatch[] | null {
  if (!filters.length && part == null) return null;
  if (!rows) return [];
  const out: GolfMatch[] = [];
  rows.forEach((day, i) => {
    const parts = day
      .map((row, p) => (row && (part == null || part === p) && filters.every((f) => passes(row, f)) ? p : -1))
      .filter((p) => p >= 0);
    if (parts.length && dates[i]) out.push({ date: dates[i], parts });
  });
  return out;
}

/** 고른 기간(from~to)만 남긴다 */
export function sliceDays(data: GolfDaysData, from: string, to: string): GolfDaysData {
  const idx = data.dates.map((d, i) => (d >= from && d <= to ? i : -1)).filter((i) => i >= 0);
  const courses: GolfDaysData["courses"] = {};
  for (const [slug, rows] of Object.entries(data.courses)) courses[slug] = idx.map((i) => rows[i] ?? [null, null, null]);
  return { generated: data.generated, dates: idx.map((i) => data.dates[i]), courses };
}
