import { clothesFor } from "@/lib/clothes";
import { isSnow } from "@/lib/hubRank";
import { lastDay, MAX_DAYS } from "@/lib/period";
import type { PackItem } from "@/lib/teeTime";
import { addDays, diffDays, shortDate, weekday } from "@/lib/time";
import type { VerdictDay } from "@/lib/verdict";
import { weatherPenalty } from "@/lib/weatherPenalty";
import { codeIcon } from "@/lib/weather/codes";

/**
 * 해외 탭의 여행 날짜 비교(SK 2026-12-26 시안): 날짜 고르기, 여행지 순위, 비교·여행 화면의 문장.
 * 예보가 있는 날짜(16일 안)는 예보로, 그 뒤는 그달 평년값으로 견준다. 평년 자료(climate.json)는 서버가 넘겨준다.
 */
export interface TripDates {
  /** YYYY-MM-DD, 현지 날짜 */
  from: string;
  to: string;
}

export const MAX_TRIP_DAYS = 30;
/** 한 번에 견줄 여행지 수 */
export const MAX_COMPARE = 3;
/** 날짜 고르기의 끝 (1년 뒤까지) */
export const lastTripDay = (today: string) => addDays(today, 365);

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const real = (s: string | null | undefined): s is string => !!s && DATE.test(s) && addDays(s, 0) === s;

/** 주소의 from·to. 형식이 틀리거나 지난 날짜·너무 긴 여행이면 null */
export function parseTrip(from: string | null | undefined, to: string | null | undefined, today: string): TripDates | null {
  if (!real(from) || !real(to) || from < today || to < from || to > lastTripDay(today)) return null;
  return diffDays(from, to) < MAX_TRIP_DAYS ? { from, to } : null;
}

export const tripDays = (t: TripDates): string[] => Array.from({ length: diffDays(t.from, t.to) + 1 }, (_, i) => addDays(t.from, i));
export const tripQuery = (t: TripDates) => `?from=${t.from}&to=${t.to}`;
/** "1/1(금) ~ 1/3(일)" */
export const tripLabel = (t: TripDates) => (t.from === t.to ? shortDate(t.from) : `${shortDate(t.from)} ~ ${shortDate(t.to)}`);
/** "2박 3일" */
export function nightsText(t: TripDates): string {
  const n = diffDays(t.from, t.to);
  return n ? `${n}박 ${n + 1}일` : "당일";
}

/** 이어서 쉬는 날(주말·대체공휴일 포함). 평일 하루만 쉬는 공휴일은 뺀다 */
export const HOLIDAYS: (TripDates & { label: string })[] = [
  { label: "신정 연휴", from: "2027-01-01", to: "2027-01-03" },
  { label: "설 연휴", from: "2027-02-06", to: "2027-02-09" },
  { label: "삼일절 연휴", from: "2027-02-27", to: "2027-03-01" },
  { label: "광복절 연휴", from: "2027-08-14", to: "2027-08-16" },
  { label: "추석 연휴", from: "2027-09-14", to: "2027-09-16" },
  { label: "개천절 연휴", from: "2027-10-02", to: "2027-10-04" },
  { label: "한글날 연휴", from: "2027-10-09", to: "2027-10-11" },
  { label: "성탄 연휴", from: "2027-12-25", to: "2027-12-27" },
];

export interface TripPreset extends TripDates {
  label: string;
}

/** 이번 주말(일요일이면 다음 주말)과 다가오는 연휴 둘 */
export function tripPresets(today: string): TripPreset[] {
  const sat = addDays(today, 6 - weekday(today));
  return [{ label: weekday(today) === 0 ? "다음 주말" : "이번 주말", from: sat, to: addDays(sat, 1) }, ...HOLIDAYS.filter((h) => h.from >= today).slice(0, 2)];
}

