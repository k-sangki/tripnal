/**
 * 검색 정책 및 HTML 자동 검증 로직 (읽기 전용 점검 도구용, P0 PR 1).
 *
 * - 정적 검증: 사이트맵·색인 정책·lastmod·외국어 제외·title 중복을 저장소 데이터만으로 먼저 검증한다.
 * - 라이브 HTML 검증: 실제 응답(HTTP 상태·헤더·HTML)의 canonical·robots·googlebot·X-Robots-Tag·title·H1·핵심 본문을 검사한다.
 */
import { GUIDES } from "@/data/guides";
import LASTMOD from "@/data/lastmod.json";
import { HREFLANG_ENABLED } from "@/lib/i18n";
import { INDEXED_LOCALES, foreignPageIndexed, golfRegionGoogleIndexed, googleGraduated, overseasGoogleIndexed } from "@/lib/indexing";
import { PLACES, getPlace } from "@/lib/places";
import { placeTitle } from "@/lib/seo";
import { SITE_BASE, sitemapPages, toSitemap } from "@/lib/sitemap";
import { NO_FORECAST_MARK } from "@/lib/edgePageCache";

export type AuditErrorCode =
  | "HTTP_NON_200"
  | "CANONICAL_MISSING"
  | "CANONICAL_MISMATCH"
  | "ROBOTS_POLICY_MISMATCH"
  | "GOOGLEBOT_POLICY_MISMATCH"
  | "X_ROBOTS_CONFLICT"
  | "TITLE_MISSING"
  | "TITLE_DUPLICATE"
  | "H1_MISSING"
  | "H1_MULTIPLE"
  | "BODY_TOO_SHORT"
  | "FORECAST_MISSING"
  | "SITEMAP_POLICY_MISMATCH"
  | "FOREIGN_POLICY_MISMATCH"
  | "HREFLANG_TO_NOINDEX"
  | "LASTMOD_MISSING"
  | "LASTMOD_INVALID"
  | "LASTMOD_UNIFORM";

export interface AuditIssue {
  code: AuditErrorCode;
  message: string;
}

export interface PagePolicyExpectation {
  url: string;
  /** 일반 검색로봇(네이버 등) 색인 허용 여부 */
  expectIndex: boolean;
  /** 구글봇 색인 허용 여부 */
  expectGoogleIndex: boolean;
  /** 초기 HTML에 예보 표가 기대되는 페이지인지 */
  expectForecast?: boolean;
  /** 외국어 제외 정책 검증 대상인지 */
  isForeign?: boolean;
}

export interface ParsedHtml {
  canonical: string | null;
  canonicalCount: number;
  metaRobots: string[];
  metaGooglebot: string[];
  hreflangs: { lang: string; href: string }[];
  title: string | null;
  h1s: string[];
  textLength: number;
  hasForecastMissingMark: boolean;
  hasForecastTable: boolean;
}

export interface PageAuditResult {
  url: string;
  status: number;
  ok: boolean;
  issues: AuditIssue[];
  meta?: {
    canonical: string | null;
    robots: string | null;
    googlebot: string | null;
    xRobotsTag: string | null;
    title: string | null;
    h1: string | null;
    textLength: number;
    hasForecastTable: boolean;
    hasForecastMissingMark: boolean;
  };
}

export interface AuditSummary {
  total: number;
  passed: number;
  failed: number;
  errorCounts: Record<string, number>;
  results: PageAuditResult[];
}

function unescapeHtml(s: string): string {
  return s
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&#x27;", "'");
}

function getAttr(tag: string, name: string): string | null {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i");
  const m = tag.match(re);
  return m ? unescapeHtml(m[1] ?? m[2] ?? "") : null;
}

