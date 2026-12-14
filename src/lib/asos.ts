/**
 * 기상청 종관기상관측소(ASOS 97곳) 조회 유틸리티.
 * collector/asos_stations.json 과 동일한 데이터를 쓰며, 장소에서 가장 가까운 공식 관측소의
 * 거리·해발고도 차이를 계산해 골프장·산 상세 해설과 정확도 검증 표시에 활용한다.
 */
import STATIONS from "@/data/asos-stations.json";

function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const r = Math.PI / 180;
  const x = (lon2 - lon1) * r * Math.cos(((lat1 + lat2) / 2) * r);
  const y = (lat2 - lat1) * r;
  return Math.hypot(x, y) * 6371;
}

export interface AsosStation {
  id: number;
  name: string;
  lat: number;
  lon: number;
  elevation: number;
}

export interface NearestAsos {
  station: AsosStation;
  km: number;
  /** (장소 고도 - 관측소 고도), 장소 고도가 없으면 null */
  elevDiffM: number | null;
}

export const ASOS_STATIONS: readonly AsosStation[] = STATIONS as AsosStation[];

/** 주어진 좌표에서 가장 가까운 기상청 ASOS 관측소와 거리(km)·고도차(m)를 반환한다 */
export function nearestAsos(lat: number, lon: number, elevation?: number | null): NearestAsos {
  let best = ASOS_STATIONS[0];
  let bestKm = Infinity;
  for (const s of ASOS_STATIONS) {
    const km = distanceKm(lat, lon, s.lat, s.lon);
    if (km < bestKm) {
      best = s;
      bestKm = km;
    }
  }
  return {
    station: best,
    km: Math.round(bestKm * 10) / 10,
    elevDiffM: elevation != null ? Math.round(elevation - best.elevation) : null,
  };
}
