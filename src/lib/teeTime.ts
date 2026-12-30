import { MAX_DAYS } from "@/lib/period";
import { addDays, diffDays } from "@/lib/time";
import type { DayForecast, Slot } from "@/lib/weather/types";

/**
 * 골프장 티타임 화면(/weather/{slug}?tee=YYYY-MM-DDTHH:mm, SK 2026-12-25)의 계산.
 * 시각은 모두 한국 시간이고, 분은 티오프 날짜 0시부터 센다 (자정을 넘기면 1440 이상).
 */

/** 예상 진행 시간: 전반·후반 각 2시간 15분, 사이 휴식 10분 */
export const HALF_MIN = 135;
export const BREAK_MIN = 10;

export interface Tee {
  /** YYYY-MM-DD */
  date: string;
  min: number;
}

const TEE = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d)$/;

/** 주소의 tee 값. 형식이 틀리거나 오늘~예보 마지막 날을 벗어나면 null (평소 화면을 보여 준다) */
export function parseTee(s: string | null | undefined, today: string): Tee | null {
  const m = TEE.exec(s ?? "");
  if (!m) return null;
  const date = m[1];
  if (addDays(date, 0) !== date || date < today || date > addDays(today, MAX_DAYS - 1)) return null;
  return { date, min: Number(m[2]) * 60 + Number(m[3]) };
}

