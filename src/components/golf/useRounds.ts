"use client";

import { useMemo, useSyncExternalStore } from "react";
import { roundsRaw, subscribeRounds, upcomingRounds, type Round } from "@/lib/rounds";

/** 저장한 라운드 (가까운 순). 서버와 첫 그리기에서는 빈 목록 */
export function useRounds(today: string): Round[] {
  const raw = useSyncExternalStore(subscribeRounds, roundsRaw, () => null);
  return useMemo(() => upcomingRounds(raw, today), [raw, today]);
}
