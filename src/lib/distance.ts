export interface LatLon {
  lat: number;
  lon: number;
}

/** 두 지점 사이 거리(km) */
export function distanceKm(a: LatLon, b: LatLon): number {
  const r = Math.PI / 180;
  const x = (b.lon - a.lon) * r * Math.cos(((a.lat + b.lat) / 2) * r);
  const y = (b.lat - a.lat) * r;
  return Math.sqrt(x * x + y * y) * 6371;
}
