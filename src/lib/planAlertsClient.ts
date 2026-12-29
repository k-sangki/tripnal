/** 메인 "일정 알림" 설정 (브라우저 저장소)과 서버에 맞추기 */
import { hikesRaw, upcomingHikes } from "@/lib/hikes";
import { ALL_ON, anyOn, canCancel, dueKey, type AlertKinds } from "@/lib/planAlerts";
import { plansOf, readSeen, type Plan } from "@/lib/plans";
import { currentPush, subscribePush } from "@/lib/pushClient";
import { roundsRaw, upcomingRounds } from "@/lib/rounds";
import { PLAN_ALERTS_KEY } from "@/lib/savedTrips";
import { savedSeas, seasRaw } from "@/lib/seas";
import { staysRaw, upcomingStays } from "@/lib/stays";
import { kstDate } from "@/lib/time";
import { tripsRaw, upcomingTrips } from "@/lib/trips";

export interface PlanAlertState {
  id: string;
  on: AlertKinds;
  /** dueKey → 취소 기한 */
  dues: Record<string, string>;
  /** 마지막으로 서버에 보낸 내용 (같으면 다시 보내지 않는다) */
  sent?: string;
}

export const alertsRaw = (): string | null => {
  try {
    return window.localStorage.getItem(PLAN_ALERTS_KEY);
  } catch {
    return null;
  }
};

export function parseAlerts(raw: string | null): PlanAlertState | null {
  try {
    const x = JSON.parse(raw ?? "null") as PlanAlertState | null;
    return x && typeof x.id === "string" && x.on && x.dues ? x : null;
  } catch {
    return null;
  }
}

export function subscribeAlerts(cb: () => void) {
  window.addEventListener(PLAN_ALERTS_KEY, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(PLAN_ALERTS_KEY, cb);
    window.removeEventListener("storage", cb);
  };
}

function write(s: PlanAlertState) {
  try {
    window.localStorage.setItem(PLAN_ALERTS_KEY, JSON.stringify(s));
  } catch {
    // 저장이 막힌 브라우저
  }
  window.dispatchEvent(new Event(PLAN_ALERTS_KEY));
}

function plansNow(today: string): Plan[] {
  return plansOf({
    rounds: upcomingRounds(roundsRaw(), today),
    hikes: upcomingHikes(hikesRaw(), today),
    stays: upcomingStays(staysRaw(), today),
    trips: upcomingTrips(tripsRaw(), today),
    seas: savedSeas(seasRaw(), today),
  });
}

async function push(): Promise<void> {
  const s = parseAlerts(alertsRaw());
  if (!s || !anyOn(s.on)) return;
  const sub = await currentPush();
  // 브라우저에서 알림 권한을 거뒀으면 끈다
  if (!sub) {
    await fetch(`/api/plan-alerts?id=${s.id}`, { method: "DELETE" });
    return write({ ...s, on: { change: false, eve: false, due: false }, sent: undefined });
  }
  const plans = plansNow(kstDate());
  const seen = readSeen();
  const body = {
    id: s.id,
    sub,
    on: s.on,
    plans: plans.map((p) => ({ kind: p.kind, slug: p.slug, date: p.date, to: p.to, tee: p.tee, due: canCancel(p.kind) ? s.dues[dueKey(p)] : undefined })),
  };
  const values = Object.fromEntries(plans.flatMap((p) => (seen[p.key]?.last ? [[p.key, seen[p.key].last]] : [])));
  const mark = JSON.stringify([body, values]);
  if (mark === s.sent) return;
  const base = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, { v, at: seen[k].at }]));
  const res = await fetch("/api/plan-alerts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, base }), keepalive: true });
  if (!res.ok) throw new Error(String(res.status));
  const alive = new Set(plans.map(dueKey));
  const now = parseAlerts(alertsRaw()) ?? s;
  write({ ...now, dues: Object.fromEntries(Object.entries(now.dues).filter(([k]) => alive.has(k))), sent: mark });
}

let queue: Promise<void> = Promise.resolve();

/** 저장한 일정이나 설정이 바뀌었으면 서버에 보낸다. 겹치지 않게 차례로, 실패하면 다음에 다시 */
export function syncPlanAlerts(): Promise<void> {
  const run = queue.then(push);
  queue = run.catch((e) => console.error(e));
  return run.catch(() => undefined);
}

/** 켜기: 권한을 묻고 셋 다 켠다. 켜지 못하면 보여 줄 글 */
export async function enablePlanAlerts(on: AlertKinds = ALL_ON): Promise<string | null> {
  const got = await subscribePush();
  if ("msg" in got) return got.msg;
  const s = parseAlerts(alertsRaw());
  write({ id: s?.id ?? crypto.randomUUID(), dues: s?.dues ?? {}, on });
  const run = queue.then(push);
  queue = run.catch(() => undefined);
  try {
    await run;
    return null;
  } catch (e) {
    console.error(e);
    write({ ...parseAlerts(alertsRaw())!, on: { change: false, eve: false, due: false } });
    return "알림을 설정하지 못했어요. 잠시 뒤 다시 시도해 주세요.";
  }
}

/** 켜고 끄기 셋 가운데 하나를 바꾼다. 모두 끄면 서버 기록도 지운다 */
export async function setPlanAlert(kind: keyof AlertKinds, value: boolean): Promise<string | null> {
  const s = parseAlerts(alertsRaw());
  if (!s) return enablePlanAlerts();
  const on = { ...s.on, [kind]: value };
  if (!anyOn(s.on)) return enablePlanAlerts(on);
  if (anyOn(on)) {
    write({ ...s, on });
    await syncPlanAlerts();
    return null;
  }
  // 서버 기록이 지워진 뒤에 꺼짐으로 바꾼다
  await queue;
  const res = await fetch(`/api/plan-alerts?id=${s.id}`, { method: "DELETE" });
  if (!res.ok) throw new Error(String(res.status));
  write({ ...s, on, sent: undefined });
  return null;
}

export function setDue(p: Plan, due: string | null) {
  const s = parseAlerts(alertsRaw());
  if (!s) return;
  const dues = { ...s.dues };
  if (due) dues[dueKey(p)] = due;
  else delete dues[dueKey(p)];
  write({ ...s, dues });
  void syncPlanAlerts();
}
