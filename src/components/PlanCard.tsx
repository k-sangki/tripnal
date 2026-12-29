"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { NO_FULL_AD } from "@/lib/adSlots";
import { fetchForecast } from "@/lib/forecastClient";
import { inForecast, markSeen, planChange, planNormal, plansOf, planWeather, planWhen, spotKey, spotsUrl, type PlanSpot } from "@/lib/plans";
import { anyOn, dueKey } from "@/lib/planAlerts";
import { syncPlanAlerts } from "@/lib/planAlertsClient";
import { shortDate } from "@/lib/time";
import { trackEvent } from "@/lib/track";
import { useStays } from "./camp/useStays";
import { useRounds } from "./golf/useRounds";
import { useHikes } from "./hiking/useHikeDays";
import { useTrips } from "./overseas/useTrips";
import { useSeas } from "./sea/useSeas";
import { PlanAlerts, usePlanAlerts } from "./PlanAlerts";

/** 처음 보여 줄 일정 수 */
const FIRST = 3;

type Line = { parts: string[]; change: string | null };

/** 메인 검색창 아래 "다가오는 일정": 탭마다 저장한 일정과 그 시간 날씨, 지난번 본 뒤 달라진 숫자. 저장한 것이 없으면 그리지 않는다 */
export function PlanCard({ today }: { today: string }) {
  const rounds = useRounds(today);
  const hikes = useHikes(today);
  const stays = useStays(today);
  const trips = useTrips(today);
  const seas = useSeas(today);
  const plans = useMemo(() => plansOf({ rounds, hikes, stays, trips, seas }), [rounds, hikes, stays, trips, seas]);
  const [open, setOpen] = useState(false);
  const shown = useMemo(() => plans.slice(0, open ? undefined : FIRST), [plans, open]);
  const [lines, setLines] = useState<Record<string, Line>>({});

  useEffect(() => {
    if (!shown.length) return;
    const ctrl = new AbortController();
    const put = (key: string, line: Line) => !ctrl.signal.aborted && setLines((m) => ({ ...m, [key]: line }));
    const fail = (key: string, date: string) => put(key, { parts: [shortDate(date)], change: null });
    fetch(spotsUrl(shown), { signal: ctrl.signal })
      .then((r) => (r.ok ? (r.json() as Promise<Record<string, PlanSpot>>) : Promise.reject(r.status)))
      .then((spots) => {
        for (const p of shown) {
          const at = spots[spotKey(p)];
          if (!at || !inForecast(p, today)) {
            const parts = planNormal(p, at?.months);
            put(p.key, { parts: parts.length ? parts : [shortDate(p.date)], change: null });
            continue;
          }
          fetchForecast(at, ctrl.signal)
            .then((f) => {
              const w = planWeather(p, f.days, at, today);
              if (!w || ctrl.signal.aborted) return fail(p.key, p.date);
              const before = markSeen(p.key, w.values, plans.map((x) => x.key));
              put(p.key, { parts: w.parts, change: planChange(before, w) });
            })
            .catch(() => fail(p.key, p.date));
        }
      })
      .catch(() => shown.forEach((p) => fail(p.key, p.date)));
    return () => ctrl.abort();
  }, [shown, plans, today]);

  const alerts = usePlanAlerts();
  const alertsOn = !!alerts && anyOn(alerts.on);
  // 방금 본 예보를 알림의 새 기준으로 보낸다 (이미 본 변화를 다시 알리지 않게)
  useEffect(() => {
    if (!alertsOn) return;
    const t = setTimeout(syncPlanAlerts, 3000);
    return () => clearTimeout(t);
  }, [alertsOn, lines, plans]);

  if (!plans.length) return null;
  return (
    <section className="card plans o-plan">
      <div className="plan-head">
        <h2 className="card-title">다가오는 일정</h2>
        <PlanAlerts plans={plans} today={today} state={alerts} />
      </div>
      <ul>
        {shown.map((p) => {
          const [d, w] = planWhen(p, today);
          const line = lines[p.key];
          const due = alertsOn && alerts.on.due ? alerts.dues[dueKey(p)] : undefined;
          return (
            <li key={p.key}>
              <Link href={p.href} prefetch={false} {...NO_FULL_AD} onClick={() => trackEvent("plan_open", { kind: p.kind })}>
                <span className="when">
                  {d}
                  <small>{w}</small>
                </span>
                <span className="who">
                  <b>{p.title}</b>
                  <small>
                    {line
                      ? line.parts.map((x, i) => (
                          <span key={x}>
                            {i > 0 && " · "}
                            <span className="nb">{x}</span>
                          </span>
                        ))
                      : "예보 불러오는 중…"}
                  </small>
                  {line?.change && (
                    <span className="chg">
                      <em>지난번 본 뒤</em>
                      {line.change}
                    </span>
                  )}
                  {due && due >= today && <span className="due">취소 기한 {shortDate(due)}</span>}
                </span>
                <i aria-hidden>›</i>
              </Link>
            </li>
          );
        })}
      </ul>
      {plans.length > FIRST && (
        <button type="button" className="hub-more no-capture" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? "접기 ▴" : `${plans.length - FIRST}개 더 보기 ▾`}
        </button>
      )}
    </section>
  );
}
