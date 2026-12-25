import { describe, expect, it } from "vitest";
import { nearbyCandidates, nearbyKind, rankNearby } from "./nearbyBest";
import { weatherPenalty } from "./weatherPenalty";
import { getPlace } from "./places";
import type { VerdictDay } from "./verdict";

const day = (o: Partial<VerdictDay> = {}): VerdictDay => ({ code: 0, rain: 0, prob: 0, gust: 4, tMin: 8, tMax: 20, wave: null, ...o });

describe("nearbyBest", () => {
  it("골프·등산·물때·캠핑만 대상", () => {
    expect(nearbyKind("golf")).toBe("golf");
    expect(nearbyKind("camping")).toBe("camping");
    expect(nearbyKind("travel")).toBeNull();
  });

  it("같은 활동의 가까운 곳만, 자기 자신은 빼고 거리 안에서 가까운 순", () => {
    const p = getPlace("360-do-cc")!;
    const c = nearbyCandidates("golf", p);
    expect(c.length).toBeGreaterThan(0);
    expect(c.length).toBeLessThanOrEqual(6);
    expect(c.every((x) => x.slug !== p.slug && x.km <= 30)).toBe(true);
    expect(c.map((x) => x.km)).toEqual([...c.map((x) => x.km)].sort((a, b) => a - b));
  });

  it("판정이 나은 곳이 먼저, 같으면 비·바람 적은 곳, 그다음 가까운 곳", () => {
    const rows = [
      { place: { name: "비", km: 3 }, day: day({ rain: 12, prob: 90 }) },
      { place: { name: "구름", km: 5 }, day: day({ code: 3 }) },
      { place: { name: "맑음먼곳", km: 20 }, day: day() },
      { place: { name: "맑음", km: 8 }, day: day() },
    ];
    expect(rankNearby(rows, "golf", "golf").map((r) => r.place.name)).toEqual(["맑음", "맑음먼곳", "구름", "비"]);
  });

  it("골프는 안개, 낚시는 파고, 캠핑은 밤 추위를 더 본다", () => {
    expect(weatherPenalty(day({ code: 45 }), "golf")).toBeGreaterThan(weatherPenalty(day({ code: 45 }), "hiking"));
    expect(weatherPenalty(day({ wave: 1.5 }), "fishing")).toBeGreaterThan(weatherPenalty(day({ wave: 0.3 }), "fishing"));
    expect(weatherPenalty(day({ tMin: -5 }), "camping")).toBeGreaterThan(weatherPenalty(day({ tMin: 6 }), "camping"));
  });
});
