/** 내 한국 여행 화면의 자료 (서버): 날마다 예보, 먼 날은 주간 평년값, 기간에 쓸 수 있는 혜택 */
import KR from "@/data/climate-kr.json";
import { DEALS, type Deal, type DealLocale } from "@/data/korea-deals";
import type { ForeignLocale } from "@/lib/i18n";
import { cityName, forecastEnd, legs, md, TRIP_CITIES, tripEnd, tripPlan, weekOf, type KoreaTrip } from "@/lib/koreaTrip";
import { clothes } from "@/lib/korea-month";
import { getPlace } from "@/lib/places";
import { isSnow } from "@/lib/hubRank";
import { diffDays } from "@/lib/time";
import { isWetDay } from "@/lib/trip";
import { verdictDay, type VerdictDay } from "@/lib/verdict";
import { getForecast } from "@/lib/weather";
import type { DayForecast } from "@/lib/weather/types";

interface Week {
  hi: number;
  lo: number;
  rainPct: number;
}
const WEEKS = (KR as unknown as { places: Record<string, { weeks: Week[] }> }).places;

export interface TripDay extends VerdictDay {
  date: string;
  city: string;
  /** 아침 6시~밤 9시 칸의 가장 낮은 체감 */
  feels: number | null;
}
export interface TripUsual {
  city: string;
  hi: number;
  lo: number;
  rainPct: number;
}

export interface TripWeatherData {
  days: TripDay[];
  usual: TripUsual[];
  /** 예보를 못 받은 도시가 있음 */
  failed: boolean;
}

export function dayOf(d: DayForecast, city: string): TripDay {
  const feels = d.slots.filter((s) => s.hour >= 6 && s.hour <= 21 && s.feels != null).map((s) => s.feels as number);
  return { ...verdictDay(d), date: d.date, city, feels: feels.length ? Math.min(...feels) : null };
}

/** 예보가 없는 날들의 평년값: 도시마다 그 날짜들이 든 주의 평균 */
export function usualOf(plan: { date: string; city: string }[]): TripUsual[] {
  return [...new Set(plan.map((p) => p.city))].map((city) => {
    const w = plan.filter((p) => p.city === city).map((p) => WEEKS[city].weeks[weekOf(p.date)]);
    const avg = (f: (x: Week) => number) => Math.round(w.reduce((s, x) => s + f(x), 0) / w.length);
    return { city, hi: avg((x) => x.hi), lo: avg((x) => x.lo), rainPct: avg((x) => x.rainPct) };
  });
}

const WAIT_MS = 8000;

export async function tripWeatherData(t: KoreaTrip, today: string): Promise<TripWeatherData> {
  const plan = tripPlan(t).filter((p) => p.date >= today);
  const near = plan.filter((p) => p.date <= forecastEnd(today));
  const got = new Map(
    await Promise.all(
      [...new Set(near.map((p) => p.city))].map(async (city) => {
        const p = getPlace(city)!;
        const f = await Promise.race([getForecast(p.lat, p.lon, p.elevation).catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), WAIT_MS))]);
        return [city, f?.days ?? null] as const;
      }),
    ),
  );
  const days = near.flatMap((p) => {
    const d = got.get(p.city)?.find((x) => x.date === p.date);
    return d ? [dayOf(d, p.city)] : [];
  });
  return { days, usual: usualOf(plan.filter((p) => p.date > forecastEnd(today))), failed: [...got.values()].some((x) => !x) };
}

export interface TripDeal {
  id: string;
  image: string;
  title: string;
  save: string;
  tag: string;
  /** 여행 중에 시작하거나 끝난다 */
  tight: boolean;
}

const TAG: Record<ForeignLocale, { until: (d: string) => string; from: (d: string) => string; only: (d: string) => string; on: string }> = {
  ja: { until: (d) => `${d}まで`, from: (d) => `${d}から`, only: (d) => `${d}のみ`, on: "実施中" },
  zh: { until: (d) => `到${d}`, from: (d) => `${d}開始`, only: (d) => `僅${d}`, on: "進行中" },
  en: { until: (d) => `Until ${d}`, from: (d) => `From ${d}`, only: (d) => `${d} only`, on: "On now" },
};

/** 여행보다 이만큼 넘게 뒤에 끝나면 날짜 대신 "실시 중" (연도 없는 날짜를 올해로 읽지 않게) */
const FAR_END = 180;

function toTripDeal(d: Deal, from: string, to: string, l: DealLocale): TripDeal {
  const starts = d.start > from;
  const ends = !!d.end && d.end <= to;
  const tag = d.end && d.end === d.start ? TAG[l].only(md(d.start, l)) : ends ? TAG[l].until(md(d.end!, l)) : starts ? TAG[l].from(md(d.start, l)) : d.end && diffDays(to, d.end) <= FAR_END ? TAG[l].until(md(d.end, l)) : TAG[l].on;
  return { id: d.id, image: d.image, title: d.text[l]!.title, save: d.text[l]!.save, tag, tight: starts || ends };
}

