import { hikeDates } from "@/lib/hike";
import { addDays } from "@/lib/time";
import type { DayForecast, TideEvent } from "@/lib/weather/types";

/**
 * 물때 탭(/tide, SK 2026-12-29)의 바다 비교와 항구 화면의 물때 곡선.
 * 하루 요약은 collector/weekend.py sea_row와 같은 기준이어야 한다.
 */
export type SeaRow = [
  /** 낮(06~18시) 가장 높은 파도 m */
  wave: number | null,
  /** 낮 가장 센 돌풍 m/s */
  gust: number | null,
  low: string[],
  high: string[],
  /** 해가 떠 있는 동안 가장 많이 빠지는 간조 시각과, 앞선 만조에서 빠지는 높이 m */
  dayLow: string | null,
  drop: number | null,
];

export interface SeaDaysData {
  generated: string;
  dates: string[];
  places: Record<string, (SeaRow | null)[]>;
}

const nums = (xs: (number | null)[]) => xs.filter((x): x is number => x != null);
const round1 = (x: number) => Math.round(x * 10) / 10;

/** 낮 파도·돌풍의 최대 */
export function seaDay(d: DayForecast): { wave: number | null; gust: number | null } {
  const day = d.slots.filter((s) => s.hour >= 6 && s.hour < 18);
  const wave = nums(day.map((s) => s.wave));
  const gust = nums(day.map((s) => s.gust));
  return { wave: wave.length ? round1(Math.max(...wave)) : null, gust: gust.length ? round1(Math.max(...gust)) : null };
}

export function seaRow(days: DayForecast[], date: string): SeaRow | null {
  const i = days.findIndex((d) => d.date === date);
  const d = days[i];
  if (!d) return null;
  const { wave, gust } = seaDay(d);
  const before = days[i - 1]?.tides ?? [];
  let best: { time: string; drop: number } | null = null;
  d.tides.forEach((t, k) => {
    if (t.type !== "low" || t.time < (d.sunrise ?? "06:00") || t.time > (d.sunset ?? "18:00")) return;
    // 앞선 만조. 예보 첫날 새벽이면 뒤 만조로 대신한다
    const top = [...before, ...d.tides.slice(0, k)].reverse().find((x) => x.type === "high") ?? d.tides.slice(k).find((x) => x.type === "high");
    const drop = top ? round1(top.level - t.level) : 0;
    if (!best || drop > best.drop) best = { time: t.time, drop };
  });
  const b = best as { time: string; drop: number } | null;
  const at = (k: TideEvent["type"]) => d.tides.filter((t) => t.type === k).map((t) => t.time);
  return [wave, gust, at("low"), at("high"), b?.time ?? null, b?.drop ?? null];
}

/** 날짜 칩: 오늘·내일과 앞으로 8일 안의 주말·연휴 */
export const seaDates = (today: string) => hikeDates(today, [today, addDays(today, 1)]).filter((d) => d.date <= addDays(today, 8));

export type SeaPick = "wave" | "calm" | "low";
export const SEA_PICKS: { id: SeaPick; label: string }[] = [
  { id: "wave", label: "파도 낮은 곳" },
  { id: "calm", label: "바람 약한 곳" },
  { id: "low", label: "낮에 물 빠지는 곳" },
];

/** 이보다 덜 빠지면(동해) 물이 빠지는 곳으로 보지 않는다 m */
const MIN_DROP = 0.5;

const waveText = (r: SeaRow) => (r[0] == null ? "" : `파도 ${r[0].toFixed(1)}m`);
const gustText = (r: SeaRow) => (r[1] == null ? "" : `돌풍 ${Math.round(r[1])}m/s`);

/** 줄에 보일 숫자. 고른 순서의 값을 먼저 */
export function seaParts(r: SeaRow, pick: SeaPick = "wave"): string[] {
  const xs = pick === "calm" ? [gustText(r), waveText(r)] : pick === "low" && r[4] ? [`낮 간조 ${r[4]}`, `물 ${r[5]!.toFixed(1)}m 빠짐`] : [waveText(r), gustText(r)];
  return xs.filter(Boolean);
}

/** 고른 순서대로. 값이 없는 곳은 뺀다 */
export function rankSeas<T extends { slug: string; name: string }>(items: T[], rowOf: (slug: string) => SeaRow | null, pick: SeaPick): { item: T; row: SeaRow }[] {
  const all = items.flatMap((item) => {
    const row = rowOf(item.slug);
    return row && (pick === "low" ? (row[5] ?? 0) >= MIN_DROP : pick === "calm" ? row[1] != null : row[0] != null) ? [{ item, row }] : [];
  });
  type X = (typeof all)[number];
  const wave = (a: X, b: X) => (a.row[0] ?? 99) - (b.row[0] ?? 99);
  const gust = (a: X, b: X) => (a.row[1] ?? 99) - (b.row[1] ?? 99);
  const drop = (a: X, b: X) => b.row[5]! - a.row[5]!;
  const by = pick === "low" ? [drop, wave] : pick === "calm" ? [gust, wave] : [wave, gust];
  return all.sort((a, b) => by[0](a, b) || by[1](a, b) || a.item.name.localeCompare(b.item.name, "ko"));
}

/* ---------- 물때 곡선 ---------- */

export interface CurveEvent {
  /** 그날 0시부터 센 시간 (전날은 음수) */
  at: number;
  level: number;
  type: TideEvent["type"];
  time: string;
}

const hours = (t: string) => Number(t.slice(0, 2)) + Number(t.slice(3)) / 60;
/** 만조에서 간조까지 보통 6시간 12분 */
const HALF_TIDE = 6.2;

/** 그날 만조·간조와, 0시와 24시까지 곡선을 이을 앞뒤 하나씩. 자료가 두 개보다 적으면 null */
export function tideCurve(days: DayForecast[], date: string): { events: CurveEvent[]; levelAt: (h: number) => number } | null {
  const i = days.findIndex((d) => d.date === date);
  const of = (d: DayForecast | undefined, shift: number) => (d?.tides ?? []).map((t): CurveEvent => ({ at: hours(t.time) + shift, level: t.level, type: t.type, time: t.time }));
  const events = of(days[i], 0);
  if (events.length < 2) return null;
  const [first, second] = events;
  const [prev, last] = events.slice(-2);
  // 예보 첫날·마지막 날은 바로 이웃한 물때가 되풀이된다고 본다
  const head = of(days[i - 1], -24).at(-1) ?? { ...second, at: first.at - HALF_TIDE };
  const tail = of(days[i + 1], 24)[0] ?? { ...prev, at: last.at + HALF_TIDE };
  const line = [head, ...events, tail];
  const levelAt = (h: number) => {
    const k = Math.max(0, Math.min(line.length - 2, line.findIndex((e, n) => n > 0 && h <= e.at) - 1));
    const [a, b] = [line[k], line[k + 1]];
    const x = Math.max(0, Math.min(1, (h - a.at) / (b.at - a.at)));
    return (a.level + b.level) / 2 + ((a.level - b.level) / 2) * Math.cos(Math.PI * x);
  };
  return { events, levelAt };
}
