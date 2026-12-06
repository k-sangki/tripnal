import type { Locale } from "@/lib/i18n";
import { addDays, diffDays, shortDate, weekday } from "@/lib/time";

export const MAX_DAYS = 16;

export interface Period {
  from: string;
  to: string;
}

export type PresetId = "today" | "weekend" | "16d";

export const PRESETS: { id: PresetId; label: string }[] = [
  { id: "today", label: "오늘" },
  { id: "weekend", label: "주말" },
  { id: "16d", label: "16일" },
];

export function lastDay(today: string) {
  return addDays(today, MAX_DAYS - 1);
}

export function presetPeriod(id: PresetId, today: string): Period {
  switch (id) {
    case "today":
      return { from: today, to: today };
    case "16d":
      return { from: today, to: lastDay(today) };
    case "weekend": {
      const w = weekday(today);
      if (w === 0) return { from: today, to: today };
      const sat = addDays(today, 6 - w);
      return { from: sat, to: addDays(sat, 1) };
    }
  }
}

/**
 * 기간 버튼이 고르는 기간. presetPeriod와 같지만 일요일의 "주말"은 오늘 하루(= "오늘" 버튼과 같아
 * 눌러도 반응이 없어 보임) 대신 다음 토·일을 고른다.
 */
export function chipPeriod(id: PresetId, today: string): Period {
  if (id === "weekend" && weekday(today) === 0) {
    const sat = addDays(today, 6);
    return { from: sat, to: addDays(sat, 1) };
  }
  return presetPeriod(id, today);
}

export function matchPreset(p: Period, today: string): PresetId | null {
  return PRESETS.find(({ id }) => {
    const q = chipPeriod(id, today);
    return q.from === p.from && q.to === p.to;
  })?.id ?? null;
}

/** 범위를 오늘~16일 안으로 맞추고 from<=to 보장. 기간이 없거나 잘못된 값이면 기본(주말 버튼과 같은 기간, SK 2026-11-10; 일요일엔 다음 토·일, SK 2026-12-06). */
export function clampPeriod(from: string | null | undefined, to: string | null | undefined, today: string): Period {
  const valid = (s: string | null | undefined): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);
  if (!valid(from) || !valid(to)) return chipPeriod("weekend", today);
  const end = lastDay(today);
  const clamp = (d: string) => (diffDays(today, d) < 0 ? today : diffDays(d, end) < 0 ? end : d);
  let a = clamp(from);
  let b = clamp(to);
  if (diffDays(a, b) < 0) [a, b] = [b, a];
  return { from: a, to: b };
}

export function inPeriod(date: string, p: Period) {
  return diffDays(p.from, date) >= 0 && diffDays(date, p.to) >= 0;
}

/** "10/19(일)~10/21(화) 2박 3일" 같은 표기용 일수 */
export function periodNights(p: Period) {
  const days = diffDays(p.from, p.to) + 1;
  return { days, nights: days - 1 };
}

/** "10/24(토) ~ 10/26(월) · 2박 3일" (영어 "Sat, Oct 24 – Mon, Oct 26 · 3 days", 일본어 "10/24(土)〜10/26(月)・2泊3日") */
export function periodLabel(p: Period, l: Locale = "ko") {
  const { days, nights } = periodNights(p);
  if (days === 1) return shortDate(p.from, l);
  if (l === "en") return `${shortDate(p.from, l)} – ${shortDate(p.to, l)} · ${days} days`;
  if (l === "ja") return `${shortDate(p.from, l)}〜${shortDate(p.to, l)}・${nights}泊${days}日`;
  if (l === "zh") return `${shortDate(p.from, l)}～${shortDate(p.to, l)}・${days}天${nights}夜`;
  return `${shortDate(p.from)} ~ ${shortDate(p.to)} · ${nights}박 ${days}일`;
}
