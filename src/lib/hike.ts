import type { DayRow } from "@/lib/hubDays";
import { isSnow, rankByWeather, rankSky, weekendDays } from "@/lib/hubRank";
import { lastDay } from "@/lib/period";
import { hm, toMin, type PackItem } from "@/lib/teeTime";
import { addDays, shortDate, weekday, weekdayName } from "@/lib/time";
import { HOLIDAYS, isWetDay, subject } from "@/lib/trip";
import type { VerdictDay } from "@/lib/verdict";
import { codeIcon } from "@/lib/weather/codes";
import type { DayForecast, Slot } from "@/lib/weather/types";

/**
 * 등산 탭의 산 비교(/hiking, /hiking/compare)와 산행 화면(/weather/{slug}?hike=YYYY-MM-DD)의 계산 (SK 2026-12-26 시안).
 * 값은 모두 정상 고도로 보정한 예보이고, 산행 시간은 06~18시로 본다.
 */
export const MAX_HIKE_COMPARE = 3;

/** 주소의 hike·d 값. 예보가 있는 날만 */
export function parseHike(s: string | null | undefined, today: string): string | null {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s) || addDays(s, 0) !== s) return null;
  return s >= today && s <= lastDay(today) ? s : null;
}

/** 고를 날짜 칩: 이번·다음 주말과 예보 안에 있는 연휴 평일 (more: 늘 넣을 날) */
export function hikeDates(today: string, more: string[] = []): { date: string; label: string }[] {
  const near = weekendDays(today);
  const weekends = [...near, ...near.filter((d) => d !== today || weekday(d) === 6).map((d) => addDays(d, 7))];
  const off = new Map<string, string>();
  for (const h of HOLIDAYS) for (let d = h.from; d <= h.to; d = addDays(d, 1)) if (weekday(d) % 6) off.set(d, h.label.replace(" 연휴", ""));
  return [...new Set([...more, ...weekends, ...off.keys()])]
    .filter((d) => parseHike(d, today))
    .sort()
    .map((date) => ({ date, label: dateLabel(date, today, off.get(date)) }));
}

function dateLabel(date: string, today: string, holiday?: string): string {
  if (date === today) return `오늘(${weekdayName(date)})`;
  if (date === addDays(today, 1)) return `내일(${weekdayName(date)})`;
  return [shortDate(date), holiday].filter(Boolean).join(" ");
}

/** "설악산 대청봉" → ["설악산", "대청봉"], "정선 백운산" → ["정선 백운산", ""] */
export function mountainName(name: string): [string, string] {
  const [head, ...rest] = name.split(" ");
  return head.endsWith("산") ? [head, rest.join(" ")] : [name, ""];
}

/* ---------- 계산 ---------- */

const nums = (xs: (number | null | undefined)[]) => xs.filter((x): x is number => x != null);
const lo = (xs: number[]) => (xs.length ? Math.min(...xs) : null);
const hi = (xs: number[]) => (xs.length ? Math.max(...xs) : null);
const round = (x: number | null | undefined) => (x == null ? null : Math.round(x));
const round1 = (x: number) => Math.round(x * 10) / 10;

/** 산행 시간의 3시간 칸 (06·09·12·15시) */
const walkSlots = (day: DayForecast | undefined): Slot[] => day?.slots.filter((s) => s.hour >= 6 && s.hour < 18) ?? [];

/** 상고대가 자랄 만한 칸: 영하 2° 아래에서 정상이 구름에 잠기고(시야 1km 안, 이슬점 차 2° 안) 바람이 분다. 관측으로 맞춘 값이 아니라 어림이다 */
const rimeSlot = (s: Slot) =>
  s.temp != null && s.temp <= -2 && s.dew != null && s.temp - s.dew <= 2 && s.visibility != null && s.visibility <= 1 && (s.wind ?? 0) >= 1;

/** 등산홈 순위용 하루 요약. collector/weekend.py hike_row와 같은 기준. 앞 여섯은 다른 탭의 하루 요약(DayRow)과 같다 */
export type HikeRow = [
  code: number | null,
  rain: number,
  prob: number | null,
  gust: number | null,
  tMin: number | null,
  tMax: number | null,
  /** 12시 정상 체감 */
  feels: number | null,
  /** 전날 0시부터 그날 아침 9시까지 온 눈 cm (예보 첫날은 그날 새벽만) */
  fall: number,
  /** 전날 18시부터 아침 9시까지 상고대가 자랄 만한 3시간 칸 수 */
  rime: number,
];

