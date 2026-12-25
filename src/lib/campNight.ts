import { getMoonIllumination, getMoonPosition, getTimes } from "suncalc";
import { MAX_DAYS } from "@/lib/period";
import { spanWeather, toMin, type HalfWeather, type PackItem, type Span } from "@/lib/teeTime";
import { addDays, diffDays, kstNoon, weekdayName } from "@/lib/time";
import type { DayForecast, Slot } from "@/lib/weather/types";

/**
 * 캠핑장 1박 화면(/weather/{slug}?night=YYYY-MM-DD)과 캠핑홈 밤 날씨 순위의 계산 (SK 2026-12-25).
 * 시각은 모두 한국 시간이고, 분은 자는 날 0시부터 센다 (다음 날은 1440 이상).
 */
const H = 60;
/** 텐트 치는 오후, 밤, 걷는 다음 날 오전 */
export const SETUP: Span = { from: 15 * H, to: 18 * H };
export const NIGHT: Span = { from: 18 * H, to: 33 * H };
export const PACKUP: Span = { from: 33 * H, to: 36 * H };

/** 주소의 night 값. 다음 날 예보까지 있어야 하므로 오늘~예보 마지막 전날만 */
export function parseNight(s: string | null | undefined, today: string): string | null {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s) || addDays(s, 0) !== s) return null;
  return s >= today && s <= addDays(today, MAX_DAYS - 2) ? s : null;
}

/** 다가오는 금·토 밤 세 번. 저녁이 지났으면 오늘 밤은 뺀다 */
export function weekendNights(today: string, evening = false): string[] {
  const out: string[] = [];
  for (let i = evening ? 1 : 0; out.length < 3; i++) {
    const d = addDays(today, i);
    if (["금", "토"].includes(weekdayName(d))) out.push(d);
  }
  return out;
}

const nums = (xs: (number | null | undefined)[]) => xs.filter((x): x is number => x != null);
const lo = (xs: number[]) => (xs.length ? Math.min(...xs) : null);
const hi = (xs: number[]) => (xs.length ? Math.max(...xs) : null);
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** 분(자는 날 0시부터)이 붙은 3시간 칸 */
const timed = (days: DayForecast[], night: string) => days.flatMap((d) => d.slots.map((s) => ({ at: diffDays(night, d.date) * 1440 + s.hour * H, s })));

export type DewLevel = "none" | "some" | "heavy";

/**
 * 텐트 겉면에 이슬·서리가 맺힐 만한지. 맑고 바람이 약한 밤에는 텐트 겉면이 공기보다 몇 도 더 식으므로
 * (복사 냉각) 기온과 이슬점의 차이가 그보다 작으면 맺힌다. 관측으로 맞춘 값이 아니라 어림이다.
 * spread: 밤 사이 가장 작은 (기온-이슬점) °C, cloud: 평균 구름 %, wind: 평균 바람 m/s
 */
export function dewLevel(spread: number | null, cloud: number | null, wind: number | null): DewLevel | null {
  if (spread == null) return null;
  const cooling = ((cloud ?? 50) < 50 ? 4 : 2) * ((wind ?? 2) < 3 ? 1 : 0.5);
  return spread <= cooling / 2 ? "heavy" : spread <= cooling ? "some" : "none";
}

/**
 * 캠핑홈 순위용 밤 요약. collector/camp_nights.py night_row와 같은 기준
 * [가장 나쁜 날씨 코드, 강수 합 mm, 강수확률 최대 %, 돌풍 최대 m/s, 최저기온, 최저 체감, 평균 구름 %, 평균 바람 m/s, 최소 (기온-이슬점)]
 */
export type NightRow = [
  code: number | null,
  rain: number,
  prob: number | null,
  gust: number | null,
  tMin: number | null,
  feelsMin: number | null,
  cloud: number | null,
  wind: number | null,
  spread: number | null,
];