/** 처음 골라 둘 날짜: 예보가 있는 연휴, 없으면 주말 */
export function defaultTrip(today: string): TripDates {
  const [weekend, ...holidays] = tripPresets(today);
  const { from, to } = holidays.find((h) => h.to <= lastDay(today)) ?? weekend;
  return { from, to };
}

/** 여행 마지막 날까지 예보가 나오는 첫날 */
export const forecastOpens = (t: TripDates) => addDays(t.to, 1 - MAX_DAYS);

/* ---------- 평년 ---------- */

/** 달마다 [낮 최고, 밤 최저, 비 온 날 수] (1월부터 12줄) */
export type MonthRow = readonly [hi: number, lo: number, rainDays: number];

export interface TripNormal {
  hi: number;
  lo: number;
  /** 여행 기간에 비(눈) 오는 날 수 평균 (소수) */
  wet: number;
}

const daysInMonth = (date: string) => new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)), 0)).getUTCDate();

/** 여행 기간의 평년값. 두 달에 걸치면 날짜 수만큼 나눠 셈한다 */
export function tripNormal(months: readonly MonthRow[], t: TripDates): TripNormal {
  const days = tripDays(t);
  const sum = { hi: 0, lo: 0, wet: 0 };
  for (const d of days) {
    const [hi, lo, rainDays] = months[Number(d.slice(5, 7)) - 1];
    sum.hi += hi;
    sum.lo += lo;
    sum.wet += rainDays / daysInMonth(d);
  }
  return { hi: Math.round(sum.hi / days.length), lo: Math.round(sum.lo / days.length), wet: sum.wet };
}

/** "거의 없음" / "2일쯤" */
export const usualWet = (wet: number) => (wet < 0.5 ? "거의 없음" : `${Math.round(wet)}일쯤`);
/** "평년 2월" / "평년 1~2월" */
export function normalMonths(t: TripDates): string {
  const [a, b] = [Number(t.from.slice(5, 7)), Number(t.to.slice(5, 7))];
  return a === b ? `평년 ${a}월` : `평년 ${a}~${b}월`;
}

/* ---------- 예보 ---------- */

/** 비 오는 날: 1mm 넘게 오거나(확률 20% 미만은 뺀다), 양은 적어도 올 확률이 높은 날 */
export const isWetDay = (d: Pick<VerdictDay, "rain" | "prob">) => (d.rain >= 1 && (d.prob ?? 100) >= 20) || ((d.prob ?? 0) >= 60 && d.rain >= 0.1);

/** 하늘 그림. 비 오는 날로 세는 날은 대표 하늘이 구름이어도 비·눈 그림으로 */
export const tripSky = (d: VerdictDay) => codeIcon(isWetDay(d) && (d.code ?? 0) < 51 ? (isSnow(d) ? 71 : 61) : d.code);

export interface TripWeather {
  hi: [number, number];
  lo: [number, number];
  hiAvg: number;
  wet: number;
  /** 젖는 날이 모두 눈이면 true */
  snow: boolean;
  rain: number;
  prob: number;
  gust: number | null;
}

/** 날마다의 예보를 한 줄로. 기온이 빠진 날이 있으면 null */
export function tripWeather(days: VerdictDay[]): TripWeather | null {
  const his = days.flatMap((d) => (d.tMax == null ? [] : [Math.round(d.tMax)]));
  const los = days.flatMap((d) => (d.tMin == null ? [] : [Math.round(d.tMin)]));
  if (!days.length || his.length < days.length || los.length < days.length) return null;
  const wet = days.filter(isWetDay);
  const gusts = days.flatMap((d) => (d.gust == null ? [] : [Math.round(d.gust)]));
  return {
    hi: [Math.min(...his), Math.max(...his)],
    lo: [Math.min(...los), Math.max(...los)],
    hiAvg: his.reduce((a, x) => a + x, 0) / his.length,
    wet: wet.length,
    snow: (wet.length ? wet : days).every(isSnow),
    rain: Math.round(days.reduce((a, d) => a + d.rain, 0)),
    prob: Math.round(Math.max(...days.map((d) => d.prob ?? 0))),
    gust: gusts.length ? Math.max(...gusts) : null,
  };
}

