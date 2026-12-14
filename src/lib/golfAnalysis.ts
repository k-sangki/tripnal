/**
 * 대표 골프장 상세 페이지용 데이터 기반 라운드 기상 분석 (P1 PR 4).
 *
 * - 모든 수치는 실제 예보(Forecast), golf-facts.json(OpenStreetMap·Copernicus DEM·NASA POWER),
 *   기상청 ASOS 관측소 좌표, 인근 골프장 예보에서만 산출한다.
 * - 확인되지 않은 골프장 시설·운영 정보·코스 평가는 생성하지 않는다.
 */
import { nearestAsos, type NearestAsos } from "@/lib/asos";
import { golfFacts } from "@/lib/golfIntro";
import type { Place } from "@/lib/places";
import { kstDate, shortDateKo } from "@/lib/time";
import type { DayForecast, Forecast, Slot } from "@/lib/weather/types";

/** 1차 집중 개편 실험 대상 대표 골프장 4곳 (미변경 비교 대조군과 분리 관리) */
export const ENHANCED_GOLF_SLUGS: ReadonlySet<string> = new Set([
  "philos-cc",
  "jaeil-cc",
  "namseoul-cc",
  "sinan-cc",
]);

export function isEnhancedGolf(slug: string): boolean {
  return ENHANCED_GOLF_SLUGS.has(slug);
}

export interface RoundPeriodSummary {
  label: string;
  hoursLabel: string;
  tempRange: string;
  feelsRange: string;
  precipSumMm: number;
  precipProbMax: number | null;
  windMax: number | null;
  gustMax: number | null;
}

export interface RainWindow {
  hasRain: boolean;
  startHour: number | null;
  endHour: number | null;
  totalMm: number;
  maxProb: number | null;
  summary: string;
}

export interface NearbyGolfCompareRow {
  slug: string;
  name: string;
  region: string;
  km: number;
  dayTempRange: string;
  dayFeelsMin: number | null;
  gustMax: number | null;
  precipSumMm: number;
  rainStartHour: number | null;
  rainLabel: string;
}