export interface CampNightsData {
  generated: string;
  /** 자는 날 */
  dates: string[];
  places: Record<string, (NightRow | null)[]>;
  /** 고캠핑 목록용: 0.05° 칸(src/lib/camps.ts cellKey)마다 cellDates(금·토) 순서의 밤 */
  cellDates?: string[];
  cells?: Record<string, (NightRow | null)[]>;
}

const round = (x: number | null) => (x == null ? null : Math.round(x));
const round1 = (x: number | null) => (x == null ? null : Math.round(x * 10) / 10);

/** 18시~다음 날 9시. 최저기온은 9시 값까지 본다 */
export function nightRow(days: DayForecast[], night: string): NightRow | null {
  const all = timed(days, night);
  const ss = all.filter((x) => x.at >= NIGHT.from && x.at < NIGHT.to).map((x) => x.s);
  if (ss.length < 5 || ss.every((s) => s.temp == null)) return null;
  const end = all.filter((x) => x.at >= NIGHT.from && x.at <= NIGHT.to).map((x) => x.s);
  return [
    hi(nums(ss.map((s) => s.code))),
    round1(ss.reduce((a, s) => a + (s.precip ?? 0), 0))!,
    round(hi(nums(ss.map((s) => s.precipProb)))),
    round(hi(nums(ss.map((s) => s.gust)))),
    round(lo(nums(end.map((s) => s.temp)))),
    round(lo(nums(end.map((s) => s.feels)))),
    round(avg(nums(ss.map((s) => s.cloud)))),
    round1(avg(nums(ss.map((s) => s.wind)))),
    round1(lo(nums(ss.map((s) => (s.temp == null || s.dew == null ? null : s.temp - s.dew))))),
  ];
}

/** 예보 하나에서 앞으로의 모든 밤 (R2가 없는 개발 환경) */
export const nightRows = (days: DayForecast[]) => days.slice(0, -1).map((d) => ({ date: d.date, row: nightRow(days, d.date) }));

const snowCode = (c: number | null) => c != null && ((c >= 71 && c <= 77) || c === 85 || c === 86);
export const nightSnow = ([code, , , , tMin]: NightRow) => snowCode(code) || (tMin ?? 99) <= -1;
export const nightWet = ([code, rain, prob]: NightRow) => rain >= 1 || (prob ?? 0) >= 60 || (code ?? 0) >= 95;
const clearNight = (r: NightRow) => r[6] != null && r[6] < 30 && !nightWet(r);

/** 순위 줄에 붙는 짧은 표시 (비·눈 확률은 줄에 따로 나온다) */
export function nightTags(r: NightRow): string[] {
  const out: string[] = [];
  if (clearNight(r)) out.push("✨ 별");
  if (!nightWet(r) && dewLevel(r[8], r[6], r[7]) === "heavy") out.push((r[4] ?? 9) <= 0 ? "💧 서리" : "💧 이슬");
  return out;
}

export type NightFilter = "dry" | "calm" | "stars" | "nodew";
export const NIGHT_FILTERS: { id: NightFilter; label: string; hint: string }[] = [
  { id: "dry", label: "☔ 비·눈 안 옴", hint: "밤 강수 1mm 미만·확률 60% 미만" },
  { id: "calm", label: "💨 바람 약함", hint: "밤 돌풍 10m/s 미만" },
  { id: "stars", label: "✨ 별 보임", hint: "밤 평균 구름 30% 미만" },
  { id: "nodew", label: "💧 이슬·서리 적음", hint: "기온과 이슬점의 차이로 어림한 값" },
];

export function nightPasses(r: NightRow, f: NightFilter): boolean {
  switch (f) {
    case "dry":
      return !nightWet(r);
    case "calm":
      return r[3] == null || r[3] < 10;
    case "stars":
      return clearNight(r);
    case "nodew":
      return !nightWet(r) && dewLevel(r[8], r[6], r[7]) === "none";
  }
}