/** "30°" / "27~30°" */
export const degrees = (a: number, b = a) => (a === b ? `${a}°` : `${a}~${b}°`);

/** 날마다 하늘 그림. 길면 그림별로 묶어 "⛅5 🌧️2" */
export function skyStrip(days: VerdictDay[], max = 5): string {
  const icons = days.map((d) => tripSky(d));
  if (icons.length <= max) return icons.join("");
  const n = new Map<string, number>();
  for (const x of icons) n.set(x, (n.get(x) ?? 0) + 1);
  return [...n]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([x, k]) => `${x}${k}`)
    .join(" ");
}

/* ---------- 순위 ---------- */

export type TempPick = "hot" | "warm" | "cool" | "snow";
export const TEMP_PICKS: { id: TempPick; label: string }[] = [
  { id: "hot", label: "🏖️ 더운 곳" },
  { id: "warm", label: "🌤️ 따뜻한 곳" },
  { id: "cool", label: "🍁 선선한 곳" },
  { id: "snow", label: "☃️ 눈 오는 곳" },
];

/** 낮 기온으로 가른다: 더운 25° 이상, 따뜻한 18~24°, 선선한 8~17° */
function tempFits(hi: number, snowy: boolean, t: TempPick | null): boolean {
  if (t === "hot") return hi >= 25;
  if (t === "warm") return hi >= 18 && hi < 25;
  if (t === "cool") return hi >= 8 && hi < 18;
  return t === "snow" ? snowy : true;
}

/** 처음 골라 둘 날씨: 한국이 추운 11~3월에는 더운 곳 */
export const defaultTemp = (t: TripDates): TempPick | null => ([11, 12, 1, 2, 3].includes(Number(t.from.slice(5, 7))) ? "hot" : null);

export interface TripCity {
  slug: string;
  name: string;
  country: string;
  /** 인천에서 어림한 비행시간 */
  flight: number;
}

export interface TripRow<C extends TripCity = TripCity> {
  city: C;
  /** 오른쪽 큰 글·작은 글 */
  main: string;
  sub: string;
}

type Scored<C extends TripCity> = TripRow<C> & { order: number[] };
const inOrder = <C extends TripCity>(list: Scored<C>[]): TripRow<C>[] =>
  list
    .sort((a, b) => {
      const i = a.order.findIndex((x, k) => x !== b.order[k]);
      return i < 0 ? a.city.name.localeCompare(b.city.name, "ko") : a.order[i] - b.order[i];
    })
    .map(({ city, main, sub }) => ({ city, main, sub }));

/** 예보 순위: 비 오는 날이 적은 순 → 덜 궂은 순 → 가까운 순 (눈 오는 곳은 눈 오는 날이 많은 순) */
export function rankTripForecast<C extends TripCity>(cities: C[], daysOf: (slug: string) => VerdictDay[] | null, temp: TempPick | null): TripRow<C>[] {
  const out: Scored<C>[] = [];
  for (const city of cities) {
    const days = daysOf(city.slug);
    const w = days && tripWeather(days);
    if (!w || !tempFits(w.hiAvg, w.snow && w.wet > 0, temp)) continue;
    const penalty = Math.round((days.reduce((a, d) => a + weatherPenalty(d, "travel"), 0) / days.length) * 10) / 10;
    out.push({
      city,
      main: skyStrip(days),
      sub: `낮 ${degrees(...w.hi)} · ${w.snow ? "눈" : "비"} ${w.wet}일`,
      order: temp === "snow" ? [-w.wet, -w.rain, city.flight] : [w.wet, penalty, city.flight],
    });
  }
  return inOrder(out);
}

