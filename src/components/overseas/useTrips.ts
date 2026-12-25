"use client";

import { useMemo, useSyncExternalStore } from "react";
import { subscribeTrips, tripsRaw, upcomingTrips, type SavedTrip } from "@/lib/trips";

/** 저장한 해외여행 (가까운 순). 서버와 첫 그리기에서는 빈 목록 */
export function useTrips(today: string): SavedTrip[] {
  const raw = useSyncExternalStore(subscribeTrips, tripsRaw, () => null);
  return useMemo(() => upcomingTrips(raw, today), [raw, today]);
}
