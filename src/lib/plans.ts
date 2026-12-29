import { campReport, parseNight } from "@/lib/campNight";
import { hikeRow, parseHike, hikeDay } from "@/lib/hike";
import type { Hike } from "@/lib/hikes";
import { daySummaries, rowDay, toHubDays } from "@/lib/hubDays";
import { isSnow } from "@/lib/hubRank";
import { muldae } from "@/lib/muldae";
import type { Round } from "@/lib/rounds";
import type { SavedSea } from "@/lib/seas";
import type { Stay } from "@/lib/stays";
import { parseTee, roundReport } from "@/lib/teeTime";
import { addDays, diffDays, weekdayName } from "@/lib/time";
import { nightsText, tripLabel, tripNormal, tripQuery, tripWeather, degrees, usualWet, type MonthRow } from "@/lib/trip";
import type { SavedTrip } from "@/lib/trips";
import type { DayForecast } from "@/lib/weather/types";

/**
 * 메인 "다가오는 일정" (SK 2026-12-29): 탭마다 저장한 일정을 한곳에 가까운 순으로 모으고,
 * 지난번 본 뒤 예보 숫자가 눈에 띄게 달라졌으면 그 하나를 보여 준다.
 */
export type PlanKind = "golf" | "hike" | "camp" | "trip" | "sea";

export interface Plan {
  kind: PlanKind;
  /** 저장한 예보 값을 찾는 이름 */
  key: string;
  slug: string;
  title: string;
  /** 시작 날짜 */
  date: string;
  /** 여행 마지막 날 */
  to?: string;
  /** 티오프 "YYYY-MM-DDTHH:mm" */
  tee?: string;
  href: string;
}

/** 예보를 부를 좌표 (/api/plan-spots) */
export interface PlanSpot {
  lat: number;
  lon: number;
  elevation?: number;
  months?: readonly MonthRow[];
}

/** /api/plan-spots 응답에서 그 일정의 이름. 국내 장소와 해외 도시의 주소가 겹쳐도 섞이지 않게 */
export const spotKey = (p: Plan) => (p.kind === "trip" ? `t/${p.slug}` : p.slug);

export function spotsUrl(plans: Plan[]): string {
  const pick = (trip: boolean) => [...new Set(plans.filter((p) => (p.kind === "trip") === trip).map((p) => p.slug))].sort().join(",");
  return `/api/plan-spots?s=${pick(false)}&t=${pick(true)}`;
}

export interface PlanStores {
  rounds: Round[];
  hikes: Hike[];
  stays: Stay[];
  trips: SavedTrip[];
  seas: SavedSea[];
}

export function plansOf({ rounds, hikes, stays, trips, seas }: PlanStores): Plan[] {
  const all: Plan[] = [
    ...rounds.map((r): Plan => ({ kind: "golf", key: `golf ${r.slug} ${r.tee}`, slug: r.slug, title: `⛳ ${r.name} ${r.tee.slice(11)}`, date: r.tee.slice(0, 10), tee: r.tee, href: `/weather/${r.slug}?tee=${r.tee}` })),
    ...hikes.map((h): Plan => ({ kind: "hike", key: `hike ${h.slug} ${h.date}`, slug: h.slug, title: `⛰️ ${h.name}`, date: h.date, href: `/weather/${h.slug}?hike=${h.date}` })),
    ...stays.map((s): Plan => ({ kind: "camp", key: `camp ${s.slug} ${s.night}`, slug: s.slug, title: `🏕️ ${s.name} 1박`, date: s.night, href: `/weather/${s.slug}?night=${s.night}` })),
    ...trips.map((t): Plan => ({ kind: "trip", key: `trip ${t.slug} ${t.from} ${t.to}`, slug: t.slug, title: `✈️ ${t.name} ${nightsText(t).split(" ")[0]}`, date: t.from, to: t.to, href: `/overseas/${t.slug}${tripQuery(t)}` })),
    ...seas.flatMap((s): Plan[] => (s.date ? [{ kind: "sea", key: `sea ${s.slug} ${s.date}`, slug: s.slug, title: `🎣 ${s.name}`, date: s.date, href: `/weather/${s.slug}?from=${s.date}&to=${s.date}` }] : [])),
  ];
  const at = (p: Plan) => p.tee ?? p.date;
  return all.sort((a, b) => at(a).localeCompare(at(b)));
}