export interface HikeDaysData {
  generated: string;
  dates: string[];
  places: Record<string, (HikeRow | null)[]>;
}

export function hikeRow(days: DayForecast[], date: string): HikeRow | null {
  const i = days.findIndex((d) => d.date === date);
  const walk = walkSlots(days[i]);
  if (walk.length < 4 || walk.every((s) => s.temp == null)) return null;
  const before = [...(days[i - 1]?.slots ?? []), ...days[i].slots.filter((s) => s.hour < 9)];
  const night = [...(days[i - 1]?.slots.filter((s) => s.hour >= 18) ?? []), ...days[i].slots.filter((s) => s.hour < 9)];
  const temps = nums(walk.map((s) => s.temp));
  const gust = hi(nums(walk.map((s) => s.gust)));
  return [
    hi(nums(walk.map((s) => s.code))),
    round1(walk.reduce((a, s) => a + (s.precip ?? 0), 0)),
    round(hi(nums(walk.map((s) => s.precipProb)))),
    gust == null ? null : round1(gust),
    round(lo(temps)),
    round(hi(temps)),
    round(walk.find((s) => s.hour === 12)?.feels),
    round1(before.reduce((a, s) => a + (s.snow ?? 0), 0)),
    night.filter(rimeSlot).length,
  ];
}

export const hikeDayRow = ([code, rain, prob, gust, tMin, tMax]: HikeRow): DayRow => [code, rain, prob, gust, tMin, tMax];
export const hikeDay = ([code, rain, prob, gust, tMin, tMax]: HikeRow): VerdictDay => ({ code, rain, prob, gust, tMin, tMax, wave: null });
/** 산행 시간에 비·눈이 올 만한지. 정상은 양이 적게 나와도 확률이 높으면 젖는 날로 본다 */
export const hikeWet = (r: HikeRow) => isWetDay(hikeDay(r)) || (r[2] ?? 0) >= 60;

export type Bloom = "rime" | "snow" | null;
/** 상고대 조건이면 rime, 전날부터 눈이 3cm쯤 왔으면 snow(눈꽃). 화면에 보이는 반올림한 값으로 가른다 */
export const bloom = (r: HikeRow): Bloom => (r[8] >= 2 ? "rime" : Math.round(r[7]) >= 3 ? "snow" : null);

/* ---------- 순위 ---------- */

export type HikePick = "all" | "calm" | "bloom" | "mild" | "cool";
/** 눈꽃은 겨울에만, 덜 추운·덜 더운 산은 계절에 맞게 하나만 */
export function hikePicks(date: string): { id: HikePick; label: string }[] {
  const m = Number(date.slice(5, 7));
  return [
    { id: "all", label: "전체" },
    { id: "calm", label: "🍃 바람 약한 산" },
    ...(m >= 11 || m <= 3 ? [{ id: "bloom" as const, label: "❄️ 눈꽃·상고대" }] : []),
    m >= 6 && m <= 9 ? { id: "cool", label: "🌿 덜 더운 산" } : { id: "mild", label: "🌡️ 덜 추운 산" },
  ];
}

export const HEIGHTS: { id: string; label: string; ok: (m: number) => boolean }[] = [
  { id: "high", label: "1,000m 넘는 산", ok: (m) => m >= 1000 },
  { id: "mid", label: "500~1,000m", ok: (m) => m >= 500 && m < 1000 },
  { id: "low", label: "500m 아래", ok: (m) => m < 500 },
  { id: "all", label: "모든 높이", ok: () => true },
];

const wetName = (r: HikeRow) => (isSnow(hikeDay(r)) ? "눈" : "비");
const gustText = (r: HikeRow) => (r[3] == null ? "" : `돌풍 ${Math.round(r[3])}m/s`);
const feelsText = (r: HikeRow) => (r[6] == null ? "" : `체감 ${r[6]}°`);
const probText = (r: HikeRow) => `${wetName(r)} ${r[2] ?? 0}%`;
const join = (...xs: string[]) => xs.filter(Boolean).join(" · ");

