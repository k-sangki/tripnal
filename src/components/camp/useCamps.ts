"use client";

import { useEffect, useMemo, useState } from "react";
import type { CampNightsData, NightRow } from "@/lib/campNight";
import { cellKey, mergeCamps, type CampList, type CampRow, type CampTuple } from "@/lib/camps";

function useJson<T>(url: string) {
  const [state, setState] = useState<{ data: T | null; failed: boolean } | null>(null);
  useEffect(() => {
    let alive = true;
    fetch(url)
      .then((r) => (r.ok ? (r.json() as Promise<T>) : Promise.reject(r.status)))
      .then((data) => alive && setState({ data, failed: false }))
      .catch(() => alive && setState({ data: null, failed: true }));
    return () => {
      alive = false;
    };
  }, [url]);
  return state;
}

const NONE: CampTuple[] = [];

/** 문서에 든 캠핑장(own)에 전국 목록을 더한다. 목록을 못 받으면 own만 */
export function useCamps(own: CampRow[]) {
  const state = useJson<CampList>("/api/camps");
  const list = state?.data?.camps ?? NONE;
  return { camps: useMemo(() => mergeCamps(own, list), [own, list]), loading: !state };
}

/** 캠핑장마다 밤 날씨. rowOf는 자료가 없으면 null */
export function useCampNights() {
  const state = useJson<CampNightsData>("/api/camp-nights");
  const data = state?.data;
  const rowOf = useMemo(
    () =>
      (c: CampRow, date: string): NightRow | null =>
        data?.places[c.slug]?.[data.dates.indexOf(date)] ?? data?.cells?.[cellKey(c.lat, c.lon)]?.[data.cellDates?.indexOf(date) ?? -1] ?? null,
    [data],
  );
  return { state, data, rowOf };
}