/** HTML 문자열에서 검색 정책 검증에 필요한 태그와 가시 텍스트 길이를 추출한다 */
export function parseHtmlForAudit(html: string): ParsedHtml {
  const linkTags = html.match(/<link\b[^>]*>/gi) ?? [];
  const canonicals: string[] = [];
  const hreflangs: { lang: string; href: string }[] = [];
  for (const tag of linkTags) {
    const rel = (getAttr(tag, "rel") ?? "").toLowerCase();
    const href = getAttr(tag, "href");
    if (rel === "canonical" && href) canonicals.push(href);
    if (rel === "alternate") {
      const lang = getAttr(tag, "hreflang");
      if (lang && href) hreflangs.push({ lang, href });
    }
  }

  const metaTags = html.match(/<meta\b[^>]*>/gi) ?? [];
  const metaRobots: string[] = [];
  const metaGooglebot: string[] = [];
  for (const tag of metaTags) {
    const name = (getAttr(tag, "name") ?? "").toLowerCase();
    const content = getAttr(tag, "content");
    if (!content) continue;
    if (name === "robots") metaRobots.push(content);
    else if (name === "googlebot") metaGooglebot.push(content);
  }

  const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? unescapeHtml(titleMatch[1].replace(/\s+/g, " ").trim()) : null;

  const h1s = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)]
    .map((m) => unescapeHtml(m[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()))
    .filter(Boolean);

  const visible = html
    .replace(/<(script|style|noscript|template)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return {
    canonical: canonicals[0] ?? null,
    canonicalCount: canonicals.length,
    metaRobots,
    metaGooglebot,
    hreflangs,
    title: title || null,
    h1s,
    textLength: visible.length,
    hasForecastMissingMark: html.includes(NO_FORECAST_MARK),
    hasForecastTable: html.includes('class="ftab'),
  };
}

function normalizeUrl(u: string): string {
  const parsed = new URL(u);
  const path = parsed.pathname === "/" ? "/" : parsed.pathname.replace(/\/+$/, "");
  return `${parsed.origin}${path}`;
}

function hasNoindex(values: string[]): boolean {
  return values.some((v) => /\bnoindex\b/i.test(v));
}

/** 단일 응답(상태 코드, X-Robots-Tag, HTML)을 기대 정책과 대조한다 */
export function auditPageResponse(
  expectation: PagePolicyExpectation,
  status: number,
  html: string,
  xRobotsTag: string | null = null,
): PageAuditResult {
  const issues: AuditIssue[] = [];
  if (status !== 200) {
    issues.push({ code: "HTTP_NON_200", message: `HTTP ${status} (expected 200)` });
    return { url: expectation.url, status, ok: false, issues };
  }

  const parsed = parseHtmlForAudit(html);
  const expectedNorm = normalizeUrl(expectation.url);

  if (!parsed.canonical) {
    issues.push({ code: "CANONICAL_MISSING", message: "canonical 태그 누락" });
  } else {
    try {
      const actualNorm = normalizeUrl(new URL(parsed.canonical, expectation.url).toString());
      if (actualNorm !== expectedNorm) {
        issues.push({ code: "CANONICAL_MISMATCH", message: `canonical=${actualNorm}, expected=${expectedNorm}` });
      }
    } catch {
      issues.push({ code: "CANONICAL_MISMATCH", message: `잘못된 canonical=${parsed.canonical}` });
    }
  }

  const robotsNoindex = hasNoindex(parsed.metaRobots);
  const googlebotNoindex = hasNoindex(parsed.metaGooglebot);

  if (expectation.isForeign && INDEXED_LOCALES.length === 0) {
    if (!robotsNoindex) {
      issues.push({ code: "FOREIGN_POLICY_MISMATCH", message: "외국어 제외 정책 중이나 robots noindex 없음" });
    }
  } else if (expectation.expectIndex && robotsNoindex) {
    issues.push({ code: "ROBOTS_POLICY_MISMATCH", message: `색인 허용 대상에 robots=${parsed.metaRobots.join(", ")}` });
  } else if (!expectation.expectIndex && !robotsNoindex) {
    issues.push({ code: "ROBOTS_POLICY_MISMATCH", message: "noindex 대상이나 robots noindex 없음" });
  }

  if (expectation.expectGoogleIndex && (googlebotNoindex || robotsNoindex)) {
    issues.push({
      code: "GOOGLEBOT_POLICY_MISMATCH",
      message: `구글 색인 허용 대상에 noindex 존재 (robots=${parsed.metaRobots.join("|")}, googlebot=${parsed.metaGooglebot.join("|")})`,
    });
  } else if (!expectation.expectGoogleIndex && expectation.expectIndex && !googlebotNoindex) {
    issues.push({ code: "GOOGLEBOT_POLICY_MISMATCH", message: "구글 전용 noindex 대상이나 googlebot noindex 없음" });
  }

  if (xRobotsTag) {
    const xNoindex = /\bnoindex\b/i.test(xRobotsTag);
    if (expectation.expectIndex && expectation.expectGoogleIndex && xNoindex) {
      issues.push({ code: "X_ROBOTS_CONFLICT", message: `색인 허용 페이지에 X-Robots-Tag=${xRobotsTag}` });
    } else if (!expectation.expectIndex && !xNoindex && /\bindex\b/i.test(xRobotsTag)) {
      issues.push({ code: "X_ROBOTS_CONFLICT", message: `noindex 페이지에 X-Robots-Tag=${xRobotsTag}` });
    }
  }

  if (!HREFLANG_ENABLED && parsed.hreflangs.length > 0) {
    issues.push({ code: "HREFLANG_TO_NOINDEX", message: `외국어 제외 중 hreflang 출력됨 (${parsed.hreflangs.length}건)` });
  }

  if (!parsed.title) {
    issues.push({ code: "TITLE_MISSING", message: "title 누락" });
  }
  if (parsed.h1s.length === 0) {
    issues.push({ code: "H1_MISSING", message: "H1 누락" });
  } else if (parsed.h1s.length > 1) {
    issues.push({ code: "H1_MULTIPLE", message: `H1 중복 (${parsed.h1s.length}개)` });
  }

  if (parsed.textLength < 200) {
    issues.push({ code: "BODY_TOO_SHORT", message: `가시 본문 길이 부족 (${parsed.textLength}자)` });
  }

  if (expectation.expectForecast && parsed.hasForecastMissingMark) {
    issues.push({ code: "FORECAST_MISSING", message: "초기 HTML에 data-forecast-missing 마커 존재" });
  }

  return {
    url: expectation.url,
    status,
    ok: issues.length === 0,
    issues,
    meta: {
      canonical: parsed.canonical,
      robots: parsed.metaRobots.join(" | ") || null,
      googlebot: parsed.metaGooglebot.join(" | ") || null,
      xRobotsTag,
      title: parsed.title,
      h1: parsed.h1s[0] ?? null,
      textLength: parsed.textLength,
      hasForecastTable: parsed.hasForecastTable,
      hasForecastMissingMark: parsed.hasForecastMissingMark,
    },
  };
}

/** URL 결과 목록에 title 중복 검사를 추가하고 오류 유형별 집계를 생성한다 */
export function summarizeAudit(results: PageAuditResult[]): AuditSummary {
  const byTitle = new Map<string, PageAuditResult[]>();
  for (const r of results) {
    const t = r.meta?.title?.trim();
    if (!t) continue;
    const list = byTitle.get(t) ?? [];
    list.push(r);
    byTitle.set(t, list);
  }
  for (const [title, group] of byTitle) {
    if (group.length <= 1) continue;
    for (const r of group) {
      r.issues.push({ code: "TITLE_DUPLICATE", message: `중복 title (${group.length}건): ${title}` });
      r.ok = false;
    }
  }

  const errorCounts: Record<string, number> = {};
  let passed = 0;
  for (const r of results) {
    if (r.ok) passed++;
    for (const issue of r.issues) {
      errorCounts[issue.code] = (errorCounts[issue.code] ?? 0) + 1;
    }
  }
  return {
    total: results.length,
    passed,
    failed: results.length - passed,
    errorCounts,
    results,
  };
}

/** 저장소 정적 검증: 사이트맵 정책·lastmod·외국어 제외·title 중복을 서버 요청 없이 검사한다 */
export function runStaticRepoAudit(): AuditSummary {
  const pages = sitemapPages();
  const allEntries = toSitemap(pages);
  const googlePages = pages.filter((p) => p.google);
  const lastmodMap = LASTMOD as Record<string, string>;
  const results: PageAuditResult[] = [];

  const allPathSet = new Set(pages.map((p) => p.path));

  // 1. 사이트맵 항목별 정책 + lastmod 검증
  const distinctDays = new Set<string>();
  for (const page of pages) {
    const url = `${SITE_BASE}${page.path}`;
    const issues: AuditIssue[] = [];
    const lm = lastmodMap[page.path];
    if (!lm) {
      issues.push({ code: "LASTMOD_MISSING", message: `lastmod 누락: ${page.path}` });
    } else if (Number.isNaN(Date.parse(lm))) {
      issues.push({ code: "LASTMOD_INVALID", message: `잘못된 lastmod: ${lm}` });
    } else {
      distinctDays.add(lm.slice(0, 10));
    }

    // 경로별 구글 색인 정책 일치 검증
    const weatherMatch = page.path.match(/^\/weather\/([a-z0-9-]+)$/);
    if (weatherMatch && page.google !== googleGraduated(weatherMatch[1], getPlace(weatherMatch[1])?.leisure)) {
      issues.push({ code: "SITEMAP_POLICY_MISMATCH", message: `장소 google 정책 불일치: ${page.path}` });
    }
    const overseasMatch = page.path.match(/^\/overseas\/([a-z0-9-]+)$/);
    if (overseasMatch && page.google !== overseasGoogleIndexed(overseasMatch[1])) {
      issues.push({ code: "SITEMAP_POLICY_MISMATCH", message: `해외 도시 google 정책 불일치: ${page.path}` });
    }
    const golfRegionMatch = page.path.match(/^\/golf\/([a-z0-9-]+)$/);
    if (golfRegionMatch && page.google !== golfRegionGoogleIndexed()) {
      issues.push({ code: "SITEMAP_POLICY_MISMATCH", message: `골프 시·도 google 정책 불일치: ${page.path}` });
    }

    // 외국어 제외 정책 중 사이트맵 포함 여부 검증
    const foreignMatch = page.path.match(/^\/(en|ja|zh)(\/.*)?$/);
    if (INDEXED_LOCALES.length === 0 && foreignMatch && !foreignPageIndexed(foreignMatch[1], foreignMatch[2] ?? "/")) {
      issues.push({ code: "FOREIGN_POLICY_MISMATCH", message: `외국어 제외 중 사이트맵에 포함됨: ${page.path}` });
    }
    if (!HREFLANG_ENABLED && page.langs && Object.keys(page.langs).length > 0) {
      issues.push({ code: "HREFLANG_TO_NOINDEX", message: `외국어 제외 중 사이트맵 hreflang 출력됨: ${page.path}` });
    }

    results.push({ url, status: 200, ok: issues.length === 0, issues });
  }

  // 2. 구글 사이트맵 부분집합 + lastmod 다양성 검증
  for (const gp of googlePages) {
    if (!allPathSet.has(gp.path)) {
      results.push({
        url: `${SITE_BASE}${gp.path}`,
        status: 200,
        ok: false,
        issues: [{ code: "SITEMAP_POLICY_MISMATCH", message: "sitemap-google.xml 항목이 sitemap.xml에 없음" }],
      });
    }
  }
  if (allEntries.length > 10 && distinctDays.size <= 3) {
    results.push({
      url: `${SITE_BASE}/sitemap.xml`,
      status: 200,
      ok: false,
      issues: [{ code: "LASTMOD_UNIFORM", message: `lastmod 날짜 다양성 부족 (${distinctDays.size}일)` }],
    });
  }

  // 3. 장소·가이드 title 누락 및 중복 정적 검증
  const titleCheck: PageAuditResult[] = [];
  for (const place of PLACES) {
    const t = placeTitle(place);
    const issues: AuditIssue[] = t ? [] : [{ code: "TITLE_MISSING", message: "placeTitle 누락" }];
    titleCheck.push({
      url: `${SITE_BASE}/weather/${place.slug}`,
      status: 200,
      ok: issues.length === 0,
      issues,
      meta: {
        canonical: `${SITE_BASE}/weather/${place.slug}`,
        robots: null,
        googlebot: null,
        xRobotsTag: null,
        title: t,
        h1: `${place.name} 16일 날씨`,
        textLength: 500,
        hasForecastTable: true,
        hasForecastMissingMark: false,
      },
    });
  }
  for (const g of GUIDES) {
    const issues: AuditIssue[] = g.title ? [] : [{ code: "TITLE_MISSING", message: "guide title 누락" }];
    titleCheck.push({
      url: `${SITE_BASE}/guide/${g.slug}`,
      status: 200,
      ok: issues.length === 0,
      issues,
      meta: {
        canonical: `${SITE_BASE}/guide/${g.slug}`,
        robots: null,
        googlebot: null,
        xRobotsTag: null,
        title: g.title,
        h1: g.h1,
        textLength: 500,
        hasForecastTable: false,
        hasForecastMissingMark: false,
      },
    });
  }

  const titleSummary = summarizeAudit(titleCheck);
  const dupIssuesByUrl = new Map<string, AuditIssue[]>();
  for (const r of titleSummary.results) {
    if (!r.ok) dupIssuesByUrl.set(r.url, r.issues);
  }
  for (const r of results) {
    const extra = dupIssuesByUrl.get(r.url);
    if (extra) {
      r.issues.push(...extra);
      r.ok = false;
    }
  }

  return summarizeAudit(results);
}