/** 밤 순위 감점 (작을수록 앞): 비·눈 → 돌풍 → 추위·더위 → 구름. 화면에는 점수를 보이지 않는다 */
export function nightPenalty([code, rain, prob, gust, tMin, feels, cloud]: NightRow): number {
  let p = Math.min(rain, 20) * 3 + Math.max(0, (prob ?? 0) - 20) * 0.3;
  if ((code ?? 0) >= 95) p += 20;
  p += Math.max(0, (gust ?? 0) - 8) * 1.5;
  p += Math.max(0, 8 - (feels ?? 8)) * 0.5;
  p += Math.max(0, (tMin ?? 0) - 22) * 2;
  return p + (cloud ?? 50) / 50;
}

/** 캠핑장이 적어 시·도 대신 크게 묶는다 */
export const CAMP_REGIONS: { name: string; sido: string[] }[] = [
  { name: "수도권", sido: ["서울", "경기", "인천"] },
  { name: "강원", sido: ["강원"] },
  { name: "충청", sido: ["충북", "충남", "대전", "세종"] },
  { name: "전라", sido: ["전북", "전남", "광주"] },
  { name: "경상", sido: ["경북", "경남", "대구", "부산", "울산"] },
  { name: "제주", sido: ["제주"] },
];
export const inCampRegion = (x: { region: string }, name: string) => !!CAMP_REGIONS.find((r) => r.name === name)?.sido.some((s) => x.region.startsWith(s));

export interface StarView {
  /** 하늘이 어둡고 구름이 적은 가장 긴 시간. 없으면 null */
  span: Span | null;
  /** 그 시간 평균 구름 % */
  cloud: number | null;
  /** 달 밝기 0~100 */
  moon: number;
  /** 나머지 시간에 별이 잘 안 보이는 까닭. 밤새 보이면 null */
  why: "cloud" | "moon" | null;
  /** why가 별 보는 시간 앞인지 뒤인지 */
  side: "before" | "after";
}

const STEP = 10;
/** 달이 이보다 밝으면 별이 잘 안 보인다 (초승·그믐 무렵만 남긴다) */
const BRIGHT = 0.3;

/** 완전히 어두워진 뒤부터 동트기 전까지, 구름이 적고 밝은 달이 없는 가장 긴 시간 */
export function starView(days: DayForecast[], night: string, lat: number, lon: number): StarView | null {
  const base = kstNoon(night).getTime() - 12 * H * 60_000;
  const min = (d: Date | null) => (d ? (d.getTime() - base) / 60_000 : null);
  const dusk = min(getTimes(kstNoon(night), lat, lon).night);
  const dawn = min(getTimes(kstNoon(addDays(night, 1)), lat, lon).nightEnd);
  const slots = timed(days, night);
  if (dusk == null || dawn == null) return null;
  const moon = getMoonIllumination(new Date(base + 24 * H * 60_000)).fraction;
  const slotAt = (m: number): Slot | undefined => slots.find((x) => m >= x.at && m < x.at + 180)?.s;
  const start = Math.ceil(dusk / STEP) * STEP;
  const end = Math.floor(dawn / STEP) * STEP;
  let best = null as Span | null;
  let cur = null as Span | null;
  let anyClear = false;
  let known = false;
  for (let m = start; m < end; m += STEP) {
    const s = slotAt(m);
    if (s?.cloud != null) known = true;
    const clear = s?.cloud != null && s.cloud < 40 && (s.precip ?? 0) < 0.1 && s.code !== 45;
    const bright = moon >= BRIGHT && getMoonPosition(new Date(base + m * 60_000), lat, lon).altitude > 0;
    if (clear) anyClear = true;
    if (clear && !bright) {
      cur = { from: cur?.from ?? m, to: m + STEP };
      if (!best || cur.to - cur.from > best.to - best.from) best = cur;
    } else cur = null;
  }
  if (!known) return null;
  if (best && best.to - best.from < 30) best = null;
  const cloud = best ? round(avg(nums(slots.filter((x) => x.at < best.to && x.at + 180 > best.from).map((x) => x.s.cloud)))) : null;
  const side = best && best.to >= end ? "before" : "after";
  const edge = !best ? null : side === "after" ? slotAt(best.to) : best.from > start ? slotAt(best.from - STEP) : undefined;
  const why = !best ? (anyClear ? "moon" : "cloud") : !edge ? null : (edge.cloud ?? 100) < 40 ? "moon" : "cloud";
  return { span: best, cloud, moon: Math.round(moon * 100), why, side };
}

