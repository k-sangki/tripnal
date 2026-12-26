"use client";

import { useEffect, useState } from "react";

/** 주소의 JSON을 한 번 받는다. 아직이면 null, 못 받으면 failed */
export function useJson<T>(url: string) {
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
