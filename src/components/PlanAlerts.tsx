"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { anyOn, canCancel, dueChoices, dueKey, type AlertKinds } from "@/lib/planAlerts";
import { alertsRaw, enablePlanAlerts, parseAlerts, setDue, setPlanAlert, subscribeAlerts, type PlanAlertState } from "@/lib/planAlertsClient";
import type { Plan } from "@/lib/plans";
import { INSTALL_GUIDE_EVENT, needsInstall } from "@/lib/pushClient";
import { addDays, shortDate } from "@/lib/time";
import { trackEvent } from "@/lib/track";
import { tripLabel } from "@/lib/trip";

/** 일정 알림 설정. 서버와 첫 그리기에서는 null */
export function usePlanAlerts(): PlanAlertState | null {
  const raw = useSyncExternalStore(subscribeAlerts, alertsRaw, () => null);
  return useMemo(() => parseAlerts(raw), [raw]);
}

const ROWS: { kind: keyof AlertKinds; name: string; sub: string }[] = [
  { kind: "change", name: "예보가 달라지면", sub: "비·눈, 돌풍, 체감, 파도" },
  { kind: "eve", name: "떠나기 전날 저녁", sub: "그날 날씨" },
  { kind: "due", name: "취소 기한 전날 저녁", sub: "그날 날씨와 남은 날" },
];

const planDate = (p: Plan) => (p.kind === "trip" ? tripLabel({ from: p.date, to: p.to! }) : p.tee ? `${shortDate(p.date)} ${p.tee.slice(11)}` : `${shortDate(p.date)} 1박`);

/** "다가오는 일정" 제목 옆 알림 단추와 고르기 창 (SK 2026-12-29 시안) */
export function PlanAlerts({ plans, today, state }: { plans: Plan[]; today: string; state: PlanAlertState | null }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const on = !!state && anyOn(state.on);

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);

  const run = async (f: () => Promise<string | null>) => {
    setBusy(true);
    setMsg(null);
    let text: string | null;
    try {
      text = await f();
    } catch (e) {
      console.error(e);
      text = "알림을 설정하지 못했어요. 잠시 뒤 다시 시도해 주세요.";
    }
    setMsg(text);
    setBusy(false);
    return !text;
  };

  const click = async () => {
    if (on) return setOpen(true);
    if (needsInstall()) window.dispatchEvent(new Event(INSTALL_GUIDE_EVENT));
    if (await run(() => enablePlanAlerts())) {
      trackEvent("plan_alert_on");
      setOpen(true);
    }
  };

  const booked = plans.filter((p) => canCancel(p.kind) && p.date > today);
  return (
    <>
      <button type="button" className={`plan-bell no-capture${on ? " on" : ""}`} onClick={click} disabled={busy} aria-haspopup="dialog">
        {on ? "🔔 알림 켜짐" : "🔔 알림 받기"}
      </button>
      {msg && !open && <p className="plan-msg no-capture">{msg}</p>}
      {open &&
        createPortal(
          <div className="sheet-bg" onClick={() => setOpen(false)} role="dialog" aria-modal="true" aria-labelledby="plan-alerts-title">
            <div className="sheet plan-sheet" onClick={(e) => e.stopPropagation()}>
              <div className="plan-sheet-h">
                <h2 id="plan-alerts-title">일정 알림</h2>
                <button type="button" onClick={() => setOpen(false)} aria-label="닫기">
                  ✕
                </button>
              </div>
              {ROWS.map((r) => (
                <button key={r.kind} type="button" role="switch" aria-checked={!!state?.on[r.kind]} className="plan-sw" disabled={busy} onClick={() => run(() => setPlanAlert(r.kind, !state?.on[r.kind]))}>
                  <span>
                    <b>{r.name}</b>
                    <small>{r.sub}</small>
                  </span>
                  <i aria-hidden />
                </button>
              ))}
              {state?.on.due && booked.length > 0 && (
                <ul className="plan-dues">
                  {booked.map((p) => (
                    <Due key={p.key} plan={p} today={today} due={state.dues[dueKey(p)]} />
                  ))}
                </ul>
              )}
              {msg && <p className="plan-msg">{msg}</p>}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

function Due({ plan, today, due }: { plan: Plan; today: string; due?: string }) {
  const list = dueChoices(plan.date, today, addDays);
  return (
    <li>
      <span>
        <b>{plan.kind === "golf" ? plan.title.replace(/ \d{2}:\d{2}$/, "") : plan.kind === "camp" ? plan.title.replace(/ 1박$/, "") : plan.title}</b>
        <small>{planDate(plan)}</small>
      </span>
      <label className={due ? undefined : "no"}>
        {due ? shortDate(due) : "기한 넣기"} ▾
        <select
          aria-label={`${plan.title} 취소 기한`}
          value={due ?? ""}
          onChange={(e) => {
            setDue(plan, e.target.value || null);
            if (e.target.value) trackEvent("plan_due_set", { kind: plan.kind });
          }}
        >
          <option value="">취소 기한 없음</option>
          {due && !list.some((x) => x.date === due) && <option value={due}>{shortDate(due)}</option>}
          {list.map((x) => (
            <option key={x.date} value={x.date}>
              {x.n}일 전 · {shortDate(x.date)}
            </option>
          ))}
        </select>
      </label>
    </li>
  );
}
