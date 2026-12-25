/**
 * 대표 산 상세 페이지용 데이터 기반 정상 기상 분석 (P1 PR 5).
 *
 * - 기존 MountainGuideCard(코스·계절·월별 평년·교통·대피소)와 겹치지 않도록
 *   실시간 예보 기반 들머리·정상 기온차, 일출·하산 체감온도, 시간대별 정상 풍속·돌풍,
 *   적설·결빙·안개(가시거리) 실제 수치, 인근 산 비교, 공식 관측소·통제 확인 경로를 제공한다.
 * - 안전 표현 원칙: 날씨 데이터만으로 산행이 안전하다고 확정하지 않으며,
 *   반드시 기상청 특보 및 국립공원 탐방로 통제 공식 안내를 확인하도록 안내한다.
 */
import { nearestAsos, type NearestAsos } from "@/lib/asos";
import type { Place } from "@/lib/places";
import { kstDate, shortDateKo } from "@/lib/time";
import type { DayForecast, Forecast, Slot } from "@/lib/weather/types";

export interface MountainMetaSpec {
  /** 대표 들머리 이름 */
  trailheadName: string;
  /** 대표 들머리 대략 해발고도(m) */
  trailheadElevM: number;
  /** 해당 산의 지형적 예보 해석 주의점 */
  topoCaveat: string;
  /** 공식 국립공원 안내 이름 */
  parkName: string;
  /** 국립공원공단 공식 안내 주소 */
  parkUrl: string;
}

/** 1차 집중 개편 실험 대상 대표 산 3곳 (미변경 비교 대조군: taebaeksan, chiaksan-birobong) */
export const ENHANCED_MOUNTAIN_SPECS: Readonly<Record<string, MountainMetaSpec>> = {
  "odaesan-birobong": {
    trailheadName: "상원사 탐방지원센터",
    trailheadElevM: 900,
    topoCaveat:
      "오대산은 백두대간 동쪽 사면에 걸쳐 있어 동풍이 유입될 때 평창·진부 평지 예보보다 정상·적멸보궁 일대에 지형성 강설과 짙은 운무가 더 강하게 나타날 수 있습니다. 바람은 고도 보정이 되지 않아 탁 트인 비로봉 정상에서는 예보보다 돌풍이 더 셀 수 있습니다.",
    parkName: "오대산국립공원 공식 안내",
    parkUrl: "https://www.knps.or.kr/front/portal/visit/visitCourseMain.do?parkId=120800&menuNo=7020092",
  },
  "bukhansan-baegundae": {
    trailheadName: "우이동·북한산성 입구",
    trailheadElevM: 150,
    topoCaveat:
      "백운대 정상(해발 836m)은 수목이 없는 노출 화강암 봉우리여서 서울 도심(약 86m)보다 바람을 정면으로 받습니다. 기온이 0°C 안팎인 날에도 쇠줄 구간과 암반 그늘에 결빙이 남기 쉬우며, 여름철 국지 소나기·낙뢰 시 암릉은 매우 위험합니다.",
    parkName: "북한산국립공원 공식 안내",
    parkUrl: "https://www.knps.or.kr/front/portal/visit/visitCourseMain.do?parkId=121500&menuNo=7020092",
  },
  "seoraksan-daecheongbong": {
    trailheadName: "남설악 오색 탐방지원센터",
    trailheadElevM: 390,
    topoCaveat:
      "설악산 대청봉(해발 1,708m)은 동해와 가까워 영동 동풍·북동풍이 불면 속초 평지에서는 비가 와도 능선·정상에는 폭설·상고대·강풍이 집중될 수 있습니다. 모델 격자(0.25°)는 능선 지형 강풍을 과소평가하는 경향이 있어 실제 체감온도는 표보다 더 낮을 수 있습니다.",
    parkName: "설악산국립공원 공식 안내",
    parkUrl: "https://www.knps.or.kr/front/portal/visit/visitCourseMain.do?parkId=120400&menuNo=7020092",
  },
};

export function isEnhancedMountain(slug: string): boolean {
  return slug in ENHANCED_MOUNTAIN_SPECS;
}

export interface SummitSlotRow {
  label: string;
  hourLabel: string;
  temp: number | null;
  feels: number | null;
  wind: number | null;
  gust: number | null;
  snowCm: number | null;
  visibilityKm: number | null;
}

