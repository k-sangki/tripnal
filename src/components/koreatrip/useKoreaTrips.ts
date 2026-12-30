"use client";

import { useMemo, useSyncExternalStore } from "react";
import { koreaTripsRaw, parseKoreaTrip, subscribeKoreaTrips, upcomingKoreaTrips, type KoreaTrip } from "@/lib/koreaTrip";

/** 저장한 한국 여행 (가까운 순). 서버와 첫 그리기에서는 null */
export function useKoreaTrips(today: string): KoreaTrip[] | null {
  const raw = useSyncExternalStore<string | null | undefined>(subscribeKoreaTrips, koreaTripsRaw, () => undefined);
  return useMemo(
    () =>
      raw === undefined
        ? null
        : upcomingKoreaTrips(raw, today).flatMap((s) => {
            const t = parseKoreaTrip(s.from, s.stay, today);
            return t ? [t] : [];
          }),
    [raw, today],
  );
}
