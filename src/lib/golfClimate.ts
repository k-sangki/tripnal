import CLIMATE from "@/data/golf-climate.json";
import FACTS from "@/data/golf-facts.json";
import { nearestAsos } from "@/lib/asos";
import { wearFor } from "@/lib/teeTime";

/**
 * 골프장 "달마다 라운딩 날씨 (평년)" (SK 2026-12-30 시안, 검색 많은 8곳 먼저).
 * 자료: 가장 가까운 기상청 관측소의 2016~2025년 시간자료 (collector/golf_climate.py). 기온·체감은 코스 가운데 높이로 맞춘다.
 */
export const GOLF_MONTH_SLUGS: ReadonlySet<string> = new Set([
  "philos-cc",
  "jaeil-cc",
  "namseoul-cc",
  "sinan-cc",
  "namyangju-cc",
  "namyeoju-gc",
  "iseuteu-valley-cc",
  "pristine-valley-golf-course",
]);

interface StationClimate {
  /** 달(0~11) → 1·2·3부 → [기온, 체감, 바람 m/s] */
  parts: number[][][];
  /** 땅이 언 아침 % */
  frost: number[];
  /** 안개 낀 아침 % */
  fog: number[];
}
const STATIONS = CLIMATE.stations as Record<string, StationClimate>;

export interface GolfMonth {
  parts: { temp: number; feels: number; wind: number }[];
  frost: number;
  fog: number;
  wear: string[];
}
export interface GolfMonthsData {
  station: string;
  km: number;
  years: string;
  months: GolfMonth[];
}

const round = (x: number) => Math.round(x) || 0; // -0 → 0

/** 아침(1부)과 낮(2부) 체감에 맞는 옷. 같으면 한 줄 */
function wearLines(morning: number, noon: number): string[] {
  const [a, b] = [wearFor(morning), wearFor(noon)];
  return a.title === b.title ? [`${a.icon} ${a.title}`] : [`${a.icon} 1부 ${a.title}`, `${b.icon} 2부 ${b.title}`];
}

export function golfMonths(p: { slug: string; lat: number; lon: number }): GolfMonthsData | null {
  if (!GOLF_MONTH_SLUGS.has(p.slug)) return null;
  const elev = (FACTS as unknown as Record<string, { elev?: number[] | null }>)[p.slug]?.elev?.[1];
  const near = nearestAsos(p.lat, p.lon, elev);
  const c = STATIONS[near.station.id];
  if (!c) return null;
  const down = ((near.elevDiffM ?? 0) * 6.5) / 1000;
  return {
    station: near.station.name,
    km: Math.round(near.km),
    years: CLIMATE.years.join("~"),
    months: c.parts.map((parts, i) => {
      const rows = parts.map(([t, f, w]) => ({ temp: round(t - down), feels: round(f - down), wind: w }));
      return { parts: rows, frost: c.frost[i], fog: c.fog[i], wear: wearLines(parts[0][1] - down, parts[1][1] - down) };
    }),
  };
}