export interface GolfDetailReport {
  targetDate: string;
  targetDateLabel: string;
  periods: RoundPeriodSummary[];
  rainWindow: RainWindow;
  localDifferenceReasons: string[];
  seasonalNote: string | null;
  nearestAsos: NearestAsos;
  nearbyComparison: NearbyGolfCompareRow[];
  nearbyInsight: string | null;
  meta: {
    source: string;
    elevationM: number | null;
    generatedAtKst: string;
    predictability: number | null;
    stale: boolean;
  };
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function formatKstIso(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  const d = new Date(ms + 9 * 3600_000);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mi = String(d.getUTCMinutes()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd} ${hh}:${mi} KST`;
}

function numRange(vals: (number | null)[]): string {
  const xs = vals.filter((v): v is number => v != null && Number.isFinite(v));
  if (!xs.length) return "-";
  const lo = Math.round(Math.min(...xs));
  const hi = Math.round(Math.max(...xs));
  return lo === hi ? `${lo}°C` : `${lo}~${hi}°C`;
}

function maxNum(vals: (number | null)[]): number | null {
  const xs = vals.filter((v): v is number => v != null && Number.isFinite(v));
  return xs.length ? Math.round(Math.max(...xs) * 10) / 10 : null;
}

function summarizeSlots(label: string, hoursLabel: string, slots: Slot[]): RoundPeriodSummary {
  const precipSumMm = round1(slots.reduce((a, s) => a + (s.precip ?? 0), 0));
  return {
    label,
    hoursLabel,
    tempRange: numRange(slots.map((s) => s.temp)),
    feelsRange: numRange(slots.map((s) => s.feels)),
    precipSumMm,
    precipProbMax: maxNum(slots.map((s) => s.precipProb)),
    windMax: maxNum(slots.map((s) => s.wind)),
    gustMax: maxNum(slots.map((s) => s.gust)),
  };
}

/** 하루 3시간 칸에서 강수 시작·종료 예상 시간대를 추출한다 */
export function extractRainWindow(day: DayForecast): RainWindow {
  const rainy = day.slots.filter((s) => (s.precip ?? 0) >= 0.1 || (s.precipProb ?? 0) >= 40);
  const totalMm = round1(day.slots.reduce((a, s) => a + (s.precip ?? 0), 0));
  const maxProb = maxNum(day.slots.map((s) => s.precipProb));
  if (!rainy.length) {
    return {
      hasRain: false,
      startHour: null,
      endHour: null,
      totalMm,
      maxProb,
      summary: maxProb != null ? `예보상 뚜렷한 강수 구간 없음 (최대 강수확률 ${Math.round(maxProb)}%)` : "예보상 뚜렷한 강수 구간 없음",
    };
  }
  const startHour = rainy[0].hour;
  const endHour = Math.min(24, rainy[rainy.length - 1].hour + 3);
  const probText = maxProb != null ? `, 최대 강수확률 ${Math.round(maxProb)}%` : "";
  return {
    hasRain: true,
    startHour,
    endHour,
    totalMm,
    maxProb,
    summary: `${startHour}시~${endHour}시 무렵 강수 가능성 (누적 ${totalMm}mm${probText})`,
  };
}

/** 라운드 판단 대상일 선정: 오늘 오전~오후 슬롯이 남아 있으면 오늘, 아니면 내일 */
export function pickRoundTargetDay(forecast: Forecast, now = new Date()): DayForecast | null {
  const today = kstDate(now);
  const kstHour = new Date(now.getTime() + 9 * 3600_000).getUTCHours();
  const idx = forecast.days.findIndex((d) => d.date >= today);
  if (idx < 0) return forecast.days[0] ?? null;
  if (forecast.days[idx].date === today && kstHour >= 16 && forecast.days[idx + 1]) {
    return forecast.days[idx + 1];
  }
  return forecast.days[idx];
}

export interface NearbyForecastInput {
  place: Pick<Place, "slug" | "name" | "region">;
  km: number;
  forecast: Forecast;
}

/** 대표 골프장의 데이터 기반 상세 기상 분석 리포트를 생성한다 */
export function buildGolfDetailReport(
  place: Pick<Place, "slug" | "name" | "region" | "lat" | "lon" | "elevation">,
  forecast: Forecast,
  nearbyForecasts: NearbyForecastInput[] = [],
  now = new Date(),
): GolfDetailReport | null {
  const targetDay = pickRoundTargetDay(forecast, now);
  if (!targetDay) return null;

  const facts = golfFacts(place.slug);
  const courseElev = facts?.elev?.[1] ?? forecast.elevation ?? place.elevation ?? null;
  const asos = nearestAsos(place.lat, place.lon, courseElev);

  // 오전(06~11시), 오후(12~17시), 야간(18~21시)
  const morning = targetDay.slots.filter((s) => s.hour >= 6 && s.hour < 12);
  const afternoon = targetDay.slots.filter((s) => s.hour >= 12 && s.hour < 18);
  const evening = targetDay.slots.filter((s) => s.hour >= 18 && s.hour <= 21);
  const periods: RoundPeriodSummary[] = [
    summarizeSlots("오전 라운드", "06~12시", morning),
    summarizeSlots("오후 라운드", "12~18시", afternoon),
    summarizeSlots("야간·해질녘", "18~24시", evening),
  ];

  const rainWindow = extractRainWindow(targetDay);

  // 주변 시내·관측소 예보와 달라지는 지형·고도·물가 근거
  const reasons: string[] = [];
  if (facts?.elev) {
    const [lo, mid, hi] = facts.elev;
    const relief = hi - lo;
    const elevDelta = asos.elevDiffM;
    if (elevDelta != null && Math.abs(elevDelta) >= 40) {
      const tempDiff = round1(Math.abs(elevDelta) * 0.0065);
      const dir = elevDelta > 0 ? "낮아" : "높아";
      reasons.push(
        `코스 중심 고도는 해발 약 ${mid}m(최저 ${lo}m~최고 ${hi}m, 고저차 ${relief}m)로, 가장 가까운 기상청 ${asos.station.name} 관측소(해발 ${Math.round(asos.station.elevation)}m, 거리 ${asos.km}km)보다 ${Math.abs(elevDelta)}m ${elevDelta > 0 ? "높습니다" : "낮습니다"}. 표준 기온감률(100m당 0.65°C) 기준 기온이 약 ${tempDiff}°C ${dir}질 수 있습니다.`,
      );
    } else {
      reasons.push(
        `코스 고도는 해발 ${lo}~${hi}m(중심 약 ${mid}m, 고저차 ${relief}m)이며, 가장 가까운 기상청 ${asos.station.name} 관측소(해발 ${Math.round(asos.station.elevation)}m, ${asos.km}km)와 고도 차이는 크지 않지만 홀별 고저차에 따라 체감 바람이 달라질 수 있습니다.`,
      );
    }
  } else {
    reasons.push(
      `가장 가까운 기상청 공식 관측소는 ${asos.station.name}(거리 ${asos.km}km, 해발 ${Math.round(asos.station.elevation)}m)입니다. 트립날씨는 시·군 대표값이 아니라 골프장 좌표의 0.25° 격자 4점 보간과 지형 고도를 반영합니다.`,
    );
  }

  if (facts?.lakes?.[0]) {
    const lake = facts.lakes[0];
    reasons.push(
      `인근 ${lake.name}(약 ${lake.m < 1000 ? `${Math.round(lake.m)}m` : `${(lake.m / 1000).toFixed(1)}km`}) 등 수변 영향으로 일교차가 큰 날 이른 티업 시간대에 주변 도심보다 복사안개·이슬이 잦을 수 있습니다.`,
    );
  } else if (facts?.rivers?.[0]) {
    const river = facts.rivers[0];
    reasons.push(
      `인근 ${river.name}(약 ${river.m < 1000 ? `${Math.round(river.m)}m` : `${(river.m / 1000).toFixed(1)}km`}) 영향으로 맑고 바람이 약한 새벽·오전에 국지 안개가 끼기 쉽습니다.`,
    );
  }
  if (facts?.coastM != null && facts.coastM <= 5000) {
    reasons.push(
      `해안까지 직선거리 약 ${(facts.coastM / 1000).toFixed(1)}km로 내륙 골프장보다 오후 해풍·돌풍 변화 폭이 클 수 있습니다.`,
    );
  }

  // 계절별 특징 & 현재 달 평년 데이터
  let seasonalNote: string | null = null;
  if (facts?.clim) {
    const mIdx = Number(targetDay.date.slice(5, 7)) - 1;
    const m = mIdx + 1;
    const hi = facts.clim.hi[mIdx];
    const lo = facts.clim.lo[mIdx];
    const rain = facts.clim.rain[mIdx];
    const wind = facts.clim.wind[mIdx];
    const diurnal = round1(hi - lo);
    seasonalNote = `${m}월 평년 기온은 최저 ${lo}°C ~ 최고 ${hi}°C(평균 일교차 ${diurnal}°C), 월 강수량 약 ${rain}mm, 평균 풍속 ${wind}m/s(NASA POWER 2001~2020년 기준)입니다.`;
  }

  // 인근 골프장과의 실제 예보 비교 (같은 날짜 기준)
  const nearbyComparison: NearbyGolfCompareRow[] = [];
  for (const nb of nearbyForecasts) {
    const nbDay = nb.forecast.days.find((d) => d.date === targetDay.date);
    if (!nbDay) continue;
    const daySlots = nbDay.slots.filter((s) => s.hour >= 6 && s.hour < 18);
    const nbRain = extractRainWindow(nbDay);
    const feelsVals = daySlots.map((s) => s.feels).filter((v): v is number => v != null);
    nearbyComparison.push({
      slug: nb.place.slug,
      name: nb.place.name,
      region: nb.place.region,
      km: Math.round(nb.km),
      dayTempRange: numRange(daySlots.map((s) => s.temp)),
      dayFeelsMin: feelsVals.length ? Math.round(Math.min(...feelsVals)) : null,
      gustMax: maxNum(daySlots.map((s) => s.gust)),
      precipSumMm: round1(daySlots.reduce((a, s) => a + (s.precip ?? 0), 0)),
      rainStartHour: nbRain.startHour,
      rainLabel: nbRain.hasRain && nbRain.startHour != null ? `${nbRain.startHour}시~${nbRain.endHour}시` : "뚜렷한 비 없음",
    });
  }

  let nearbyInsight: string | null = null;
  if (nearbyComparison.length > 0) {
    const selfGust = maxNum(targetDay.slots.filter((s) => s.hour >= 6 && s.hour < 18).map((s) => s.gust));
    const notes: string[] = [];
    if (rainWindow.hasRain && rainWindow.startHour != null) {
      const laterOrDry = nearbyComparison.find(
        (n) => n.rainStartHour == null || n.rainStartHour > rainWindow.startHour!,
      );
      if (laterOrDry) {
        notes.push(
          laterOrDry.rainStartHour == null
            ? `인근 ${laterOrDry.name}(${laterOrDry.km}km)은 같은 날 낮 시간대 뚜렷한 강수 예보가 없습니다.`
            : `인근 ${laterOrDry.name}(${laterOrDry.km}km)은 강수 시작이 ${laterOrDry.rainStartHour}시 무렵으로 상대적으로 늦습니다.`,
        );
      }
    }
    if (selfGust != null) {
      const calmer = [...nearbyComparison]
        .filter((n) => n.gustMax != null && selfGust - n.gustMax! >= 1.5)
        .sort((a, b) => (a.gustMax ?? 99) - (b.gustMax ?? 99))[0];
      if (calmer) {
        notes.push(
          `낮 최대 돌풍은 ${place.name} ${selfGust}m/s, 인근 ${calmer.name}(${calmer.km}km) ${calmer.gustMax}m/s로 바람 차이가 예상됩니다.`,
        );
      }
    }
    if (!notes.length) {
      notes.push(`인근 골프장 ${nearbyComparison.length}곳과 같은 날 예보가 대체로 비슷하지만 고도·수변 위치에 따라 체감온도와 돌풍 차이가 날 수 있습니다.`);
    }
    nearbyInsight = notes.join(" ");
  }

  return {
    targetDate: targetDay.date,
    targetDateLabel: shortDateKo(targetDay.date),
    periods,
    rainWindow,
    localDifferenceReasons: reasons,
    seasonalNote,
    nearestAsos: asos,
    nearbyComparison,
    nearbyInsight,
    meta: {
      source: forecast.source,
      elevationM: forecast.elevation != null ? Math.round(forecast.elevation) : null,
      generatedAtKst: formatKstIso(forecast.generatedAt),
      predictability: targetDay.predictability ?? null,
      stale: Boolean(forecast.stale),
    },
  };
}
