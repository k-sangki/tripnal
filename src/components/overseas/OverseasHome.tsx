"use client";

import { useMemo } from "react";
import type { FinderQuery } from "@/lib/finder";
import type { FinderRow } from "@/lib/season";
import { defaultTrip, type MonthRow } from "@/lib/trip";
import { useToday } from "../hub/useToday";
import { TripFinder } from "../TripFinder";
import { MyTrips } from "./MyTrips";
import { TripRank } from "./TripRank";
import { useTripDays } from "./useTripDays";

/** 해외 탭 홈(/overseas): 검색 → 내 여행 → 휴가 날짜로 여행지 비교 → 여행지 찾기 */
export function OverseasHome({
  rows,
  wet,
  serverToday,
  ...finder
}: {
  rows: FinderRow[];
  /** 달마다 비 온 날 수 (평년, 1월부터) */
  wet: Record<string, number[]>;
  serverToday: string;
  groups: string[];
  month: number;
  initial: FinderQuery;
  seoulHi: number[];
}) {
  const today = useToday(serverToday);
  const first = useMemo(() => defaultTrip(today), [today]);
  const months = useMemo(() => Object.fromEntries(rows.map((r) => [r.slug, r.months.map((m, i): MonthRow => [m.hi, m.lo, wet[r.slug][i]])])), [rows, wet]);
  const { state, covers, daysOf } = useTripDays(today);
  return (
    <TripFinder
      rows={rows}
      {...finder}
      top={
        <>
          <MyTrips cities={rows} months={months} today={today} first={first} daysOf={daysOf} />
          <TripRank cities={rows} months={months} today={today} first={first} state={state} covers={covers} daysOf={daysOf} />
        </>
      }
    />
  );
}
