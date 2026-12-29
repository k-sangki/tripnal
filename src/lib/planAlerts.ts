/**
 * 메인 "일정 알림" (SK 2026-12-29 시안): 저장한 일정의 예보가 달라지거나, 떠나기 전날·취소 기한 전날 저녁이면 웹 푸시로 알린다.
 * 회원가입 없이 브라우저마다 한 건을 R2(plan-alerts/{id}.json)에 둔다.
 * 언제 보낼지는 예보 수집 뒤 도는 collector/alerts.py가 정하고, 문구는 /api/plan-message가 여기 것으로 만든다.
 */
import { validSubscription, type PushSubscriptionJson } from "@/lib/alerts";
import { planChange, plansOf, type Plan, type PlanKind, type PlanValues, type PlanWeather } from "@/lib/plans";
import { diffDays, shortDate } from "@/lib/time";
import { tripLabel } from "@/lib/trip";

export interface AlertKinds {
  /** 예보가 달라지면 */
  change: boolean;
  /** 떠나기 전날 저녁 */
  eve: boolean;
  /** 취소 기한 전날 저녁 */
  due: boolean;
}
export const ALL_ON: AlertKinds = { change: true, eve: true, due: true };
export const anyOn = (k: AlertKinds) => k.change || k.eve || k.due;

/** 서버에 두는 일정 하나. 이름은 저장하지 않고 slug로 찾는다 */
export interface AlertPlan {
  key: string;
  kind: PlanKind;
  slug: string;
  date: string;
  to?: string;
  tee?: string;
  due?: string;
}

/** 견줄 값과 그 값을 본(또는 알린) 시각 ms */
export type AlertBase = Record<string, { v: PlanValues; at: number }>;

export interface PlanAlertRecord {
  id: string;
  sub: PushSubscriptionJson;
  on: AlertKinds;
  plans: AlertPlan[];
  base: AlertBase;
  /** 이미 보낸 전날 알림: "eve {key}", "due {key} {기한}" */
  sent: string[];
}

export const recordKey = (id: string) => `plan-alerts/${id}.json`;
export const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
/** 탭마다 8개씩 저장할 수 있다 */
const MAX = 40;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const VALUE_KEYS: (keyof PlanValues)[] = ["feels", "gust", "prob", "wave", "hi", "wet"];

/** 취소 기한을 넣을 수 있는 일정 (예약하는 것) */
export const canCancel = (kind: PlanKind) => kind === "golf" || kind === "camp" || kind === "trip";

/** 취소 기한을 기억하는 이름. 티타임 시각만 바꾸면 그대로 남는다 */
export const dueKey = (p: Pick<Plan, "kind" | "slug" | "date">) => `${p.kind} ${p.slug} ${p.date}`;

/** 고를 수 있는 취소 기한: 내일부터 가기 전날까지, 가까운 날(1일 전)부터. 30일 전까지 */
export function dueChoices(date: string, today: string, days: (d: string, n: number) => string): { date: string; n: number }[] {
  const n = Math.min(30, diffDays(today, date) - 1);
  return Array.from({ length: Math.max(0, n) }, (_, i) => ({ date: days(date, -(i + 1)), n: i + 1 }));
}

const isDate = (x: unknown): x is string => typeof x === "string" && DATE.test(x);

/** 일정 하나의 형식을 확인하고 주소·이름(key)까지 만든다. 형식이 틀리면 null */
export function toPlan(x: { kind?: unknown; slug?: unknown; date?: unknown; to?: unknown; tee?: unknown }, name = ""): Plan | null {
  const { kind, slug, date } = x;
  if (typeof slug !== "string" || !/^[a-z0-9-]{1,60}$/.test(slug) || !isDate(date)) return null;
  const none = { rounds: [], hikes: [], stays: [], trips: [], seas: [] };
  if (kind === "golf") {
    if (typeof x.tee !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(x.tee) || x.tee.slice(0, 10) !== date) return null;
    return plansOf({ ...none, rounds: [{ slug, name, tee: x.tee }] })[0];
  }
  if (kind === "trip") return isDate(x.to) && x.to >= date ? plansOf({ ...none, trips: [{ slug, name, from: date, to: x.to }] })[0] : null;
  if (kind === "hike") return plansOf({ ...none, hikes: [{ slug, name, date }] })[0];
  if (kind === "camp") return plansOf({ ...none, stays: [{ slug, name, night: date }] })[0];
  if (kind === "sea") return plansOf({ ...none, seas: [{ slug, name, date }] })[0];
  return null;
}

