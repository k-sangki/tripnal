import { describe, expect, it } from "vitest";
import CLIMATE from "@/data/golf-climate.json";
import { GOLF_MONTH_SLUGS, golfMonths } from "./golfClimate";
import { getPlace } from "./places";

describe("골프장 달마다 라운딩 날씨", () => {
  it("고른 골프장 모두 관측소 평년값이 있고 값이 말이 된다", () => {
    for (const slug of GOLF_MONTH_SLUGS) {
      const g = golfMonths(getPlace(slug)!)!;
      expect(g, slug).toBeTruthy();
      expect(g.km, slug).toBeLessThan(30);
      expect(g.months).toHaveLength(12);
      g.months.forEach((m, i) => {
        expect(m.parts, `${slug} ${i + 1}`).toHaveLength(3);
        for (const p of m.parts) expect(Math.abs(p.feels - p.temp)).toBeLessThanOrEqual(6);
        expect(m.parts[1].temp).toBeGreaterThan(m.parts[0].temp);
        for (const v of [m.frost, m.fog]) expect(v >= 0 && v <= 100).toBe(true);
      });
      expect(g.months[0].frost).toBeGreaterThan(60);
      expect(g.months[6].frost).toBe(0);
      expect(g.months[7].wear.join()).toContain("반팔");
      expect(g.months[0].wear.join()).toContain("패딩");
    }
  });
  it("관측소 자료는 쓰는 것만 둔다", () => {
    const used = new Set([...GOLF_MONTH_SLUGS].map((s) => golfMonths(getPlace(s)!)!.station));
    expect(Object.keys(CLIMATE.stations)).toHaveLength(used.size);
  });
  it("다른 골프장에는 없다", () => {
    expect(golfMonths({ slug: "sky72-gc", lat: 37.45, lon: 126.5 })).toBeNull();
  });
});
