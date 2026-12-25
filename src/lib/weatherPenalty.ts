import type { VerdictDay, VerdictLevel } from "@/lib/verdict";

/**
 * 날씨 순위의 감점과 순서 (근처 날씨 순위·골프홈 순위가 같이 쓴다).
 * 장소 목록(places.ts)을 끌어오지 않게 따로 둔다: 순위만 쓰는 화면의 용량을 늘리지 않으려고.
 */
export type RankKind = "golf" | "hiking" | "fishing" | "camping" | "travel";

/** 활동별 알맞은 낮 최고기온 범위(°C), 캠핑은 밤 최저기온 하한도 본다 */
const COMFORT: Record<RankKind, { tMax: [number, number]; tMin?: number }> = {
  golf: { tMax: [15, 25] },
  hiking: { tMax: [8, 22] },
  fishing: { tMax: [12, 27] },
  camping: { tMax: [15, 28], tMin: 5 },
  travel: { tMax: [18, 28] },
};

/** 하늘 상태 감점: 맑음 0 → 구름 → 흐림 → 안개 (비·눈은 강수에서 깎는다) */
function skyPenalty(code: number | null, kind: RankKind): number {
  if (code == null) return 1;
  if (code <= 1) return 0;
  if (code === 2) return 1;
  if (code === 3) return 2;
  if (code === 45 || code === 48) return kind === "golf" ? 5 : 3;
  return 2;
}

const outside = (x: number | null, [lo, hi]: [number, number]) => (x == null ? 0 : x < lo ? lo - x : x > hi ? x - hi : 0);

/** 같은 판정끼리 줄 세울 때 쓰는 감점 (작을수록 앞) */
export function weatherPenalty(v: VerdictDay, kind: RankKind): number {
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

/** 판정이 나은 순 */
export const LEVEL_RANK: Record<VerdictLevel, number> = { go: 0, meh: 1, stop: 2 };
