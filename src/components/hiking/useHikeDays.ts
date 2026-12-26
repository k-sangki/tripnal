"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import type { HikeDaysData, HikeRow } from "@/lib/hike";
import { hikesRaw, subscribeHikes, upcomingHikes, type Hike } from "@/lib/hikes";
import { rankState } from "../hub/useHubDays";
import { useJson } from "../hub/useJson";

/** 산마다 앞으로 16일의 산행 요약 */
export function useHikeDays() {
  const state = useJson<HikeDaysData>("/api/hike-days");
  const data = state?.data ?? null;
  const rowOf = useCallback((slug: string, date: string): HikeRow | null => data?.places[slug]?.[data.dates.indexOf(date)] ?? null, [data]);
  return { state: rankState(state), rowOf } as const;
}

/** 저장한 산행 (가까운 순). 서버와 첫 그리기에서는 빈 목록 */
export function useHikes(today: string): Hike[] {
  const raw = useSyncExternalStore(subscribeHikes, hikesRaw, () => null);
  return useMemo(() => upcomingHikes(raw, today), [raw, today]);
}
