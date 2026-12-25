"use client";

import { useSyncExternalStore } from "react";
import { kstDate } from "@/lib/time";

const never = () => () => {};

/** 오늘(한국 날짜). 미리 만들어 둔 페이지는 서버 날짜로 그린 뒤 브라우저에서 진짜 오늘로 바꾼다 */
export function useToday(serverToday: string): string {
  return useSyncExternalStore(never, () => kstDate(), () => serverToday);
}
