import { describe, expect, it } from "vitest";
import { GUIDES, getGuide } from "./guides";
import { getPlace } from "@/lib/places";

describe("guides 데이터 사실관계 및 출처 검증", () => {
  it("물때표 가이드에 간조=입장 시각 오표기가 없어야 하고 공식 출처가 포함된다", () => {
    const tide = getGuide("tide-table");
    expect(tide).toBeDefined();
    const body = JSON.stringify(tide!.blocks);
    expect(body).not.toContain("간조 시각이 곧 입장 시각");
    expect(body).toContain("바다갈라짐 예보");
    expect(body).toContain("공식 통행시간표");
    expect(tide!.updated).toBe("2026-12-14");
    const urls = (tide!.sources ?? []).map((s) => s.url);
    expect(urls.some((u) => u.includes("mof.go.kr"))).toBe(true);
    expect(urls.some((u) => u.includes("tour.hscity.go.kr"))).toBe(true);
  });

  it("대표 개편 가이드(winter-fishing, tide-table, camping-wind, golf-weather, mountain-feels-like)에 수정일과 공식 출처가 있다", () => {
    for (const slug of ["winter-fishing", "tide-table", "camping-wind", "golf-weather", "mountain-feels-like"]) {
      const g = getGuide(slug);
      expect(g, slug).toBeDefined();
      expect(g!.updated, `${slug} updated`).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(g!.sources?.length ?? 0, `${slug} sources`).toBeGreaterThanOrEqual(2);
      for (const s of g!.sources ?? []) {
        expect(s.url).toMatch(/^https:\/\//);
      }
    }
  });

  it("모든 가이드의 places 슬러그가 실제 등록된 장소이고 slug가 중복되지 않는다", () => {
    const seen = new Set<string>();
    for (const g of GUIDES) {
      expect(seen.has(g.slug), g.slug).toBe(false);
      seen.add(g.slug);
      for (const p of g.places) {
        expect(getPlace(p), `${g.slug} -> ${p}`).toBeDefined();
      }
    }
  });
});