/** 날짜 칸 두 줄: ["D-4", "토"] */
export function planWhen(p: Plan, today: string): [string, string] {
  const n = diffDays(today, p.date);
  if (n < 0) return ["여행", "중"];
  return [n === 0 ? "오늘" : `D-${n}`, weekdayName(p.date)];
}

/** 지난번과 견줄 값 */
export type PlanValues = Partial<Record<"feels" | "gust" | "prob" | "wave" | "hi" | "wet", number>>;

export interface PlanWeather {
  /** " · "로 이어 붙일 글 */
  parts: string[];
  values: PlanValues;
  snow: boolean;
}

const lo = (xs: (number | null | undefined)[]) => (xs.some((x) => x != null) ? Math.min(...xs.filter((x): x is number => x != null)) : null);
const hi = (xs: (number | null | undefined)[]) => (xs.some((x) => x != null) ? Math.max(...xs.filter((x): x is number => x != null)) : null);
const some = (v: Record<string, number | null>): PlanValues => Object.fromEntries(Object.entries(v).filter(([, x]) => x != null)) as PlanValues;
const round = (x: number | null) => (x == null ? null : Math.round(x));

/** 저장한 일정의 그 시간 날씨. 16일 예보 밖이면 null */
export function planWeather(p: Plan, days: DayForecast[], at: { lat: number; lon: number }, today: string): PlanWeather | null {
  const text = (feels: string, gust: number | null, prob: number | null, snow: boolean, feelsMin: number | null): PlanWeather | null => {
    const parts = [feels, gust == null ? "" : `돌풍 ${gust}m/s`, prob == null ? "" : `${snow ? "눈" : "비"} ${prob}%`].filter(Boolean);
    return parts.length ? { parts, snow, values: some({ feels: feelsMin, gust, prob }) } : null;
  };
  if (p.kind === "golf") {
    const tee = parseTee(p.tee, today);
    if (!tee) return null;
    const r = roundReport(days, tee);
    const halves = [r.front, r.back].filter((h) => h != null);
    if (!halves.length) return null;
    const [a, b] = [lo(halves.map((h) => h.feelsMin)), hi(halves.map((h) => h.feelsMax))];
    const wet = halves.reduce((x, h) => ((h.prob ?? 0) > (x.prob ?? 0) ? h : x));
    return text(a == null || b == null ? "" : `체감 ${degrees(a, b)}`, round(hi(halves.map((h) => h.gust))), round(wet.prob), wet.snow, a);
  }
  if (p.kind === "hike") {
    const row = parseHike(p.date, today) ? hikeRow(days, p.date) : null;
    return row && text(row[6] == null ? "" : `정상 체감 ${row[6]}°`, round(row[3]), row[2], isSnow(hikeDay(row)), row[6]);
  }
  if (p.kind === "camp") {
    const w = parseNight(p.date, today) ? campReport(days, p.date, at.lat, at.lon).dark : null;
    return w && text(w.feelsMin == null ? "" : `밤 체감 ${w.feelsMin}°`, round(w.gust), round(w.prob), w.snow, w.feelsMin);
  }
  if (p.kind === "sea") {
    const d = days.find((x) => x.date === p.date);
    if (!d) return null;
    const { wave, gust } = seaValues(d);
    const parts = [muldae(p.date), wave == null ? "" : `파도 ${wave.toFixed(1)}m`, gust == null ? "" : `돌풍 ${gust}m/s`].filter(Boolean);
    return { parts, snow: false, values: some({ wave, gust }) };
  }
  const from = p.date < today ? today : p.date;
  const rows = toHubDays("", { x: daySummaries(days) }, from, p.to!).places.x;
  // 여행 날짜가 모두 예보 안에 있을 때만 (예보와 평년을 섞지 않는다)
  const w = rows.length === diffDays(from, p.to!) + 1 && rows.every((r) => r) ? tripWeather(rows.map((r) => rowDay(r!))) : null;
  return w && { parts: [`낮 ${degrees(...w.hi)}`, `${w.snow ? "눈" : "비"} ${w.wet}일`], snow: w.snow, values: { hi: w.hi[1], wet: w.wet } };
}

