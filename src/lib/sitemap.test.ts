import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { GET as googleSitemap } from "@/app/sitemap-google.xml/route";
import { MOUNTAIN_GUIDE } from "@/data/mountain-intro";
import { OVERSEAS_GUIDE } from "@/data/overseas-guide";
import { activeGolfRegions } from "@/lib/golf";
import { DESTINATIONS } from "@/lib/overseas";
import { PLACES } from "@/lib/places";
import { SITE_BASE, renderSitemapXml, sitemapPages, toSitemap } from "@/lib/sitemap";

const all = sitemap();
const google = toSitemap(sitemapPages().filter((p) => p.google));
const googlePaths = new Set(google.map((e) => e.url.slice(SITE_BASE.length)));
const allPaths = new Set(all.map((e) => e.url.slice(SITE_BASE.length)));

describe("sitemap", () => {
  it("모든 주소에 실제 변경 날짜(lastmod)가 있다", () => {
    const missing = all.filter((e) => !e.lastModified).map((e) => e.url);
    expect(missing).toEqual([]);
    for (const e of all) expect(Number.isNaN(Date.parse(String(e.lastModified)))).toBe(false);
  });

  it("모든 주소가 같은 날짜는 아니다 (빌드 시각을 넣지 않는다)", () => {
    expect(new Set(google.map((e) => String(e.lastModified).slice(0, 10))).size).toBeGreaterThan(3);
  });

  it("changefreq·priority를 넣지 않는다", () => {
    expect(all.some((e) => e.changeFrequency || e.priority)).toBe(false);
  });

  it("같은 주소가 두 번 나오지 않는다", () => {
    expect(allPaths.size).toBe(all.length);
  });
});

describe("구글용 사이트맵은 구글 색인 정책과 같다", () => {
  it("표본(개편 끝난 산·가이드)은 들어 있다", () => {
    for (const p of ["/", "/weather/odaesan-birobong", "/guide/winter-fishing", "/guide/forecast-models"]) {
      expect(googlePaths.has(p), p).toBe(true);
    }
  });

  it("구글 전용 noindex 장소(아직 개편 전인 산 등)는 빠진다", () => {
    const notRevamped = PLACES.find((p) => p.leisure === "hiking" && !(p.slug in MOUNTAIN_GUIDE));
    expect(notRevamped).toBeDefined();
    expect(googlePaths.has(`/weather/${notRevamped!.slug}`)).toBe(false);
    for (const p of PLACES) expect(googlePaths.has(`/weather/${p.slug}`), p.slug).toBe(p.slug in MOUNTAIN_GUIDE || p.leisure === "golf");
  });

  it("해외 도시는 직접 쓴 해설이 있는 곳만", () => {
    for (const d of DESTINATIONS) expect(googlePaths.has(`/overseas/${d.slug}`), d.slug).toBe(d.slug in OVERSEAS_GUIDE);
  });

  it("외국어는 혜택 모음(/ja/deals·/zh/deals)만 들어 있다", () => {
    const foreign = [...googlePaths].filter((p) => /^\/(en|ja|zh)(\/|$)/.test(p)).sort();
    expect(foreign).toEqual(["/ja/deals", "/zh/deals"]);
  });

  it("골프장과 골프 시·도 목록은 들어 있다 (2026-12-25 SK 결정)", () => {
    for (const r of activeGolfRegions()) expect(googlePaths.has(`/golf/${r.slug}`), r.slug).toBe(true);
  });

  it("구글용은 전체 목록의 부분집합이고, 빠진 것은 구글 전용 noindex 페이지뿐이다", () => {
    for (const p of googlePaths) expect(allPaths.has(p), p).toBe(true);
    const dropped = [...allPaths].filter((p) => !googlePaths.has(p));
    expect(dropped.every((p) => /^\/(weather|overseas|golf)\/[a-z0-9-]+$/.test(p))).toBe(true);
  });
});

describe("전체 사이트맵(/sitemap.xml, 네이버·빙용)", () => {
  it("장소·해외 도시·골프 시·도를 모두 담는다", () => {
    expect(allPaths.has("/weather/unaksan")).toBe(true);
    expect(allPaths.has("/weather/jeoksangsan")).toBe(true);
    expect(PLACES.every((p) => allPaths.has(`/weather/${p.slug}`))).toBe(true);
    expect(DESTINATIONS.every((d) => allPaths.has(`/overseas/${d.slug}`))).toBe(true);
    expect(activeGolfRegions().every((r) => allPaths.has(`/golf/${r.slug}`))).toBe(true);
  });

  it("/sitemap-google.xml은 구글용 목록을 그대로 그린다", async () => {
    const xml = await googleSitemap().text();
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locs).toEqual(google.map((e) => e.url));
  });

  it("XML 모양", () => {
    const xml = renderSitemapXml(all.slice(0, 2));
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain(`<loc>${SITE_BASE}/</loc>`);
    expect(xml).toMatch(/<lastmod>\d{4}-\d\d-\d\dT/);
  });
});
