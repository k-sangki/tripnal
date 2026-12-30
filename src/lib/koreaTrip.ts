import type { ForeignLocale } from "@/lib/i18n";
import { MAX_DAYS } from "@/lib/period";
import { tripStore } from "@/lib/savedTrips";
import { addDays, diffDays, shortDate } from "@/lib/time";

/**
 * 외국인용 "내 한국 여행" (SK 2026-12-30 시안): 떠나는 날과 도시별 묵는 날 수로 날씨와 혜택을 한 화면에.
 * 주소: /ja/trip?from=2027-01-09&stay=seoul-2,busan-1 (모든 검색엔진 noindex)
 */
export interface Stay {
  city: string;
  nights: number;
}
export interface KoreaTrip {
  /** YYYY-MM-DD, 한국 날짜 */
  from: string;
  stays: Stay[];
}

type Names = Record<ForeignLocale, string>;
/** 주간 평년값(climate-kr.json)이 있는 도시. 고르는 순서 */
export const TRIP_CITIES: Record<string, { name: Names; region?: string }> = {
  seoul: { name: { en: "Seoul", ja: "ソウル", zh: "首爾" }, region: "seoul" },
  busan: { name: { en: "Busan", ja: "釜山", zh: "釜山" }, region: "busan" },
  jeju: { name: { en: "Jeju", ja: "済州", zh: "濟州" }, region: "jeju" },
  gyeongju: { name: { en: "Gyeongju", ja: "慶州", zh: "慶州" }, region: "gyeongju" },
  incheon: { name: { en: "Incheon", ja: "仁川", zh: "仁川" } },
  gangneung: { name: { en: "Gangneung", ja: "江陵", zh: "江陵" }, region: "gangwon" },
  sokcho: { name: { en: "Sokcho", ja: "束草", zh: "束草" }, region: "gangwon" },
  jeonju: { name: { en: "Jeonju", ja: "全州", zh: "全州" } },
  daegu: { name: { en: "Daegu", ja: "大邱", zh: "大邱" } },
  yeosu: { name: { en: "Yeosu", ja: "麗水", zh: "麗水" } },
};
export const cityName = (slug: string, l: ForeignLocale) => TRIP_CITIES[slug].name[l];

export const MAX_STAYS = 5;
export const MAX_NIGHTS = 30;
/** 떠나는 날은 1년 뒤까지 */
export const lastStart = (today: string) => addDays(today, 365);

export const nightsOf = (stays: Stay[]) => stays.reduce((n, s) => n + s.nights, 0);
export const tripEnd = (t: KoreaTrip) => addDays(t.from, nightsOf(t.stays));

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function parseStays(s: string | null | undefined): Stay[] | null {
  const stays = (s ?? "").split(",").map((x) => {
    const m = /^([a-z]+)-(\d{1,2})$/.exec(x);
    return m && Object.hasOwn(TRIP_CITIES, m[1]) && Number(m[2]) >= 1 ? { city: m[1], nights: Number(m[2]) } : null;
  });
  if (stays.length > MAX_STAYS || stays.some((x) => !x)) return null;
  return nightsOf(stays as Stay[]) <= MAX_NIGHTS ? (stays as Stay[]) : null;
}

/** 주소의 from·stay. 형식이 틀리거나 이미 끝난 여행이면 null */
export function parseKoreaTrip(from: string | null | undefined, stay: string | null | undefined, today: string): KoreaTrip | null {
  const stays = parseStays(stay);
  if (!stays || !from || !DATE.test(from) || addDays(from, 0) !== from || from > lastStart(today)) return null;
  const t = { from, stays };
  return tripEnd(t) >= today ? t : null;
}

export const stayText = (stays: Stay[]) => stays.map((s) => `${s.city}-${s.nights}`).join(",");
export const koreaTripQuery = (t: KoreaTrip) => `?from=${t.from}&stay=${stayText(t.stays)}`;

/** 도시마다 머무는 기간 (도착하는 날 ~ 떠나는 날) */
export function legs(t: KoreaTrip): { city: string; from: string; to: string }[] {
  let at = t.from;
  return t.stays.map((s) => {
    const leg = { city: s.city, from: at, to: addDays(at, s.nights) };
    at = leg.to;
    return leg;
  });
}

/** 날마다 있을 도시. 옮기는 날은 도착하는 도시 */
export function tripPlan(t: KoreaTrip): { date: string; city: string }[] {
  const days = legs(t).flatMap((g) => Array.from({ length: diffDays(g.from, g.to) }, (_, i) => ({ date: addDays(g.from, i), city: g.city })));
  return [...days, { date: tripEnd(t), city: t.stays[t.stays.length - 1].city }];
}

/** 예보가 있는 마지막 날 */
export const forecastEnd = (today: string) => addDays(today, MAX_DAYS - 1);