export interface NightPoint {
  /** "15시" */
  label: string;
  at: number;
  feels: number;
  gust: number | null;
}

export interface CampReport {
  night: string;
  setup: HalfWeather | null;
  dark: HalfWeather | null;
  packup: HalfWeather | null;
  /** 15시부터 다음 날 9시까지 3시간마다 */
  points: NightPoint[];
  /** 가장 추운 점 */
  coldest: NightPoint | null;
  dew: DewLevel | null;
  /** 밤에 비·눈이 내려 텐트가 어차피 젖는다 */
  wet: boolean;
  stars: StarView | null;
  /** 밤 평균 구름 % */
  cloud: number | null;
  sunset: number | null;
  sunrise: number | null;
  /** 철수한 뒤 저녁 전까지 비·눈이 올 만한 첫 칸 */
  later: { at: number; prob: number; snow: boolean } | null;
}

export const wetSpan = (w: HalfWeather | null) => !!w && ((w.prob ?? 0) >= 60 || w.rain >= 1);

export function campReport(days: DayForecast[], night: string, lat: number, lon: number): CampReport {
  const next = addDays(night, 1);
  const slots = timed(days, night);
  const sunset = toMin(days.find((d) => d.date === night)?.sunset);
  const rise = toMin(days.find((d) => d.date === next)?.sunrise);
  const span = (s: Span, isDay: boolean) => {
    const w = spanWeather(days, night, s);
    return w && { ...w, isDay };
  };
  const dark = span(NIGHT, false);
  const points = slots
    .filter((x) => x.at >= SETUP.from && x.at <= NIGHT.to && x.s.feels != null)
    .map((x): NightPoint => ({ label: `${x.s.hour}시`, at: x.at, feels: Math.round(x.s.feels!), gust: round(x.s.gust) }));
  const asleep = points.filter((p) => p.at >= NIGHT.from);
  const row = nightRow(days, night);
  const wetSlot = slots.find((x) => x.at >= PACKUP.to && x.at < 42 * H && (x.s.precipProb ?? 0) >= 60 && ((x.s.precip ?? 0) >= 0.1 || (x.s.code ?? 0) >= 51 || (x.s.precipProb ?? 0) >= 80));
  return {
    night,
    setup: span(SETUP, true),
    dark,
    packup: span(PACKUP, true),
    points,
    coldest: asleep.length ? asleep.reduce((a, p) => (p.feels < a.feels ? p : a)) : null,
    dew: row && dewLevel(row[8], row[6], row[7]),
    wet: wetSpan(dark),
    stars: starView(days, night, lat, lon),
    cloud: row?.[6] ?? null,
    sunset,
    sunrise: rise == null ? null : rise + 1440,
    later: wetSlot ? { at: wetSlot.at, prob: Math.round(wetSlot.s.precipProb ?? 0), snow: snowCode(wetSlot.s.code) || (wetSlot.s.temp ?? 99) <= 1 } : null,
  };
}

/** 1620 → "새벽 3시", 2340 → "낮 3시" */
export function hourWord(at: number): string {
  const h = Math.round(at / H) % 24;
  if (h === 0) return "자정";
  if (h === 12) return "낮 12시";
  if (h < 6) return `새벽 ${h}시`;
  if (h < 12) return `아침 ${h}시`;
  return h < 18 ? `낮 ${h - 12}시` : `저녁 ${h - 12}시`;
}