export interface HikeRank<T> {
  item: T;
  main: string;
  sub: string;
}

/** 고른 조건 순서대로. 눈꽃·상고대는 조건에 맞는 산만, 바람·기온으로 고를 때는 비·눈이 올 만한 산을 뺀다 (모두 그런 날은 그대로 둔다) */
export function rankHikes<T extends { slug: string; name: string; region: string }>(items: T[], rowOf: (slug: string) => HikeRow | null, pick: HikePick): HikeRank<T>[] {
  const all = items.flatMap((item) => {
    const r = rowOf(item.slug);
    return r ? [{ item, r }] : [];
  });
  type X = (typeof all)[number];
  const name = (a: X, b: X) => a.item.name.localeCompare(b.item.name, "ko");
  const dry = all.some((x) => !hikeWet(x.r)) ? all.filter((x) => !hikeWet(x.r)) : all;
  const gust = (a: X, b: X) => (a.r[3] ?? 99) - (b.r[3] ?? 99);
  if (pick === "bloom")
    return all
      .filter((x) => bloom(x.r))
      .sort((a, b) => Number(bloom(b.r) === "rime") - Number(bloom(a.r) === "rime") || b.r[7] - a.r[7] || gust(a, b) || name(a, b))
      .map(({ item, r }) => ({ item, main: bloom(r) === "rime" ? "상고대 조건" : "눈꽃", sub: join(`눈 ${Math.round(r[7])}cm`, gustText(r)) }));
  if (pick === "calm")
    return dry
      .filter((x) => x.r[3] != null)
      .sort((a, b) => gust(a, b) || name(a, b))
      .map(({ item, r }) => ({ item, main: gustText(r), sub: join(feelsText(r), probText(r)) }));
  if (pick === "all")
    return rankByWeather(
      all.map((x) => ({ ...x.item, x, day: hikeDay(x.r) })),
      "hiking",
      "active",
    ).map(({ x: { item, r }, day }) => ({ item, main: `${codeIcon(rankSky(day))} ${feelsText(r)}`, sub: join(gustText(r), probText(r)) }));
  const sign = pick === "mild" ? -1 : 1;
  return dry
    .filter((x) => x.r[6] != null)
    .sort((a, b) => sign * (a.r[6]! - b.r[6]!) || gust(a, b) || name(a, b))
    .map(({ item, r }) => ({ item, main: feelsText(r), sub: join(gustText(r), probText(r)) }));
}

/** 내 산행 한 줄 ("정상 체감 -24° · 돌풍 18m/s") */
export const hikeBrief = (r: HikeRow) => join(r[6] == null ? "" : `정상 ${feelsText(r)}`, gustText(r));

/* ---------- 산행 화면·비교 ---------- */

export interface HikeReport {
  date: string;
  row: HikeRow;
  walk: Slot[];
  /** 06~15시 중 바람이 뚜렷하게 약한 칸의 시작 시각. 차이가 1.5m/s보다 작으면 null */
  calm: number | null;
  feels: [lo: number, hi: number] | null;
  gust: [lo: number, hi: number] | null;
  /** 산행 시간 가장 짧은 시야 km */
  visibility: number | null;
  /** 아침 6시 정상 기온 */
  morning: number | null;
  /** 새벽 가장 짧은 시야 km */
  dawnVisibility: number | null;
  /** 눈 온 양이 전날부터 센 값인지 (예보 첫날이면 새벽부터) */
  sinceYesterday: boolean;
  cloud: number | null;
  sunrise: string | null;
  sunset: string | null;
  /** 하산을 끝낼 때: 해 지기 1시간 전 */
  down: string | null;
}

