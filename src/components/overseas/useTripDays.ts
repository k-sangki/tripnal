"use client";

import { useCallback } from "react";
import { rowDay } from "@/lib/hubDays";
import { lastDay } from "@/lib/period";
import { tripDays, type TripDates } from "@/lib/trip";
import type { VerdictDay } from "@/lib/verdict";
import { rankState, useHubDays } from "../hub/useHubDays";

/** 해외 234곳의 앞으로 16일 하루 요약. daysOf는 여행 날짜가 모두 예보에 있을 때만 값을 준다 */
export function useTripDays(today: string) {
  const state = useHubDays("overseas", today, lastDay(today));
  const data = state?.data ?? null;
  /** 여행 마지막 날까지 예보가 나와 있는지. 자료를 받기 전에는 날짜로만 가늠한다 */
  const covers = useCallback((t: TripDates) => t.to <= (data?.dates.length ? data.dates[data.dates.length - 1] : lastDay(today)), [data, today]);
  const daysOf = useCallback(
    (slug: string, t: TripDates): VerdictDay[] | null => {
      const rows = data?.places[slug];
      if (!rows) return null;
      const out: VerdictDay[] = [];
      for (const date of tripDays(t)) {
        const row = rows[data.dates.indexOf(date)];
        if (!row) return null;
        out.push(rowDay(row));
      }
      return out;
    },
    [data],
  );
  return { state: rankState(state), covers, daysOf } as const;
}