/** 평년 순위: 비 오는 날이 적은 순(반나절 단위) → 낮 18~28°에 가까운 순 → 가까운 순 */
export function rankTripNormals<C extends TripCity>(cities: C[], months: Record<string, readonly MonthRow[]>, t: TripDates, temp: TempPick | null): TripRow<C>[] {
  const out: Scored<C>[] = [];
  for (const city of cities) {
    if (!months[city.slug]) continue;
    const n = tripNormal(months[city.slug], t);
    const snowy = (n.hi + n.lo) / 2 <= 0 && n.wet >= 0.5;
    if (!tempFits(n.hi, snowy, temp)) continue;
    out.push({
      city,
      main: `낮 ${n.hi}° · 밤 ${n.lo}°`,
      sub: `${(n.hi + n.lo) / 2 <= 0 ? "눈" : "비"} 오는 날 ${usualWet(n.wet)}`,
      order: temp === "snow" ? [-Math.round(n.wet * 2), city.flight] : [Math.round(n.wet * 2), Math.max(0, 18 - n.hi, n.hi - 28), city.flight],
    });
  }
  return inOrder(out);
}

/* ---------- 문장 ---------- */

/** 받침에 따라 은/는. 한글로 끝나지 않으면 "은(는)" 대신 쉼표로 잇는다 */
export function subject(word: string): string {
  const c = word.charCodeAt(word.length - 1);
  if (c < 0xac00 || c > 0xd7a3) return `${word},`;
  return `${word}${(c - 0xac00) % 28 ? "은" : "는"}`;
}

/** 여행 화면 맨 위 문장: 기온과 비 오는 날 */
export function tripHeadline(days: (VerdictDay & { date: string })[]): string {
  const w = tripWeather(days);
  if (!w) return "예보가 아직 다 나오지 않았어요.";
  const temp = `낮은 ${degrees(...w.hi)}, 아침은 ${w.lo[0]}°까지 내려가요.`;
  const wet = days.filter(isWetDay);
  const [what, comes] = w.snow ? ["눈", "눈이"] : ["비", "비가"];
  if (!wet.length) {
    const top = days.reduce((a, d) => ((d.prob ?? 0) > (a.prob ?? 0) ? d : a));
    return w.prob < 20 ? `${temp} ${what} 소식은 없어요.` : `${temp} ${what} 확률은 ${shortDate(top.date)}에 ${w.prob}%로 가장 높아요.`;
  }
  if (days.length > 1 && wet.length === days.length) return `${temp} ${days.length}일 내내 ${comes} 이어져요.`;
  const when = wet.length <= 2 ? wet.map((d) => shortDate(d.date)).join("·") + "에" : `${days.length}일 중 ${wet.length}일`;
  return `${temp} ${when} ${comes} 와요.`;
}

export interface CompareItem {
  name: string;
  /** 비 오는 날 수 (평년이면 소수) */
  wet: number;
  hi: number;
  /** 비가 아니라 눈으로 오는 곳 */
  snow?: boolean;
}