export function hikeReport(days: DayForecast[], date: string): HikeReport | null {
  const row = hikeRow(days, date);
  if (!row) return null;
  const i = days.findIndex((d) => d.date === date);
  const day = days[i];
  const walk = walkSlots(day);
  const gusts = nums(walk.map((s) => s.gust));
  const feels = nums(walk.map((s) => s.feels));
  const climb = walk.filter((s) => s.hour < 15 && s.gust != null).sort((a, b) => a.gust! - b.gust!);
  const clouds = nums(walk.map((s) => s.cloud));
  const sunset = toMin(day.sunset);
  return {
    date,
    row,
    walk,
    calm: climb.length > 1 && climb[climb.length - 1].gust! - climb[0].gust! >= 1.5 ? climb[0].hour : null,
    feels: feels.length ? [Math.round(Math.min(...feels)), Math.round(Math.max(...feels))] : null,
    gust: gusts.length ? [Math.round(Math.min(...gusts)), Math.round(Math.max(...gusts))] : null,
    visibility: lo(nums(walk.map((s) => s.visibility))),
    morning: round(day.slots.find((s) => s.hour === 6)?.temp),
    dawnVisibility: lo(nums(day.slots.filter((s) => s.hour < 9).map((s) => s.visibility))),
    sinceYesterday: i > 0,
    cloud: clouds.length ? clouds.reduce((a, b) => a + b, 0) / clouds.length : null,
    sunrise: day.sunrise ?? null,
    sunset: day.sunset ?? null,
    down: sunset == null ? null : hm(sunset - 60),
  };
}

/** 9 → "09~12시" */
export const slotHours = (hour: number) => `${String(hour).padStart(2, "0")}~${String(hour + 3).padStart(2, "0")}시`;
/** 0.24 → "200m", 24 → "20km 넘음" */
export const sightText = (km: number | null) => (km == null ? "-" : km > 20 ? "20km 넘음" : km < 1 ? `${Math.max(100, Math.round(km * 10) * 100)}m` : `${Math.round(km)}km`);
const between = (a: number, b: number, unit: string) => (a === b ? `${a}${unit}` : `${a}${unit}에서 ${b}${unit}`);

/** 산행 화면 맨 위 문장: 하늘과 정상 체감, 바람, 눈꽃 */
export function hikeHeadline(r: HikeReport): string {
  const [code, , prob] = r.row;
  const out: string[] = [];
  const feels = r.feels ? `정상 체감은 ${between(...r.feels, "°")}예요.` : "";
  const kind = wetName(r.row);
  if ((code ?? 0) >= 95) out.push("산행 시간에 천둥·번개가 칠 수 있어요.", feels);
  else if (hikeWet(r.row)) out.push(`산행 시간에 ${kind}${kind === "눈" ? "이" : "가"} 올 수 있고${prob == null ? "" : `(${prob}%)`}, ${feels}`);
  else out.push(`${(r.cloud ?? 50) < 30 ? "맑고" : (r.cloud ?? 50) >= 70 ? "흐리고" : "구름이 지나가고"} ${feels}`);
  if (r.gust) out.push(r.calm != null ? `돌풍은 ${slotHours(r.calm)}에 가장 약하고 최대 ${r.gust[1]}m/s까지 불어요.` : `돌풍은 종일 최대 ${r.gust[1]}m/s 안팎이에요.`);
  if (bloom(r.row) === "rime") out.push("밤새 구름에 잠겨 상고대가 필 조건이에요.");
  else if (bloom(r.row) === "snow") out.push(`${r.sinceYesterday ? "전날부터" : "새벽부터"} 눈이 ${Math.round(r.row[7])}cm 와서 눈꽃을 볼 수 있어요.`);
  return out.filter(Boolean).join(" ");
}

/** 비교 화면 맨 위 문장: 눈꽃이나 비·눈, 그리고 바람 */
export function hikeCompareLine(items: { name: string; r: HikeReport }[]): string {
  if (items.length < 2) return "산을 더 넣으면 나란히 볼 수 있어요.";
  const out: string[] = [];
  const names = (xs: typeof items) => subject(xs.map((x) => x.name).join("·"));
  const rime = items.filter((x) => bloom(x.r.row) === "rime");
  const wet = items.filter((x) => hikeWet(x.r.row));
  if (rime.length) out.push(`${names(rime)} 상고대가 필 조건이에요.`);
  if (wet.length) out.push(`${wet.length === items.length ? "모두" : names(wet)} 산행 시간에 ${wet.some((x) => wetName(x.r.row) === "눈") ? "눈" : "비"} 올 확률이 ${wet.length > 1 ? "최대 " : ""}${Math.max(...wet.map((x) => x.r.row[2] ?? 0))}%예요.`);
  else if (!rime.length) out.push(`${items.some((x) => wetName(x.r.row) === "눈") ? "눈" : "비"} 올 확률은 모두 ${Math.max(...items.map((x) => x.r.row[2] ?? 0))}% 안쪽이에요.`);
  const byGust = items.filter((x) => x.r.gust).sort((a, b) => a.r.gust![1] - b.r.gust![1]);
  if (byGust.length > 1) {
    const [a, b] = [byGust[0], byGust[byGust.length - 1]];
    const [least, most] = [a.r.gust![1], b.r.gust![1]];
    out.push(most - least >= 2 ? `돌풍은 ${a.name} 최대 ${least}m/s, ${b.name} 최대 ${most}m/s예요.` : `돌풍은 모두 최대 ${most}m/s 안팎이에요.`);
  }
  return out.join(" ");
}

