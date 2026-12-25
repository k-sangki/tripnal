"use client";

import { useState } from "react";
import { distanceKm, type LatLon } from "@/lib/distance";

export type Near<T> = { place: T; km: number };

/** 📍 현재 위치나 지도에서 고른 지점에서 가까운 곳 */
export function useNearby<T extends LatLon>(all: T[], max = 6) {
  const [near, setNear] = useState<Near<T>[] | null>(null);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pick = (at: LatLon) => {
    setError(null);
    setNear(
      all
        .map((place) => ({ place, km: distanceKm(at, place) }))
        .sort((a, b) => a.km - b.km)
        .slice(0, max),
    );
  };
  const locate = () => {
    if (!navigator.geolocation) return setError("이 브라우저는 위치 정보를 지원하지 않습니다.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLocating(false);
        pick({ lat: p.coords.latitude, lon: p.coords.longitude });
      },
      () => {
        setLocating(false);
        setError("위치 권한을 허용하면 가까운 곳을 볼 수 있습니다.");
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 10 * 60 * 1000 },
    );
  };
  return { near, locating, error, pick, locate, clear: () => setNear(null) };
}