const cleanValues = (v: unknown): PlanValues =>
  Object.fromEntries(VALUE_KEYS.flatMap((k) => (Number.isFinite((v as PlanValues)?.[k]) ? [[k, (v as PlanValues)[k]]] : [])));

/** 브라우저가 보낸 것을 확인해 저장할 기록으로. 알림을 보낸 뒤의 기준값·보낸 기록은 옛 기록에서 이어받는다. 형식이 틀리면 null */
export function mergeRecord(body: unknown, old: PlanAlertRecord | null, today: string, now: number): PlanAlertRecord | null {
  const b = body as { id?: unknown; sub?: unknown; on?: Partial<AlertKinds>; plans?: unknown; base?: Record<string, { v?: unknown; at?: unknown }> } | null;
  if (!b || typeof b.id !== "string" || !ID.test(b.id) || !validSubscription(b.sub) || !b.on || !Array.isArray(b.plans) || b.plans.length > MAX) return null;
  const plans: AlertPlan[] = [];
  const base: AlertBase = {};
  for (const x of b.plans as Record<string, unknown>[]) {
    const p = x && toPlan(x);
    if (!p || (p.to ?? p.date) < today) continue;
    const due = canCancel(p.kind) && isDate(x.due) && x.due < p.date ? x.due : undefined;
    plans.push({ key: p.key, kind: p.kind, slug: p.slug, date: p.date, ...(p.to ? { to: p.to } : {}), ...(p.tee ? { tee: p.tee } : {}), ...(due ? { due } : {}) });
    // 둘 가운데 나중에 본(알린) 값과 견준다
    const mine = b.base?.[p.key];
    const seen = mine && Number.isFinite(mine.at) ? { v: cleanValues(mine.v), at: Math.min(Number(mine.at), now) } : null;
    const kept = old?.base[p.key];
    const last = seen && (!kept || seen.at >= kept.at) ? seen : kept;
    if (last) base[p.key] = last;
  }
  const { endpoint, keys } = b.sub;
  return {
    id: b.id,
    sub: { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } },
    on: { change: b.on.change === true, eve: b.on.eve === true, due: b.on.due === true },
    plans,
    base,
    sent: (old?.sent ?? []).filter((s) => plans.some((p) => s === `eve ${p.key}` || s.startsWith(`due ${p.key} `))),
  };
}

export interface PushText {
  title: string;
  body: string;
}

/** 일정 하나로 만들 수 있는 알림 글. 좋다·나쁘다 없이 숫자만 (SK 규칙) */
export function planMessages(
  p: Plan,
  name: string,
  w: PlanWeather | null,
  /** 예보가 아직 없는 여행의 평년값 */
  normal: string[],
  { base, due, today }: { base?: PlanValues; due?: string; today: string },
): { change: PushText | null; eve: PushText; due: PushText | null } {
  const icon = p.title.split(" ")[0];
  const one = p.kind === "camp" ? " 1박" : p.tee ? ` ${p.tee.slice(11)}` : "";
  const when = p.kind === "trip" ? tripLabel({ from: p.date, to: p.to! }) : `${shortDate(p.date)}${one}`;
  // 바다의 첫 글은 물때("3물", "무시")
  const parts = (w?.parts ?? normal).map((x, i) => (p.kind === "sea" && i === 0 && w ? `물때 ${x}` : x));
  const diff = base && w ? planChange(base, w) : null;
  // 바뀐 숫자는 제목에 있으므로 본문에서 뺀다 ("돌풍 8 → 11m/s"면 "돌풍 11m/s")
  const word = diff?.split(" ")[0];
  const rest = parts.filter((x) => !word || !x.split(" ").includes(word));
  const left = due ? diffDays(today, due) : null;
  return {
    change: diff ? { title: `${icon} ${name} ${p.kind === "trip" ? shortDate(p.date) : when} ${diff}`, body: rest.join(" · ") } : null,
    eve: { title: `${icon} 내일 ${name}${one}`, body: parts.join(" · ") },
    due: due ? { title: `${icon} ${name} 취소 기한 ${left === 1 ? "내일 " : left === 0 ? "오늘 " : ""}${shortDate(due)}`, body: [when, ...parts].join(" · ") } : null,
  };
}

/** "feels:-12,gust:8" ↔ 값 (주소에 붙이는 형식) */
export function parseValues(s: string | null): PlanValues {
  return cleanValues(Object.fromEntries((s ?? "").split(",").flatMap((x) => (/^[a-z]+:-?\d+(\.\d+)?$/.test(x) ? [[x.split(":")[0], Number(x.split(":")[1])]] : []))));
}