/** 낮(06~18시) 가장 높은 파도와 가장 센 돌풍 */
export function seaValues(d: DayForecast): { wave: number | null; gust: number | null } {
  const day = d.slots.filter((s) => s.hour >= 6 && s.hour < 18);
  const wave = hi(day.map((s) => s.wave));
  return { wave: wave == null ? null : Math.round(wave * 10) / 10, gust: round(hi(day.map((s) => s.gust))) };
}

/** 예보가 아직 없는 여행: 날짜와 평년값 */
export function planNormal(p: Plan, months: readonly MonthRow[] | undefined): string[] {
  if (p.kind !== "trip") return [];
  const t = { from: p.date, to: p.to! };
  const n = months && tripNormal(months, t);
  return [tripLabel(t), ...(n ? [`평년 낮 ${n.hi}°`, `비 오는 날 ${usualWet(n.wet)}`] : [])];
}

/** 이만큼 달라져야 알린다 */
const STEP: Record<keyof PlanValues, number> = { feels: 4, gust: 3, prob: 20, wave: 0.5, hi: 4, wet: 2 };

/** 지난번 본 값과 견줘 가장 크게 달라진 하나: "돌풍 8 → 11m/s" */
export function planChange(before: PlanValues, w: PlanWeather): string | null {
  const wet = w.snow ? "눈" : "비";
  const line: Record<keyof PlanValues, (a: number, b: number) => string> = {
    feels: (a, b) => `체감 ${a} → ${b}°`,
    gust: (a, b) => `돌풍 ${a} → ${b}m/s`,
    prob: (a, b) => `${wet} ${a} → ${b}%`,
    wave: (a, b) => `파도 ${a.toFixed(1)} → ${b.toFixed(1)}m`,
    hi: (a, b) => `낮 최고 ${a} → ${b}°`,
    wet: (a, b) => `${wet} ${a} → ${b}일`,
  };
  let best: { by: number; text: string } | null = null;
  for (const k of Object.keys(STEP) as (keyof PlanValues)[]) {
    const [a, b] = [before[k], w.values[k]];
    if (a == null || b == null) continue;
    // 0.1 단위 값의 소수 오차로 기준에 못 미치지 않게
    const by = Math.abs(b - a) / STEP[k] + 1e-9;
    if (by >= 1 && (!best || by > best.by)) best = { by, text: line[k](a, b) };
  }
  return best?.text ?? null;
}

/* ---------- 지난번 본 값 (브라우저에만) ---------- */

export interface Seen {
  /** 견줄 값: 지난 방문 때 마지막으로 본 값 */
  base: PlanValues;
  last: PlanValues;
  /** 마지막으로 본 시각 ms */
  at: number;
}

/** 이보다 오래 지나 다시 열면 새 방문으로 보고, 지난번에 본 값을 기준으로 삼는다 */
export const NEW_VISIT_MS = 60 * 60 * 1000;

export function seeNow(prev: Seen | undefined, values: PlanValues, now: number): Seen {
  if (!prev) return { base: values, last: values, at: now };
  return { base: now - prev.at > NEW_VISIT_MS ? prev.last : prev.base, last: values, at: now };
}

const SEEN_KEY = "tripnal:seen";

function readSeen(): Record<string, Seen> {
  try {
    const x: unknown = JSON.parse(window.localStorage.getItem(SEEN_KEY) ?? "{}");
    return x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, Seen>) : {};
  } catch {
    return {};
  }
}

/** 지금 본 값을 적어 두고, 지난번 본 값을 돌려준다. 지난 일정의 값은 지운다 */
export function markSeen(key: string, values: PlanValues, alive: string[], now = Date.now()): PlanValues {
  const all = readSeen();
  const next = seeNow(all[key]?.base && all[key]?.last ? all[key] : undefined, values, now);
  const kept = Object.fromEntries(Object.entries(all).filter(([k]) => alive.includes(k)));
  try {
    window.localStorage.setItem(SEEN_KEY, JSON.stringify({ ...kept, [key]: next }));
  } catch {
    // 저장이 막힌 브라우저
  }
  return next.base;
}

/** 예보를 받을 수 있는 일정인지 (16일 안) */
export const inForecast = (p: Plan, today: string) => (p.to ?? p.date) <= addDays(today, 15);
