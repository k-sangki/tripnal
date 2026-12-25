"use client";

import { useEffect, useState } from "react";
import type { HubDaysData, HubKind } from "@/lib/hubDays";

/** 등산홈·해외홈 순위 자료. 아직이면 null, 못 받으면 failed */
export function useHubDays(kind: HubKind, from: string, to: string) {
  const key = `${kind}_${from}_${to}`;
  const [state, setState] = useState<{ key: string; data: HubDaysData | null; failed: boolean } | null>(null);
  useEffect(() => {
    let alive = true;
    fetch(`/api/hub-days?kind=${kind}&from=${from}&to=${to}`)
      .then((r) => (r.ok ? (r.json() as Promise<HubDaysData>) : Promise.reject(r.status)))
      .then((data) => alive && setState({ key, data, failed: false }))
      .catch(() => alive && setState({ key, data: null, failed: true }));
    return () => {
      alive = false;
    };
  }, [key, kind, from, to]);
  return state?.key === key ? state : null;
}

export const rankState = (s: { failed: boolean } | null) => (!s ? "loading" : s.failed ? "failed" : "ready");
