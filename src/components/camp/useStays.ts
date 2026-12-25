"use client";

import { useMemo, useSyncExternalStore } from "react";
import { staysRaw, subscribeStays, upcomingStays, type Stay } from "@/lib/stays";

/** 저장한 캠핑 (가까운 순). 서버와 첫 그리기에서는 빈 목록 */
export function useStays(today: string): Stay[] {
  const raw = useSyncExternalStore(subscribeStays, staysRaw, () => null);
  return useMemo(() => upcomingStays(raw, today), [raw, today]);
}