/** 맨 위 두 문장: 밤 하늘과 추위, 걷는 날의 비·눈. 단정하지 않고 예보만 말한다 */
export function campHeadline(r: CampReport): string {
  const w = r.dark;
  if (!w) return "이 날 밤 예보가 아직 없어요.";
  const out: string[] = [];
  const thunder = (w.code ?? 0) >= 95;
  const kind = w.snow ? "눈" : "비";
  const cold = r.coldest && r.coldest.feels <= 10 ? `${hourWord(r.coldest.at)} 체감 ${r.coldest.feels}°까지 내려가요.` : null;
  const temp = cold ?? ((w.tMin ?? 0) >= 25 ? `밤에도 ${w.tMin}° 아래로 내려가지 않아요.` : `밤 최저기온은 ${w.tMin}°예요.`);
  if (thunder) out.push("밤에 천둥·번개가 칠 수 있어요.", temp);
  else if (r.wet) out.push(`밤에 ${kind}${w.snow ? "이" : "가"} 올 수 있고${w.prob == null ? "" : `(${Math.round(w.prob)}%)`}, ${temp}`);
  else out.push(`${(r.cloud ?? 50) < 30 ? "밤새 맑고" : (r.cloud ?? 50) >= 70 ? "밤새 흐리고" : "밤에 구름이 지나가고"} ${temp}`);

  const wd = `${weekdayName(addDays(r.night, 1))}요일`;
  const gust = hi(nums([r.setup?.gust, w.gust]));
  if (wetSpan(r.packup)) out.push(`${wd} 텐트를 걷을 때 ${r.packup!.snow ? "눈" : "비"} 확률이 ${Math.round(r.packup!.prob ?? 0)}%예요.`);
  else if (gust != null && gust >= 15) out.push(`돌풍이 최대 ${gust}m/s로 불어요.`);
  else if (r.later) out.push(`${wd}은 ${hourWord(r.later.at)}부터 ${r.later.snow ? "눈" : "비"} 확률 ${r.later.prob}%라 그 전에 철수하세요.`);
  else if (wetSpan(r.setup)) out.push(`텐트를 칠 때 ${r.setup!.snow ? "눈" : "비"} 확률이 ${Math.round(r.setup!.prob ?? 0)}%예요.`);
  return out.join(" ");
}

const BED: [max: number, icon: string, title: string][] = [
  [-3, "🛌", "겨울용 침낭과 핫팩"],
  [5, "🛌", "두꺼운 3계절 침낭과 핫팩"],
  [13, "🛌", "3계절 침낭과 긴 옷"],
  [20, "🛌", "얇은 침낭과 겉옷"],
  [Infinity, "🛏️", "얇은 이불과 선풍기"],
];

/** 챙길 것 (잠자리는 늘, 나머지는 예보에 걸릴 때만). 최대 4개 */
export function campPacking(r: CampReport): PackItem[] {
  const w = r.dark;
  if (!w || w.tMin == null) return [];
  const out: PackItem[] = [];
  const [, icon, title] = BED.find(([m]) => w.tMin! <= m)!;
  out.push({ icon, title, why: `밤 기온이 ${w.tMin}°까지 내려가요.` });

  const parts = [
    { name: "설치할 때", w: r.setup },
    { name: "밤", w },
    { name: "철수할 때", w: r.packup },
  ].filter((x): x is { name: string; w: HalfWeather } => x.w != null);
  if (parts.some((x) => (x.w.code ?? 0) >= 95)) out.push({ icon: "📞", title: "캠핑장에 운영 확인", why: "낙뢰 예보라 환불·대피 기준을 미리 물어보세요." });
  const wets = parts.filter((x) => wetSpan(x.w));
  if (wets.length) {
    const top = wets.reduce((a, x) => ((x.w.prob ?? 0) > (a.w.prob ?? 0) ? x : a));
    const why = `${top.name} ${top.w.snow ? "눈" : "비"} 확률이 ${Math.round(top.w.prob ?? 0)}%예요.`;
    out.push(top.w.snow ? { icon: "🧹", title: "눈 털 빗자루와 방수 장갑", why } : { icon: "☔", title: "타프와 방수포, 여벌 옷", why });
  }
  const windy = parts.reduce((a, x) => ((x.w.gust ?? 0) > (a.w.gust ?? 0) ? x : a));
  if ((windy.w.gust ?? 0) >= 10) out.push({ icon: "🪢", title: "긴 펙과 스토퍼 여분", why: `${windy.name} 돌풍이 ${windy.w.gust}m/s로 가장 세요.` });
  if (w.tMin <= 5) out.push({ icon: "🚨", title: "일산화탄소 경보기", why: "텐트 안에서 불이나 난로를 쓰면 환기가 먼저예요." });
  if (!r.wet && r.dew === "heavy") out.push({ icon: "🧽", title: "마른 수건", why: "아침에 텐트가 젖어 있을 수 있어요." });
  if ((r.setup?.feelsMax ?? 0) >= 31) out.push({ icon: "🧊", title: "얼음물과 그늘막", why: `설치할 때 체감 ${r.setup!.feelsMax}°예요.` });
  return out.slice(0, 4);
}