/** 비교 화면 맨 위 문장: 비 오는 날과 낮 기온이 어떻게 다른지만 말한다 */
export function compareLine(items: CompareItem[], days: number, usual: boolean): string {
  if (items.length < 2) return "여행지를 더 넣으면 나란히 볼 수 있어요.";
  const wet = items.map((x) => ({ ...x, wet: Math.round(x.wet) })).sort((a, b) => b.wet - a.wet);
  const [most, least] = [wet[0], wet[wet.length - 1]];
  const about = usual ? "쯤" : "";
  const [what, comes] = items.some((x) => x.snow) ? ["비·눈", "비나 눈이"] : ["비", "비가"];
  const count = (n: number) => (n ? `${n}일${about}` : usual ? "거의 없" : "없");
  const end = (n: number) => (n ? "이에요" : "어요");
  let rain: string;
  if (most.wet === least.wet) rain = most.wet ? `${what} 오는 날은 모두 ${most.wet}일${about}이에요.` : `모두 ${what} 오는 날이 ${count(0)}어요.`;
  else {
    const same = (n: number) => wet.filter((x) => x.wet === n).map((x) => x.name);
    const head = most.wet === days && !usual && days > 1 ? `${subject(same(most.wet).join("·"))} ${days}일 내내 ${comes} 이어져요.` : `${subject(same(most.wet).join("·"))} ${what} 오는 날이 ${count(most.wet)}이에요.`;
    rain = `${head} ${subject(same(least.wet).join("·"))} ${what} 오는 날이 ${count(least.wet)}${end(least.wet)}.`;
  }
  const temps = [...items].sort((a, b) => b.hi - a.hi);
  const [hot, cool] = [temps[0], temps[temps.length - 1]];
  const heat = hot.hi - cool.hi >= 2 ? ` 낮 기온은 ${hot.name} ${hot.hi}°, ${cool.name} ${cool.hi}°예요.` : ` 낮 기온은 ${hot.hi}° 안팎으로 비슷해요.`;
  return rain + heat;
}

/** 서울과 낮 기온 차이 */
export function versusSeoul(hi: number, seoul: number): string {
  const d = Math.round(hi) - Math.round(seoul);
  return d === 0 ? "서울과 비슷해요" : `${Math.abs(d)}° 더 ${d > 0 ? "높아요" : "낮아요"}`;
}

export interface PackInput {
  /** 낮 최고(가장 높은 날)·아침 최저(가장 낮은 날) */
  hi: number;
  lo: number;
  /** 비(눈) 오는 날 수. 평년이면 반올림한 값 */
  wet: number;
  snow: boolean;
  /** 평년값으로 셈했는지 */
  usual: boolean;
  /** 떠나는 날 서울의 아침 기온 (예보가 있을 때만) */
  seoulMorning: number | null;
  /** "A·B타입 100V · 어댑터 필요" */
  plug?: string;
}

/** 여행 화면 "챙길 것" */
export function tripPacking(x: PackInput): PackItem[] {
  const out: PackItem[] = [];
  const swing = x.hi - x.lo >= 9;
  out.push({
    icon: x.hi >= 23 ? "👕" : x.hi >= 9 ? "🧶" : "🧥",
    title: clothesFor(x.hi),
    why: swing ? `아침 ${x.lo}°, 낮 ${x.hi}°로 하루 차이가 커서 걸칠 옷도 있어야 해요.` : `아침 ${x.lo}°, 낮 ${x.hi}°예요.`,
  });
  if (x.wet > 0) {
    const n = x.usual ? `이맘때 ${x.snow ? "눈" : "비"} 오는 날이 ${x.wet}일쯤이에요.` : `${x.snow ? "눈" : "비"} 오는 날이 ${x.wet}일이에요.`;
    out.push(x.snow ? { icon: "🥾", title: "미끄럽지 않은 방수 신발", why: n } : { icon: "☔", title: "우산과 빨리 마르는 신발", why: n });
  }
  if (x.seoulMorning != null && x.seoulMorning <= 8 && x.lo - x.seoulMorning >= 12) out.push({ icon: "🧥", title: "공항까지 입을 겉옷", why: `떠나는 날 서울 아침이 ${x.seoulMorning}°예요.` });
  if (x.seoulMorning != null && x.seoulMorning - x.lo >= 12) out.push({ icon: "🧣", title: "도착해서 바로 입을 겉옷", why: `현지 아침은 ${x.lo}°로 서울보다 ${x.seoulMorning - x.lo}° 낮아요.` });
  const [type, need] = x.plug?.split(" · ") ?? [];
  if (need && need !== "어댑터 없이 사용") out.push({ icon: "🔌", title: need.startsWith("멀티") ? "멀티 어댑터" : "플러그 어댑터", why: `현지 콘센트는 ${type}예요.` });
  return out.slice(0, 5);
}