/** 720 → "12:00" (자정을 넘기면 다음 날 시각) */
export function hm(min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

export function toMin(t: string | null | undefined): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(t ?? "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

export const teeParam = (t: Tee) => `${t.date}T${hm(t.min)}`;

/** 65 → "1시간 5분" */
export function duration(min: number): string {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return [h ? `${h}시간` : "", m || !h ? `${m}분` : ""].filter(Boolean).join(" ");
}

/** 오늘·내일·모레·N일 뒤 */
export function dayAway(date: string, today: string): string {
  const n = diffDays(today, date);
  return ["오늘", "내일", "모레"][n] ?? `${n}일 뒤`;
}

export interface Span {
  from: number;
  to: number;
}

export function roundPlan(tee: Tee): { front: Span; back: Span; finish: number } {
  const front = { from: tee.min, to: tee.min + HALF_MIN };
  const back = { from: front.to + BREAK_MIN, to: front.to + BREAK_MIN + HALF_MIN };
  return { front, back, finish: back.to };
}

export interface HalfWeather extends Span {
  tMin: number | null;
  tMax: number | null;
  feelsMin: number | null;
  feelsMax: number | null;
  /** 그 시간만큼 나눈 강수량 mm */
  rain: number;
  prob: number | null;
  snow: boolean;
  gust: number | null;
  windDir: number | null;
  code: number | null;
  isDay: boolean;
  /** 가시거리 km */
  visibility: number | null;
}

const SLOT = 180;
const nums = (xs: (number | null | undefined)[]) => xs.filter((x): x is number => x != null);
const lo = (xs: number[]) => (xs.length ? Math.min(...xs) : null);
const hi = (xs: number[]) => (xs.length ? Math.max(...xs) : null);

/** 3시간 칸 예보에서 한 구간의 날씨. 기온·체감은 칸 사이를 이어서 읽고, 강수량은 겹친 시간만큼만 센다 */
export function spanWeather(days: DayForecast[], date: string, span: Span): HalfWeather | null {
  const pts = days.flatMap((d) => d.slots.map((s) => ({ at: diffDays(date, d.date) * 1440 + s.hour * 60, s }))).sort((a, b) => a.at - b.at);
  const over = pts
    .map((p) => ({ ...p, share: Math.min(span.to, p.at + SLOT) - Math.max(span.from, p.at) }))
    .filter((p) => p.share > 0);
  if (!over.length) return null;

  const at = (x: number, key: "temp" | "feels") => {
    const a = pts.findLast((p) => p.at <= x) ?? over[0];
    const b = pts.find((p) => p.at > x);
    const va = a.s[key];
    const vb = b?.s[key];
    if (va == null || vb == null || !b || b.at - a.at > 360 || x < a.at) return va;
    return va + ((vb - va) * (x - a.at)) / (b.at - a.at);
  };
  const series = (key: "temp" | "feels") =>
    nums([at(span.from, key), ...pts.filter((p) => p.at > span.from && p.at < span.to).map((p) => p.s[key]), at(span.to, key)]).map((x) => Math.round(x));

  const temps = series("temp");
  const feels = series("feels");
  // 몇 분만 걸친 칸의 하늘은 대표로 쓰지 않는다
  const main = over.filter((p) => p.share >= 30);
  const sky = (main.length ? main : over).map((p) => p.s);
  const rain = Math.round(over.reduce((a, p) => a + ((p.s.precip ?? 0) * p.share) / SLOT, 0) * 10) / 10;
  const prob = hi(nums(over.map((p) => p.s.precipProb)));
  const worst = hi(nums(sky.map((s) => s.code)));
  const snow = (worst != null && ((worst >= 71 && worst <= 77) || worst === 85 || worst === 86)) || (hi(temps) ?? 99) <= 1;
  const top = over.reduce<Slot>((a, p) => ((p.s.gust ?? -1) > (a.gust ?? -1) ? p.s : a), over[0].s);
  // 양은 적어도 올 확률이 높으면 비·눈 그림으로
  const code = worst != null && worst < 51 && (prob ?? 0) >= 60 && over.some((p) => (p.s.precip ?? 0) > 0) ? (snow ? 71 : 61) : worst;
  return {
    ...span,
    tMin: lo(temps),
    tMax: hi(temps),
    feelsMin: lo(feels),
    feelsMax: hi(feels),
    rain,
    prob,
    snow,
    gust: top.gust == null ? null : Math.round(top.gust),
    windDir: top.windDir,
    code,
    isDay: sky[0].isDay,
    visibility: lo(nums(over.map((p) => p.s.visibility))),
  };
}

export interface RoundReport {
  tee: Tee;
  plan: { front: Span; back: Span };
  front: HalfWeather | null;
  back: HalfWeather | null;
  finish: number;
  sunrise: number | null;
  sunset: number | null;
  /** 해 질 무렵이나 그 뒤에 시작하는 야간 라운드 */
  night: boolean;
  /** 그날 최고기온 */
  dayMax: number | null;
}

export function roundReport(days: DayForecast[], tee: Tee): RoundReport {
  const plan = roundPlan(tee);
  const day = days.find((d) => d.date === tee.date);
  const sunset = toMin(day?.sunset);
  const sunrise = toMin(day?.sunrise);
  // 낮·밤 그림은 3시간 칸 시작 시각이 아니라 그 구간 가운데에 해가 떠 있는지로 정한다
  const half = (span: Span): HalfWeather | null => {
    const w = spanWeather(days, tee.date, span);
    const mid = (span.from + span.to) / 2;
    return w && sunrise != null && sunset != null ? { ...w, isDay: mid >= sunrise && mid < sunset } : w;
  };
  return {
    tee,
    plan,
    front: half(plan.front),
    back: half(plan.back),
    finish: plan.finish,
    sunrise,
    sunset,
    night: sunset != null && tee.min >= sunset - 60,
    dayMax: day?.tMax ?? null,
  };
}

const wet = (h: HalfWeather | null) => !!h && ((h.prob ?? 0) >= 60 || h.rain >= 1);
const where = (a: boolean, b: boolean) => (a && b ? "라운드 내내" : a ? "전반에" : "후반에");

/** 맨 위 한두 문장. 단정하지 않고 예보와 해 시간만 말한다 */
export function headline(r: RoundReport): string {
  const halves = [r.front, r.back].filter((h): h is HalfWeather => h != null);
  if (!halves.length) return "이 시간대 예보가 아직 없어요.";
  const out: string[] = [];
  const has = (f: (h: HalfWeather) => boolean): [boolean, boolean] => [!!r.front && f(r.front), !!r.back && f(r.back)];
  const [tf, tb] = has((h) => (h.code ?? 0) >= 95);
  const [wf, wb] = [wet(r.front), wet(r.back)];
  const [ff, fb] = has((h) => h.visibility != null && h.visibility < 1);
  if (tf || tb) out.push(`${where(tf, tb)} 천둥·번개가 칠 수 있어요.`);
  else if (wf || wb) {
    const snow = [wf ? r.front : null, wb ? r.back : null].every((h) => !h || h.snow);
    out.push(`${where(wf, wb)} ${snow ? "눈이 날릴" : "비가 올"} 수 있어요.`);
  }
  if (ff || fb) out.push(`${where(ff, fb)} 안개가 짙을 수 있어요.`);

  const left = r.sunset == null ? null : r.sunset - r.finish;
  if (r.night) out.push(`야간 라운드예요. 해는 ${hm(r.sunset!)}에 져요.`);
  else if (left != null && left < 0) out.push(`끝나기 ${duration(-left)} 전에 해가 져요.`);
  else if (left != null && left < 60) out.push(`끝날 무렵 해 지기까지 ${duration(left)} 남아요.`);
  if (r.sunrise != null && r.tee.min < r.sunrise) out.push(`티오프는 해 뜨기 ${duration(r.sunrise - r.tee.min)} 전이에요.`);

  const gust = hi(nums(halves.map((h) => h.gust)));
  if (gust != null && gust >= 10) out.push(`돌풍이 최대 ${gust}m/s로 불어요.`);
  const cold = lo(nums(halves.map((h) => h.feelsMin)));
  const hot = hi(nums(halves.map((h) => h.feelsMax)));
  if (cold != null && cold <= -5) out.push(`체감온도가 ${cold}°까지 내려가요.`);
  if (hot != null && hot >= 31) out.push(`체감온도가 ${hot}°까지 올라가요.`);
  if (!out.length) {
    out.push("비 예보가 약하고 바람도 세지 않아요.");
    if (left != null) out.push(`끝나고 해 지기까지 ${duration(left)} 남아요.`);
  }
  return out.slice(0, 2).join(" ");
}

export interface PackItem {
  icon: string;
  title: string;
  why: string;
}

const WEAR: [max: number, icon: string, title: string][] = [
  [-5, "🧥", "패딩·기모 바지·넥워머·핫팩"],
  [3, "🧥", "경량 패딩·기모 바지·겨울 장갑"],
  [10, "🧶", "니트·바람막이 겹쳐 입기"],
  [17, "🧶", "긴팔에 조끼나 얇은 바람막이"],
  [24, "👕", "긴팔 한 장, 더우면 반팔"],
  [Infinity, "👕", "반팔·모자·자외선 차단제"],
];

/** 체감온도에 맞는 골프 옷차림 */
export function wearFor(feels: number): { icon: string; title: string } {
  const [, icon, title] = WEAR.find(([max]) => feels <= max)!;
  return { icon, title };
}

/** 챙길 것 (옷차림은 늘, 나머지는 예보에 걸릴 때만). 최대 4개 */
export function packing(r: RoundReport): PackItem[] {
  const halves = [r.front, r.back].filter((h): h is HalfWeather => h != null);
  const min = lo(nums(halves.map((h) => h.feelsMin)));
  const max = hi(nums(halves.map((h) => h.feelsMax)));
  if (min == null || max == null) return [];
  const out: PackItem[] = [];
  const { icon, title } = wearFor(min);
  out.push({ icon, title, why: min === max ? `라운드 내내 체감 ${min}°예요.` : `체감 ${min}°에서 ${max}° 사이예요.` });

  const wets = halves.filter(wet);
  const part = (h: HalfWeather) => (h === r.front ? "전반" : "후반");
  if (wets.length) {
    const w = wets.reduce((a, h) => ((h.prob ?? 0) > (a.prob ?? 0) ? h : a));
    const why = `${wets.length === 2 ? "전반·후반 모두" : part(w)} ${w.snow ? "눈" : "비"} 확률이 ${w.prob == null ? "높아요" : `최고 ${Math.round(w.prob)}%예요`}.`;
    out.push(wets.every((h) => h.snow) ? { icon: "🟠", title: "컬러볼과 방수 장갑", why } : { icon: "☔", title: "우비·우산·여벌 장갑", why });
  }
  const gust = halves.reduce((a, h) => ((h.gust ?? 0) > (a.gust ?? 0) ? h : a));
  if ((gust.gust ?? 0) >= 10) out.push({ icon: "💨", title: "바람막이", why: `${part(gust)} 돌풍이 최대 ${gust.gust}m/s예요.` });
  if (max >= 28) out.push({ icon: "🧊", title: "얼음물과 쿨토시", why: `체감 ${max}°까지 올라가요.` });

  const thunder = halves.some((h) => (h.code ?? 0) >= 95);
  const rain = halves.reduce((a, h) => a + (h.snow ? 0 : h.rain), 0);
  const snow = halves.reduce((a, h) => a + (h.snow ? h.rain : 0), 0);
  const ask = thunder
    ? "낙뢰 예보라 중단 기준을 미리 물어보세요."
    : rain >= 10
      ? `비 ${Math.round(rain)}mm 예보라 취소 기준을 미리 물어보세요.`
      : snow >= 1
        ? "눈이 쌓일 수 있어 휴장 여부를 미리 물어보세요."
        : r.dayMax != null && r.dayMax <= 0
          ? "종일 영하라 휴장·코스 상태를 미리 물어보세요."
          : !r.night && r.sunset != null && r.finish > r.sunset
            ? "해 진 뒤 조명이 있는지 미리 물어보세요."
            : null;
  if (ask) out.push({ icon: "📞", title: "골프장에 운영 확인", why: ask });
  return out.length > 4 ? [...out.slice(0, 3), out[out.length - 1]] : out;
}

/** 공유 미리보기 제목 ("필로스CC 12/27(일) 12:04 티오프 날씨") */
export function teeShareTitle(name: string, tee: Tee, dateLabel: string): string {
  return `${name} ${dateLabel} ${hm(tee.min)} 티오프 날씨`;
}

/** 내 라운드 한 줄 요약 ("체감 -11~-9° · 후반 눈 70%") */
export function roundBrief(r: RoundReport): string {
  const halves = [r.front, r.back].filter((h): h is HalfWeather => h != null);
  if (!halves.length) return "";
  const min = lo(nums(halves.map((h) => h.feelsMin)));
  const max = hi(nums(halves.map((h) => h.feelsMax)));
  const w = halves.reduce((a, h) => ((h.prob ?? 0) > (a.prob ?? 0) ? h : a));
  const kind = w.snow ? "눈" : "비";
  return [
    min == null || max == null ? "" : `체감 ${min === max ? min : `${min}~${max}`}°`,
    w.prob == null ? "" : `${w.prob >= 30 ? (w === r.front ? "전반 " : "후반 ") : ""}${kind} ${Math.round(w.prob)}%`,
  ]
    .filter(Boolean)
    .join(" · ");
}
