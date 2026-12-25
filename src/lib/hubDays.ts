import type { GolfPartRow } from "@/lib/golfDays";
import type { VerdictDay } from "@/lib/verdict";
import type { DayForecast } from "@/lib/weather/types";

/**
 * 등산홈·해외홈 날씨 순위용 하루 요약 (/api/hub-days).
 * 하루 = 골프 1·2·3부 요약과 같은 모양 [날씨 코드, 강수 합 mm, 강수확률 최대 %, 돌풍 최대 m/s, 최저 °C, 최고 °C]
 * - hiking: collector/weekend.py의 weekend/days.json (정상 고도로 보정한 기온)
 * - overseas: collector/overseas_days.py의 overseas/days.json (현지 날짜)
 */
export type HubKind = "hiking" | "overseas";
export type DayRow = GolfPartRow;

export interface HubDaysData {
  generated: string;
  dates: string[];
  /** slug → 날짜 순서대로 (자료 없는 날은 null) */
  places: Record<string, (DayRow | null)[]>;
}

export const HUB_KINDS: readonly HubKind[] = ["hiking", "overseas"];

const round = (x: number | null | undefined) => (x == null ? null : Math.round(x));

interface DaySummary {
  date: string;
  tMin: number | null;
  tMax: number | null;
  rain: number | null;
  prob: number | null;
  gust: number | null;
  code: number | null;
}

/** 장소별 하루 요약 목록을 고른 기간(from~to)의 표로 */
export function toHubDays(generated: string, places: Record<string, DaySummary[]>, from: string, to: string, keep: (slug: string) => boolean = () => true): HubDaysData {
  const slugs = Object.keys(places).filter(keep);
  const dates = [...new Set(slugs.flatMap((s) => places[s].map((d) => d.date)))].filter((d) => d >= from && d <= to).sort();
  const out: HubDaysData["places"] = {};
  for (const s of slugs) {
    const by = new Map(places[s].map((d) => [d.date, d]));
    out[s] = dates.map((date) => {
      const d = by.get(date);
      return d ? [d.code, Math.round((d.rain ?? 0) * 10) / 10, round(d.prob), round(d.gust), round(d.tMin), round(d.tMax)] : null;
    });
  }
  return { generated, dates, places: out };
}

/** 예보 하나를 하루 요약으로 (R2가 없는 개발 환경) */
export const daySummaries = (days: DayForecast[]): DaySummary[] =>
  days.map((d) => ({ date: d.date, tMin: d.tMin, tMax: d.tMax, rain: d.precipSum, prob: d.precipProbMax, gust: d.gustMax, code: d.code }));

export const rowDay = ([code, rain, prob, gust, tMin, tMax]: DayRow): VerdictDay => ({ code, rain, prob, gust, tMin, tMax, wave: null });