export interface NearbyMountainCompareRow {
  slug: string;
  name: string;
  elevationM: number | null;
  km: number;
  dayFeelsMin: number | null;
  gustMax: number | null;
  snowSumCm: number;
}

export interface MountainDetailReport {
  targetDate: string;
  targetDateLabel: string;
  summitElevM: number;
  trailheadName: string;
  trailheadElevM: number;
  /** 표준 기온감률(0.65°C/100m) 기준 들머리 대비 정상 기온 차(°C) */
  lapseDiffC: number;
  sunriseTime: string | null;
  sunsetTime: string | null;
  sunriseFeelsC: number | null;
  descentHourLabel: string;
  descentFeelsC: number | null;
  summitSlots: SummitSlotRow[];
  hazardSummary: {
    snowSumCm: number;
    subZeroHours: number;
    minVisibilityKm: number | null;
    iceNote: string;
    fogNote: string;
  };
  topoCaveat: string;
  nearestAsos: NearestAsos;
  parkName: string;
  parkUrl: string;
  nearbyComparison: NearbyMountainCompareRow[];
  meta: {
    source: string;
    generatedAtKst: string;
    predictability: number | null;
    stale: boolean;
  };
}

const LAPSE_PER_100M = 0.65;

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

function slotAt(day: DayForecast, targetHour: number): Slot | undefined {
  return day.slots.reduce<Slot | undefined>((best, s) => {
    if (!best) return s;
    return Math.abs(s.hour - targetHour) < Math.abs(best.hour - targetHour) ? s : best;
  }, undefined);
}

export interface NearbyMountainForecastInput {
  place: Pick<Place, "slug" | "name" | "elevation">;
  km: number;
  forecast: Forecast;
}