/** 달마다 1~7·8~14·15~21·22일~말일 (climate-kr.json weeks, 0~47) */
export const weekOf = (date: string) => (Number(date.slice(5, 7)) - 1) * 4 + Math.min(3, Math.floor((Number(date.slice(8)) - 1) / 7));

/** 달력을 누르면: 처음은 떠나는 날, 다음은 돌아오는 날(마지막 도시의 묵는 날 수로) */
export function tapDate(t: KoreaTrip, date: string, picking: "from" | "to"): { trip: KoreaTrip; picking: "from" | "to" } {
  const others = nightsOf(t.stays.slice(0, -1));
  const last = diffDays(t.from, date) - others;
  if (picking === "to" && last >= 1 && others + last <= MAX_NIGHTS) {
    return { trip: { from: t.from, stays: [...t.stays.slice(0, -1), { ...t.stays[t.stays.length - 1], nights: last }] }, picking: "from" };
  }
  return { trip: { ...t, from: date }, picking: "to" };
}

export function setNights(stays: Stay[], i: number, nights: number): Stay[] {
  if (nights < 1) return stays.length > 1 ? stays.filter((_, j) => j !== i) : stays;
  const next = stays.map((s, j) => (j === i ? { ...s, nights } : s));
  return nightsOf(next) <= MAX_NIGHTS ? next : stays;
}

/* ---------- 언어별 글 ---------- */

export function nightsLabel(n: number, l: ForeignLocale): string {
  if (l === "en") return `${n} night${n === 1 ? "" : "s"}`;
  return l === "ja" ? `${n}泊` : `${n}晚`;
}
/** "3泊4日" / "4天3夜" / "3 nights" */
export function lengthLabel(n: number, l: ForeignLocale): string {
  if (l === "en") return nightsLabel(n, l);
  return l === "ja" ? `${n}泊${n + 1}日` : `${n + 1}天${n}夜`;
}
export const rangeLabel = (a: string, b: string, l: ForeignLocale) => `${shortDate(a, l)} ${l === "en" ? "–" : "〜"} ${shortDate(b, l)}`;
/** "ソウル → 釜山" */
export const routeLabel = (t: KoreaTrip, l: ForeignLocale) => t.stays.map((s) => cityName(s.city, l)).join(" → ");
/** "ソウル 2泊・釜山 1泊" */
export const staysLabel = (t: KoreaTrip, l: ForeignLocale) => t.stays.map((s) => `${cityName(s.city, l)} ${nightsLabel(s.nights, l)}`).join(l === "en" ? ", " : "・");
/** 짧은 날짜 "1/9" / "Jan 9" */
export const md = (d: string, l: ForeignLocale) => (l === "en" ? shortDate(d, l).split(", ")[1] : `${Number(d.slice(5, 7))}/${Number(d.slice(8))}`);

/* ---------- 저장 (브라우저에만) ---------- */

export interface SavedKoreaTrip {
  /** 첫 도시 (저장소 형식 확인용) */
  slug: string;
  name: string;
  from: string;
  stay: string;
}
const store = tripStore<SavedKoreaTrip>(
  "tripnal:korea-trips",
  (t) => `${t.from} ${t.stay}`,
  /^\d{4}-\d{2}-\d{2} [a-z]+-\d{1,2}(,[a-z]+-\d{1,2})*$/,
  (t) => addDays(t.from, nightsOf(parseStays(t.stay) ?? [])),
);
export const toSaved = (t: KoreaTrip): SavedKoreaTrip => ({ slug: t.stays[0].city, name: "", from: t.from, stay: stayText(t.stays) });
export const { upcoming: upcomingKoreaTrips, raw: koreaTripsRaw, subscribe: subscribeKoreaTrips, same: sameKoreaTrip, add: addKoreaTrip, remove: removeKoreaTrip } = store;

const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** 평년값을 낸 주 이름: "4月第1週" / "4月第1〜2週" / "Apr, week 1" */
export function weeksLabel(from: string, to: string, l: ForeignLocale): string {
  const [a, b] = [weekOf(from), weekOf(to)].map((w) => ({ m: Math.floor(w / 4) + 1, n: (w % 4) + 1 }));
  const same = a.m === b.m;
  if (l === "en") {
    if (same) return `${MONTHS_EN[a.m - 1]}, week ${a.n}${a.n === b.n ? "" : `–${b.n}`}`;
    return `${MONTHS_EN[a.m - 1]}, week ${a.n} – ${MONTHS_EN[b.m - 1]}, week ${b.n}`;
  }
  if (same) return `${a.m}月第${a.n}${a.n === b.n ? "" : `〜${b.n}`}週`;
  return `${a.m}月第${a.n}週〜${b.m}月第${b.n}週`;
}
