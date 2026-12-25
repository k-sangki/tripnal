/**
 * 사이트맵에 적을 주소 목록. 두 사이트맵이 같은 목록을 쓴다 (2026-12-09 SK 결정).
 * - /sitemap.xml (src/app/sitemap.ts): 전체 목록. 네이버·빙·다음에 등록된 주소라 그대로 둔다.
 *   구글 전용 noindex 페이지(<meta name="googlebot" content="noindex">)도 다른 검색엔진에는 색인 대상이다.
 * - /sitemap-google.xml (src/app/sitemap-google.xml/route.ts): 구글용. 구글봇이 실제로 색인할 수 있는 주소만 (google: true).
 *   GSC에는 이것만 제출하고 robots.txt의 Sitemap 줄도 이것만 적는다(구글이 robots.txt의 Sitemap 줄도 읽기 때문).
 *
 * 구글 포함 여부는 각 페이지의 robots 메타와 같은 함수로 정한다 (src/lib/indexing.ts):
 * 장소 googleGraduated, 해외 도시 overseasGoogleIndexed, 골프 시·도 golfRegionGoogleIndexed.
 * 모두가 noindex인 페이지(국내·해외 월별, 해외 예보, 외국어)는 어느 사이트맵에도 넣지 않는다.
 *
 * lastModified는 그 페이지만의 글·자료가 실제로 바뀐 날짜다 (scripts/gen-lastmod.mjs가 git 기록에서 계산,
 * 배포 때 다시 만든다). 매번 지금 시각을 넣으면 구글이 값을 믿지 않는다.
 * changefreq·priority는 구글이 쓰지 않아 뺐다 (2026-11-25).
 */
import type { MetadataRoute } from "next";
import { GUIDES } from "@/data/guides";
import LASTMOD from "@/data/lastmod.json";
import { PLACE_TEXT } from "@/data/places-i18n";
import { activeGolfRegions } from "@/lib/golf";
import { FOREIGN_LOCALES, languageAlternates, localePath } from "@/lib/i18n";
import { INDEXED_FOREIGN_PAGES, golfRegionGoogleIndexed, googleGraduated, localeIndexed, overseasGoogleIndexed } from "@/lib/indexing";
import { DESTINATIONS } from "@/lib/overseas";
import { PLACES } from "@/lib/places";
import { SEASON_PAGES } from "@/lib/seasonal";

export const SITE_BASE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://tripnalc.com";

const lastmod: Record<string, string> = LASTMOD;

export interface SitemapPage {
  path: string;
  /** 구글봇에게도 색인 대상인가 (페이지의 googlebot 메타와 같은 기준) */
  google: boolean;
  /** 번역된 페이지의 언어별 주소 (hreflang) */
  langs?: Record<string, string>;
}

/** 번역된 페이지는 각 언어판 주소를 함께 적는다 (hreflang) */
function languages(path: string, locales?: Parameters<typeof languageAlternates>[1]) {
  return Object.fromEntries(Object.entries(languageAlternates(path, locales)).map(([l, p]) => [l, `${SITE_BASE}${p}`]));
}

/** 검색에 내보내는 모든 주소 (구글 전용 noindex 포함) */
export function sitemapPages(): SitemapPage[] {
  const translated = Object.keys(PLACE_TEXT);
  const all = (path: string, langs?: Record<string, string>): SitemapPage => ({ path, google: true, langs });
  return [
    all("/", languages("/")),
    all("/weather"),
    all("/overseas"),
    all("/weekend"),
    all("/tide"),
    all("/golf"),
    ...activeGolfRegions().map((r) => ({ path: `/golf/${r.slug}`, google: golfRegionGoogleIndexed() })),
    ...SEASON_PAGES.map((p) => all(p.href)),
    ...Array.from({ length: 12 }, (_, i) => all(`/overseas/month/${i + 1}`)),
    all("/guide"),
    ...GUIDES.map((g) => all(`/guide/${g.slug}`)),
    ...["/about", "/privacy", "/contact"].map((path) => all(path)),
    ...PLACES.map((p) => ({
      path: `/weather/${p.slug}`,
      google: googleGraduated(p.slug, p.leisure),
      langs: translated.includes(p.slug) ? languages(`/weather/${p.slug}`) : undefined,
    })),
    ...DESTINATIONS.map((d) => ({ path: `/overseas/${d.slug}`, google: overseasGoogleIndexed(d.slug) })),
    // 외국어판이 noindex여도 따로 색인하는 페이지 (혜택 모음)
    ...INDEXED_FOREIGN_PAGES.filter((p) => !localeIndexed(p.lang)).map((p) => all(localePath(p.lang, p.path))),
    // 다시 색인하는 외국어(INDEXED_LOCALES, 지금은 없음)의 홈·소개·장소·한국 월별
    ...FOREIGN_LOCALES.filter(localeIndexed).flatMap((l) => [
      all(localePath(l, "/"), languages("/")),
      ...["/about", "/privacy"].map((path) => all(localePath(l, path))),
      ...translated.map((slug) => all(localePath(l, `/weather/${slug}`), languages(`/weather/${slug}`))),
      ...Array.from({ length: 12 }, (_, i) => all(localePath(l, `/korea/${i + 1}`), languages(`/korea/${i + 1}`, FOREIGN_LOCALES))),
    ]),
  ];
}

export function toSitemap(pages: SitemapPage[]): MetadataRoute.Sitemap {
  return pages.map(({ path, langs }) => ({
    url: `${SITE_BASE}${path}`,
    ...(lastmod[path] ? { lastModified: lastmod[path] } : {}),
    ...(langs && Object.keys(langs).length ? { alternates: { languages: langs } } : {}),
  }));
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Next 기본 sitemap.xml과 같은 모양으로 그린다 (route handler용) */
export function renderSitemapXml(list: MetadataRoute.Sitemap): string {
  const hasLangs = list.some((e) => e.alternates?.languages);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${hasLangs ? ' xmlns:xhtml="http://www.w3.org/1999/xhtml"' : ""}>`,
    ...list.map((e) =>
      [
        "<url>",
        `<loc>${esc(e.url)}</loc>`,
        ...Object.entries(e.alternates?.languages ?? {}).map(
          ([l, href]) => `<xhtml:link rel="alternate" hreflang="${l}" href="${esc(String(href))}" />`,
        ),
        e.lastModified ? `<lastmod>${e.lastModified instanceof Date ? e.lastModified.toISOString() : e.lastModified}</lastmod>` : "",
        "</url>",
      ].join(""),
    ),
    "</urlset>",
    "",
  ].join("\n");
}