export function buildMountainDetailReport(
  place: Pick<Place, "slug" | "name" | "lat" | "lon" | "elevation">,
  forecast: Forecast,
  nearbyForecasts: NearbyMountainForecastInput[] = [],
  now = new Date(),
): MountainDetailReport | null {
  const spec = ENHANCED_MOUNTAIN_SPECS[place.slug];
  if (!spec || !place.elevation) return null;

  const today = kstDate(now);
  const kstHour = new Date(now.getTime() + 9 * 3600_000).getUTCHours();
  const idx = forecast.days.findIndex((d) => d.date >= today);
  const targetDay =
    idx < 0
      ? forecast.days[0]
      : forecast.days[idx].date === today && kstHour >= 15 && forecast.days[idx + 1]
        ? forecast.days[idx + 1]
        : forecast.days[idx];
  if (!targetDay) return null;

  const summitElevM = place.elevation;
  const elevGapM = Math.max(0, summitElevM - spec.trailheadElevM);
  const lapseDiffC = round1((elevGapM / 100) * LAPSE_PER_100M);

  const sunriseSlot = slotAt(targetDay, 6);
  const sunsetHour = targetDay.sunset ? Number(targetDay.sunset.split(":")[0]) : 17;
  const descentTargetHour = Math.max(12, Math.min(18, sunsetHour - 1));
  const descentSlot = slotAt(targetDay, descentTargetHour);

  // 정상부 시간대별(06, 09, 12, 15, 18시) 풍속·돌풍·기온·체감·적설·가시거리
  const desiredHours: [number, string][] = [
    [6, "일출 전후"],
    [9, "오전 등반"],
    [12, "정오 정상"],
    [15, "오후 하산"],
    [18, "해질녘"],
  ];
  const summitSlots: SummitSlotRow[] = desiredHours
    .map(([h, label]) => {
      const s = targetDay.slots.find((x) => x.hour === h);
      if (!s) return null;
      return {
        label,
        hourLabel: `${String(h).padStart(2, "0")}시`,
        temp: s.temp != null ? round1(s.temp) : null,
        feels: s.feels != null ? round1(s.feels) : null,
        wind: s.wind != null ? round1(s.wind) : null,
        gust: s.gust != null ? round1(s.gust) : null,
        snowCm: s.snow != null ? round1(s.snow) : null,
        visibilityKm: s.visibility != null ? round1(s.visibility) : null,
      };
    })
    .filter((x): x is SummitSlotRow => x != null);

  // 적설·결빙·가시거리(안개) 실제 데이터 산출
  const snowSumCm = round1(targetDay.slots.reduce((a, s) => a + (s.snow ?? 0), 0));
  const subZeroSlots = targetDay.slots.filter((s) => s.temp != null && s.temp <= 0);
  const subZeroHours = subZeroSlots.length * 3;
  const hasWetOrSnow = snowSumCm > 0 || targetDay.precipSum >= 0.5;
  const visValues = targetDay.slots.map((s) => s.visibility).filter((v): v is number => v != null && Number.isFinite(v));
  const minVisibilityKm = visValues.length ? round1(Math.min(...visValues)) : null;

  const iceNote =
    subZeroHours > 0 && hasWetOrSnow
      ? `정상 기온 0°C 이하 구간(약 ${subZeroHours}시간)과 강수·적설 예보가 겹쳐 등산로 결빙 가능성이 높습니다.`
      : subZeroHours > 0
        ? `정상 기온이 0°C 이하로 내려가는 구간(약 ${subZeroHours}시간)이 있어 그늘·계곡·암반에 기존 잔설·결빙이 남아 있을 수 있습니다.`
        : "예보상 정상 기온은 영상권이나, 새벽 복사냉각이나 기존 잔설 구간은 현장 확인이 필요합니다.";

  const fogNote =
    minVisibilityKm == null
      ? "가시거리 자료가 제공되지 않는 시간대가 있어 구름·강수 칸을 함께 확인해야 합니다."
      : minVisibilityKm <= 2
        ? `최저 예상 가시거리 ${minVisibilityKm}km로 정상부 운무·짙은 안개로 시야가 크게 좁아질 수 있습니다.`
        : minVisibilityKm <= 5
          ? `최저 예상 가시거리 ${minVisibilityKm}km로 능선 구름·박무 가능성이 있습니다.`
          : `최저 예상 가시거리 ${minVisibilityKm}km로 비교적 시정이 트여 있으나, 산악 구름은 수시로 변할 수 있습니다.`;

  // 인근 명산 실제 예보 비교
  const nearbyComparison: NearbyMountainCompareRow[] = [];
  for (const nb of nearbyForecasts) {
    const nbDay = nb.forecast.days.find((d) => d.date === targetDay.date);
    if (!nbDay) continue;
    const daySlots = nbDay.slots.filter((s) => s.hour >= 6 && s.hour <= 18);
    const feelsVals = daySlots.map((s) => s.feels).filter((v): v is number => v != null);
    const gustVals = daySlots.map((s) => s.gust).filter((v): v is number => v != null);
    nearbyComparison.push({
      slug: nb.place.slug,
      name: nb.place.name,
      elevationM: nb.place.elevation ?? null,
      km: Math.round(nb.km),
      dayFeelsMin: feelsVals.length ? Math.round(Math.min(...feelsVals)) : null,
      gustMax: gustVals.length ? round1(Math.max(...gustVals)) : null,
      snowSumCm: round1(nbDay.slots.reduce((a, s) => a + (s.snow ?? 0), 0)),
    });
  }

  return {
    targetDate: targetDay.date,
    targetDateLabel: shortDateKo(targetDay.date),
    summitElevM,
    trailheadName: spec.trailheadName,
    trailheadElevM: spec.trailheadElevM,
    lapseDiffC,
    sunriseTime: targetDay.sunrise,
    sunsetTime: targetDay.sunset,
    sunriseFeelsC: sunriseSlot?.feels != null ? round1(sunriseSlot.feels) : null,
    descentHourLabel: `${String(descentTargetHour).padStart(2, "0")}시 전후`,
    descentFeelsC: descentSlot?.feels != null ? round1(descentSlot.feels) : null,
    summitSlots,
    hazardSummary: {
      snowSumCm,
      subZeroHours,
      minVisibilityKm,
      iceNote,
      fogNote,
    },
    topoCaveat: spec.topoCaveat,
    nearestAsos: nearestAsos(place.lat, place.lon, summitElevM),
    parkName: spec.parkName,
    parkUrl: spec.parkUrl,
    nearbyComparison,
    meta: {
      source: forecast.source,
      generatedAtKst: formatKstIso(forecast.generatedAt),
      predictability: targetDay.predictability ?? null,
      stale: Boolean(forecast.stale),
    },
  };
}
