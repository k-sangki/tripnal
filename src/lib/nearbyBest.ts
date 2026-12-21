import type { GroupId, LeisureId } from "@/lib/leisure";
import { distanceKm, PLACES, type Place } from "@/lib/places";
import { dayVerdict, type VerdictDay, type VerdictLevel } from "@/lib/verdict";

/**
 * 근처 같은 활동 장소 중 고른 날 날씨가 나은 곳 (골프장·등산·물때·캠핑 장소 화면, 예보표 바로 아래).
 * 1) "가도 될까?" 판정(비·돌풍·파고·기온 문턱)이 나은 곳 먼저
 * 2) 같은 판정이면 비·강수 확률·돌풍·하늘·기온(활동별 알맞은 범위)에서 벗어난 만큼 깎은 값이 적은 곳
 * 3) 그것도 같으면 가까운 곳
 * 점수 숫자나 "좋음/나쁨" 말은 화면에 쓰지 않고, 순서와 근거 숫자만 보여 준다.
 */
export type NearbyKind = "golf" | "hiking" | "fishing" | "camping";

export const NEARBY_KINDS: readonly NearbyKind[] = ["golf", "hiking", "fishing", "camping"];

/** 활동별 찾는 거리(km)와 후보 수: 골프장은 촘촘하고 캠핑장은 드물다 */
export const NEARBY_RANGE: Record<NearbyKind, { km: number; max: number }> = {
  golf: { km: 30, max: 6 },
  hiking: { km: 60, max: 6 },
  fishing: { km: 50, max: 6 },
  camping: { km: 80, max: 6 },
};

/** 활동별 알맞은 낮 최고기온 범위(°C), 캠핑은 밤 최저기온 하한도 본다 */
const COMFORT: Record<NearbyKind, { tMax: [number, number]; tMin?: number }> = {
  golf: { tMax: [15, 25] },
  hiking: { tMax: [8, 22] },
  fishing: { tMax: [12, 27] },
  camping: { tMax: [15, 28], tMin: 5 },
};

export function nearbyKind(leisure: LeisureId): NearbyKind | null {
  return (NEARBY_KINDS as readonly string[]).includes(leisure) ? (leisure as NearbyKind) : null;
}

export interface NearbyCandidate {
  slug: string;
  name: string;
  lat: number;
  lon: number;
  elevation?: number;
  km: number;
}

/** 같은 활동의 가까운 장소 (자기 자신은 빼고 가까운 순) */
export function nearbyCandidates(kind: NearbyKind, at: { lat: number; lon: number; slug?: string }, pool: Place[] = PLACES): NearbyCandidate[] {
  const { km, max } = NEARBY_RANGE[kind];
  return pool
    .filter((q) => q.leisure === kind && q.slug !== at.slug)
    .map((q) => ({ q, d: distanceKm(at, q) }))
    .filter((x) => x.d > 0.3 && x.d <= km)
    .sort((a, b) => a.d - b.d)
    .slice(0, max)
    .map(({ q, d }) => ({ slug: q.slug, name: q.name, lat: q.lat, lon: q.lon, elevation: q.elevation, km: Math.round(d) }));
}

/** 하늘 상태 감점: 맑음 0 → 구름 → 흐림 → 안개 (비·눈은 강수에서 깎는다) */
function skyPenalty(code: number | null, kind: NearbyKind): number {
  if (code == null) return 1;
  if (code <= 1) return 0;
  if (code === 2) return 1;
  if (code === 3) return 2;
  if (code === 45 || code === 48) return kind === "golf" ? 5 : 3;
  return 2;
}

const outside = (x: number | null, [lo, hi]: [number, number]) => (x == null ? 0 : x < lo ? lo - x : x > hi ? x - hi : 0);

/** 같은 판정끼리 줄 세울 때 쓰는 감점 (작을수록 앞) */
export function weatherPenalty(v: VerdictDay, kind: NearbyKind): number {
  const c = COMFORT[kind];
  let p = 0;
  p += Math.min(v.rain, 20) * 3;
  p += (v.prob ?? 0) / 10;
  p += Math.max(0, (v.gust ?? 0) - 5) * 1.5;
  p += skyPenalty(v.code, kind);
  p += outside(v.tMax, c.tMax);
  if (c.tMin != null && v.tMin != null && v.tMin < c.tMin) p += (c.tMin - v.tMin) * 0.7;
  if (kind === "fishing" && v.wave != null) p += v.wave * 5;
  return Math.round(p * 10) / 10;
}

const RANK: Record<VerdictLevel, number> = { go: 0, meh: 1, stop: 2 };

export interface NearbyRow<T> {
  place: T;
  day: VerdictDay;
  level: VerdictLevel;
  penalty: number;
}

/** 날씨 나은 순 → 가까운 순 */
export function rankNearby<T extends { km: number }>(rows: { place: T; day: VerdictDay }[], kind: NearbyKind, group: GroupId): NearbyRow<T>[] {
  return rows
    .map(({ place, day }) => ({ place, day, level: dayVerdict(day, kind, group).level, penalty: weatherPenalty(day, kind) }))
    .sort((a, b) => RANK[a.level] - RANK[b.level] || a.penalty - b.penalty || a.place.km - b.place.km);
}