export interface TripDeals {
  /** 도시마다: 도착~출발 날짜와 그 사이 쓸 수 있는 혜택 (없으면 빈 목록) */
  cities: { city: string; from: string; to: string; deals: TripDeal[] }[];
  all: TripDeal[];
  count: number;
}

/** 여행 날짜와 도시에 맞는 혜택. 여행 중에 끝나거나 시작하는 것부터, 그다음 일찍 끝나는 순 */
export function tripDeals(t: KoreaTrip, l: DealLocale, today: string, deals: Deal[] = DEALS): TripDeals {
  const used = new Set<string>();
  const pick = (region: string | undefined, a: string, to: string) => {
    const from = a < today ? today : a;
    if (!region || to < today) return [];
    return deals
      .filter((d) => d.region === region && d.text[l] && !used.has(d.id) && d.start <= to && (!d.end || d.end >= from))
      .sort((x, y) => (x.end ?? "9999").localeCompare(y.end ?? "9999"))
      .map((d) => {
        used.add(d.id);
        return toTripDeal(d, from, to, l);
      })
      .sort((x, y) => Number(y.tight) - Number(x.tight));
  };
  const cities = legs(t).map((g) => ({ ...g, deals: pick(TRIP_CITIES[g.city].region, g.from, g.to) }));
  return { cities, all: pick("all", t.from, tripEnd(t)), count: used.size };
}

const PACK: Record<ForeignLocale, { feels: string; day: string; usual: string; gloves: string; umbrella: string; rain: string; snow: string; dry: string; sun: string; dust: string }> = {
  ja: { feels: "体感", day: "昼", usual: "例年", gloves: "手袋・帽子・カイロ", umbrella: "折りたたみ傘", rain: "雨", snow: "雪", dry: "保湿クリームとリップ（乾燥）", sun: "日焼け止めと帽子", dust: "KF94マスク（黄砂・PM2.5の時期）" },
  zh: { feels: "體感", day: "白天", usual: "往年", gloves: "手套、帽子、暖暖包", umbrella: "折疊傘", rain: "雨", snow: "雪", dry: "乳液和護唇膏（乾燥）", sun: "防曬乳和帽子", dust: "KF94口罩（黃沙、懸浮微粒季節）" },
  en: { feels: "feels like", day: "daytime", usual: "average", gloves: "Gloves, hat, hand warmers", umbrella: "Folding umbrella", rain: "rain", snow: "snow", dry: "Moisturizer and lip balm (dry air)", sun: "Sunscreen and a hat", dust: "KF94 mask (yellow dust season)" },
};

/** 옷차림과 챙길 것. 예보가 있으면 가장 추운 날의 체감, 없으면 평년 최저로 */
export function tripPack(t: KoreaTrip, w: TripWeatherData, l: ForeignLocale): { icon: string; text: string }[] {
  const x = PACK[l];
  const deg = l === "en" ? "°C" : "°";
  const put = (a: string, b: string) => (l === "en" ? `${a} (${b})` : `${a}（${b}）`);
  const cold = [
    ...w.days.flatMap((d) => (d.feels == null ? [] : [{ v: d.feels, text: `${cityName(d.city, l)} ${x.feels} ${Math.round(d.feels)}${deg}` }])),
    ...w.usual.map((u) => ({ v: u.lo, text: `${cityName(u.city, l)} ${x.usual} ${u.lo}${deg}` })),
  ].sort((a, b) => a.v - b.v)[0];
  const hot = Math.max(...w.days.map((d) => d.tMax ?? -99), ...w.usual.map((u) => u.hi));
  if (!cold) return [];
  const out = [{ icon: "🧥", text: put(clothes(cold.v, l), cold.text) }];
  if (hot >= 9 && clothes(hot, l) !== clothes(cold.v, l)) out.push({ icon: "👕", text: put(clothes(hot, l), `${x.day} ${Math.round(hot)}${deg}`) });
  if (cold.v <= 0) out.push({ icon: "🧤", text: x.gloves });
  const wet = w.days.filter(isWetDay).sort((a, b) => (b.prob ?? 0) - (a.prob ?? 0))[0];
  if (wet) out.push({ icon: "☔", text: put(x.umbrella, `${md(wet.date, l)} ${isSnow(wet) ? x.snow : x.rain} ${Math.round(wet.prob ?? 0)}%`) });
  const m = Number(t.from.slice(5, 7));
  if (m === 12 || m <= 2) out.push({ icon: "🧴", text: x.dry });
  if (m >= 3 && m <= 5) out.push({ icon: "😷", text: x.dust });
  if (m >= 6 && m <= 9) out.push({ icon: "🧴", text: x.sun });
  return out;
}