/** 이슬·서리 칸: 큰 글과 설명 */
export function dewText(r: CampReport): { label: string; title: string; note: string } | null {
  const frost = (r.dark?.tMin ?? 9) <= 0;
  const label = frost ? "아침 서리" : "아침 이슬";
  if (r.wet) return { label: "아침 텐트", title: "젖을 수 있음", note: `밤에 ${r.dark!.snow ? "눈" : "비"} 확률이 ${Math.round(r.dark!.prob ?? 0)}%예요.` };
  switch (r.dew) {
    case "heavy":
      return { label, title: "많이 맺힘", note: "공기가 습해 텐트 겉면이 젖을 수 있어요." };
    case "some":
      return { label, title: "조금 맺힘", note: "텐트 겉면을 한 번 닦고 걷으면 돼요." };
    case "none":
      return { label, title: "거의 없음", note: "공기가 건조해 텐트를 마른 채로 걷을 수 있어요." };
    default:
      return null;
  }
}

/** 별 보기 칸 */
export function starText(s: StarView, hm: (min: number) => string): { title: string; note: string } {
  if (!s.span) return s.why === "moon" ? { title: "달이 밝은 밤", note: `달이 ${s.moon}% 차서 밝은 별 위주로 보여요.` } : { title: "구름 많음", note: "밤새 하늘이 열리는 시간이 짧아요." };
  const when = s.side === "after" ? "그 뒤에는" : "그 전에는";
  const tail = s.why === "moon" ? ` ${when} 밝은 달이 떠 있어요.` : s.why === "cloud" ? ` ${when} 구름이 많아요.` : " 밤새 달빛이 약해요.";
  return { title: `${hm(s.span.from)}~${hm(s.span.to)}`, note: `구름 ${s.cloud ?? 0}%.${tail}` };
}

/** 내 캠핑 한 줄 ("밤 체감 -17° · 돌풍 12 · 눈 84%") */
export function campBrief(r: CampReport): string {
  const w = r.dark;
  if (!w) return "";
  return [w.feelsMin == null ? "" : `밤 체감 ${w.feelsMin}°`, w.gust == null ? "" : `돌풍 ${w.gust}`, (w.prob ?? 0) >= 30 ? `${w.snow ? "눈" : "비"} ${Math.round(w.prob!)}%` : ""].filter(Boolean).join(" · ");
}

/** "12/26(토) → 27(일) 1박" */
export function nightLabel(night: string): string {
  const d = (x: string, month: boolean) => `${month ? `${Number(x.slice(5, 7))}/` : ""}${Number(x.slice(8, 10))}(${weekdayName(x)})`;
  const next = addDays(night, 1);
  return `${d(night, true)} → ${d(next, next.slice(5, 7) !== night.slice(5, 7))} 1박`;
}
