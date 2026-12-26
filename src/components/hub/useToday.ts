"use client";

import { useSyncExternalStore } from "react";
import { kstDate, kstHourKey } from "@/lib/time";

const never = () => () => {};

/** 오늘(한국 날짜). 미리 만들어 둔 페이지는 서버 날짜로 그린 뒤 브라우저에서 진짜 오늘로 바꾼다 */
export function useToday(serverToday: string): string {
  return useSyncExternalStore(never, () => kstDate(), () => serverToday);
}

/** 한국 시각이 hour시를 지났는지. 서버에서 그린 첫 화면은 false */
export function useHourPast(hour: number): boolean {
  return useSyncExternalStore(
    never,
    () => Number(kstHourKey().slice(11, 13)) >= hour,
    () => false,
  );
}
