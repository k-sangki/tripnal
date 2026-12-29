"use client";

import { useMemo, useSyncExternalStore } from "react";
import { savedSeas, seasRaw, subscribeSeas, type SavedSea } from "@/lib/seas";

/** 저장한 바다. 서버와 첫 그리기에서는 빈 목록 */
export function useSeas(today: string): SavedSea[] {
  const raw = useSyncExternalStore(subscribeSeas, seasRaw, () => null);
  return useMemo(() => savedSeas(raw, today), [raw, today]);
}
