"use client";

import { useCallback } from "react";
import type { SeaDaysData, SeaRow } from "@/lib/seaDays";
import { rankState } from "../hub/useHubDays";
import { useJson } from "../hub/useJson";

/** 항구·해변마다 앞으로 16일의 파도·돌풍과 만조·간조 */
export function useSeaDays() {
  const state = useJson<SeaDaysData>("/api/sea-days");
  const data = state?.data ?? null;
  const rowOf = useCallback((slug: string, date: string): SeaRow | null => data?.places[slug]?.[data.dates.indexOf(date)] ?? null, [data]);
  return { state: rankState(state), rowOf } as const;
}