const WEAR: [max: number, icon: string, title: string][] = [
  [-15, "🧤", "두꺼운 패딩·방한모·장갑"],
  [-3, "🧤", "패딩·방풍 겉옷·장갑"],
  [5, "🧥", "플리스와 방풍 겉옷"],
  [14, "🧥", "긴팔과 바람막이"],
  [Infinity, "👕", "반팔과 얇은 바람막이"],
];

/** 챙길 것 (옷은 늘, 나머지는 예보에 걸릴 때만). 최대 4개 */
export function hikePacking(r: HikeReport): PackItem[] {
  if (!r.feels) return [];
  const [code, , prob, , , tMax, , fall] = r.row;
  const [low, high] = r.feels;
  const [, icon, title] = WEAR.find(([m]) => low <= m)!;
  const out: PackItem[] = [{ icon, title, why: low <= 14 ? `정상 체감이 ${low}°까지 내려가요.` : `정상 체감이 ${low}~${high}°예요.` }];
  if ((code ?? 0) >= 95) out.push({ icon: "⚡", title: "낙뢰 때 내려올 길", why: "천둥·번개 예보라 능선과 정상 바위를 피할 길을 정해 두세요." });
  const icy = fall >= 1 || (tMax ?? 9) <= 0;
  if (icy) out.push({ icon: "🥾", title: fall >= 1 ? "아이젠·스패츠" : "아이젠", why: fall >= 1 ? `${r.sinceYesterday ? "전날부터" : "새벽부터"} 눈이 ${Math.round(fall)}cm 와요.` : "정상 기온이 종일 영하라 언 길이 있을 수 있어요." });
  if (hikeWet(r.row) && !icy) out.push({ icon: "☔", title: "우비와 여벌 양말", why: `산행 시간에 ${wetName(r.row)} 확률이 ${prob ?? 0}%예요.` });
  if (high >= 28) out.push({ icon: "💧", title: "물과 이온음료 넉넉히", why: `정상 체감이 ${high}°까지 올라요.` });
  if ((toMin(r.sunset) ?? 1440) < 18 * 60 + 30) out.push({ icon: "🔦", title: "헤드랜턴", why: `해가 ${r.sunset}에 져요.` });
  return out.slice(0, 4);
}

/** 국립공원공단이 관리하는 산 (탐방로 통제 안내 링크). 한라산은 제주도가 관리해 뺀다 */
const KNPS = new Set([
  "seoraksan-daecheongbong",
  "jirisan-cheonwangbong",
  "bukhansan-baegundae",
  "dobongsan-jaunbong",
  "deogyusan-hyangjeokbong",
  "jeoksangsan",
  "odaesan-birobong",
  "gyebangsan",
  "taebaeksan",
  "sobaeksan-birobong",
  "mudeungsan",
  "chiaksan-birobong",
  "gayasan",
  "gyeryongsan",
  "naejangsan",
  "baegamsan",
  "byeonsan",
  "songnisan",
  "woraksan",
  "wolchulsan",
  "juwangsan",
  "palgongsan",
  "jeombongsan",
  "dorak-san",
  "hwangjangsan",
  "daeyasan",
  "namhae-geumsan",
  "paryeongsan",
  "hongdo-gitdaebong",
]);
export const KNPS_CONTROL_URL = "https://www.knps.or.kr/front/portal/safe/acsCtrList.do?menuNo=8000340";
export const isKnps = (slug: string) => KNPS.has(slug);
