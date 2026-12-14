#!/usr/bin/env node
/**
 * 읽기 전용 검색 정책 및 HTML 자동 점검 CLI (P0 PR 1).
 *
 * - 정적 점검(--mode=static): 저장소의 sitemap/indexing/lastmod/title 규칙을 서버 요청 없이 검사한다.
 * - 라이브 점검(--mode=live): 낮은 동시성(기본 1), 요청 간격(기본 1500ms), 연속 오류 대기·중단 조건을 지켜
 *   /sitemap.xml, /sitemap-google.xml, 외국어 제외 페이지를 검사하고 URL별·오류유형별 결과를 출력한다.
 *
 * 사용 예:
 *   node scripts/seo-audit.mjs --mode=static
 *   node scripts/seo-audit.mjs --mode=live --base=https://tripnalc.com --limit=20 --delay=1600
 *   node scripts/seo-audit.mjs --mode=live --target=google --json
 */
import { readFileSync } from "node:fs";

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, ...rest] = a.replace(/^--/, "").split("=");
    return [k, rest.length ? rest.join("=") : "true"];
  }),
);

const MODE = args.mode ?? "static";
const BASE = (args.base ?? "https://tripnalc.com").replace(/\/+$/, "");
const DELAY_MS = Math.max(500, Number(args.delay ?? 1500));
const LIMIT = args.limit ? Math.max(1, Number(args.limit)) : null;
const TARGET = args.target ?? "google"; // google | full | all
const MAX_CONSECUTIVE_ERRORS = Math.max(1, Number(args["max-errors"] ?? 3));
const JSON_OUT = args.json === "true";

const UAS = {
  googlebot: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  yeti: "Mozilla/5.0 (compatible; Yeti/1.1; +https://naver.me/spd)",
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function unescapeHtml(s) {
  return s
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&#x27;", "'");
}

function getAttr(tag, name) {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i");
  const m = tag.match(re);
  return m ? unescapeHtml(m[1] ?? m[2] ?? "") : null;
}

function parseSitemapXml(xml) {
  const out = [];
  for (const m of xml.matchAll(/<url>([\s\S]*?)<\/url>/gi)) {
    const block = m[1];
    const loc = block.match(/<loc>([^<]+)<\/loc>/i)?.[1]?.trim();
    const lastmod = block.match(/<lastmod>([^<]+)<\/lastmod>/i)?.[1]?.trim() ?? null;
    if (loc) out.push({ loc, lastmod });
  }
  return out;
}

function parseHtml(html) {
  const linkTags = html.match(/<link\b[^>]*>/gi) ?? [];
  const canonicals = [];
  const hreflangs = [];
  for (const tag of linkTags) {
    const rel = (getAttr(tag, "rel") ?? "").toLowerCase();
    const href = getAttr(tag, "href");
    if (rel === "canonical" && href) canonicals.push(href);
    if (rel === "alternate" && href && getAttr(tag, "hreflang")) {
      hreflangs.push({ lang: getAttr(tag, "hreflang"), href });
    }
  }
  const metaTags = html.match(/<meta\b[^>]*>/gi) ?? [];
  const robots = [];
  const googlebot = [];
  for (const tag of metaTags) {
    const name = (getAttr(tag, "name") ?? "").toLowerCase();
    const content = getAttr(tag, "content");
    if (!content) continue;
    if (name === "robots") robots.push(content);
    if (name === "googlebot") googlebot.push(content);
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
    robots,
    googlebot,
    hreflangs,
    title: title || null,
    h1s,
    textLength: visible.length,
    forecastMissing: html.includes("data-forecast-missing"),
    hasForecastTable: html.includes('class="ftab'),
  };
}

function normUrl(u) {
  const p = new URL(u);
  return `${p.origin}${p.pathname === "/" ? "/" : p.pathname.replace(/\/+$/, "")}`;
}

function runStatic() {
  const lastmod = JSON.parse(readFileSync("src/data/lastmod.json", "utf8"));
  const golf = JSON.parse(readFileSync("src/data/golf.json", "utf8"));
  const overseas = JSON.parse(readFileSync("src/data/overseas.json", "utf8"));
  const placesSrc = readFileSync("src/lib/places.ts", "utf8");
  const guidesSrc = readFileSync("src/data/guides.ts", "utf8");
  const indexingSrc = readFileSync("src/lib/indexing.ts", "utf8");
  const i18nSrc = readFileSync("src/lib/i18n.ts", "utf8");

  const placeSlugs = [...placesSrc.matchAll(/slug:\s*"([a-z0-9-]+)"/g)].map((m) => m[1]);
  const guideSlugs = [...guidesSrc.matchAll(/^\s+slug:\s*"([a-z0-9-]+)"/gm)].map((m) => m[1]);
  const indexedLocalesEmpty = /INDEXED_LOCALES:\s*readonly\s+string\[\]\s*=\s*\[\s*\]/.test(indexingSrc);
  const hreflangDisabled = /HREFLANG_ENABLED\s*=\s*false/.test(i18nSrc);

  const expectedPaths = [
    "/",
    "/weather",
    "/overseas",
    "/weekend",
    "/tide",
    "/golf",
    "/guide",
    "/about",
    "/privacy",
    "/contact",
    ...placeSlugs.map((s) => `/weather/${s}`),
    ...golf.map((g) => `/weather/${g.slug}`),
    ...overseas.map((d) => `/overseas/${d.slug}`),
    ...guideSlugs.map((s) => `/guide/${s}`),
  ];

  const results = [];
  const distinctDays = new Set();
  for (const path of expectedPaths) {
    const issues = [];
    const lm = lastmod[path];
    if (!lm) issues.push({ code: "LASTMOD_MISSING", message: `lastmod 누락: ${path}` });
    else if (Number.isNaN(Date.parse(lm))) issues.push({ code: "LASTMOD_INVALID", message: `lastmod 형식 오류: ${lm}` });
    else distinctDays.add(lm.slice(0, 10));
    results.push({ url: `${BASE}${path}`, ok: issues.length === 0, issues });
  }

  const policyChecks = [];
  if (indexedLocalesEmpty && !hreflangDisabled) {
    policyChecks.push({ code: "HREFLANG_TO_NOINDEX", message: "INDEXED_LOCALES가 비어 있는데 HREFLANG_ENABLED가 true임" });
  }
  if (distinctDays.size <= 3) {
    policyChecks.push({ code: "LASTMOD_UNIFORM", message: `lastmod 날짜 다양성 부족 (${distinctDays.size}일)` });
  }
  if (policyChecks.length) {
    results.push({ url: `${BASE}/sitemap.xml`, ok: false, issues: policyChecks });
  }

  return aggregate(results, { mode: "static", distinctLastmodDays: distinctDays.size, indexedLocalesEmpty, hreflangDisabled });
}

let lastReqAt = 0;
let consecutiveErrors = 0;

async function politeFetch(url, ua) {
  const wait = DELAY_MS - (Date.now() - lastReqAt);
  if (wait > 0) await sleep(wait);
  const res = await fetch(url, {
    headers: {
      "User-Agent": ua,
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "ko-KR,ko;q=0.9",
    },
    redirect: "follow",
  });
  lastReqAt = Date.now();
  const body = await res.text();
  if (res.status >= 500 || res.status === 429) {
    consecutiveErrors++;
    const backoff = 5000 * consecutiveErrors;
    if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
      throw new Error(`연속 ${consecutiveErrors}회 오류(${res.status})로 중단: ${url}`);
    }
    await sleep(backoff);
  } else {
    consecutiveErrors = 0;
  }
  return { status: res.status, headers: res.headers, body };
}

async function runLive() {
  const smFullRes = await politeFetch(`${BASE}/sitemap.xml`, UAS.yeti);
  const smGoogleRes = await politeFetch(`${BASE}/sitemap-google.xml`, UAS.googlebot);
  const fullList = parseSitemapXml(smFullRes.body);
  const googleList = parseSitemapXml(smGoogleRes.body);
  const fullSet = new Set(fullList.map((e) => normUrl(e.loc)));
  const googleSet = new Set(googleList.map((e) => normUrl(e.loc)));

  const queue = [];
  const chosen = TARGET === "full" ? fullList : TARGET === "all" ? fullList : googleList;
  const slice = LIMIT ? chosen.slice(0, LIMIT) : chosen;
  for (const item of slice) {
    const u = normUrl(item.loc);
    queue.push({
      url: u,
      lastmod: item.lastmod,
      expectIndex: fullSet.has(u),
      expectGoogleIndex: googleSet.has(u),
      expectForecast: /\/weather\/[^/]+$/.test(new URL(u).pathname) || new URL(u).pathname === "/",
      isForeign: false,
    });
  }
  // 외국어 제외 정책 표본 확인
  for (const p of ["/en", "/ja", "/zh", "/overseas/cebu/12"]) {
    queue.push({ url: `${BASE}${p}`, lastmod: null, expectIndex: false, expectGoogleIndex: false, expectForecast: false, isForeign: p !== "/overseas/cebu/12" });
  }

  const results = [];
  let aborted = null;
  try {
    for (const item of queue) {
      const ua = item.expectGoogleIndex ? UAS.googlebot : UAS.yeti;
      const res = await politeFetch(item.url, ua);
      const issues = [];
      if (res.status !== 200) {
        issues.push({ code: "HTTP_NON_200", message: `HTTP ${res.status}` });
        results.push({ url: item.url, status: res.status, ok: false, issues });
        continue;
      }
      const parsed = parseHtml(res.body);
      const xRobots = res.headers.get("x-robots-tag");
      const robotsNoindex = parsed.robots.some((v) => /\bnoindex\b/i.test(v));
      const gbotNoindex = parsed.googlebot.some((v) => /\bnoindex\b/i.test(v));

      if (!parsed.canonical) issues.push({ code: "CANONICAL_MISSING", message: "canonical 없음" });
      else if (normUrl(new URL(parsed.canonical, item.url).toString()) !== item.url) {
        issues.push({ code: "CANONICAL_MISMATCH", message: `canonical=${parsed.canonical}` });
      }
      if (item.isForeign && !robotsNoindex) {
        issues.push({ code: "FOREIGN_POLICY_MISMATCH", message: "외국어 noindex 없음" });
      } else if (item.expectIndex && robotsNoindex) {
        issues.push({ code: "ROBOTS_POLICY_MISMATCH", message: `robots=${parsed.robots.join("|")}` });
      } else if (!item.expectIndex && !robotsNoindex) {
        issues.push({ code: "ROBOTS_POLICY_MISMATCH", message: "noindex 누락" });
      }
      if (item.expectGoogleIndex && (gbotNoindex || robotsNoindex)) {
        issues.push({ code: "GOOGLEBOT_POLICY_MISMATCH", message: `googlebot=${parsed.googlebot.join("|")}` });
      } else if (!item.expectGoogleIndex && item.expectIndex && !gbotNoindex) {
        issues.push({ code: "GOOGLEBOT_POLICY_MISMATCH", message: "googlebot noindex 누락" });
      }
      if (xRobots && item.expectIndex && item.expectGoogleIndex && /\bnoindex\b/i.test(xRobots)) {
        issues.push({ code: "X_ROBOTS_CONFLICT", message: `X-Robots-Tag=${xRobots}` });
      }
      if (parsed.hreflangs.length > 0) {
        issues.push({ code: "HREFLANG_TO_NOINDEX", message: `hreflang ${parsed.hreflangs.length}건` });
      }
      if (!parsed.title) issues.push({ code: "TITLE_MISSING", message: "title 없음" });
      if (parsed.h1s.length === 0) issues.push({ code: "H1_MISSING", message: "H1 없음" });
      if (parsed.h1s.length > 1) issues.push({ code: "H1_MULTIPLE", message: `H1 ${parsed.h1s.length}개` });
      if (parsed.textLength < 200) issues.push({ code: "BODY_TOO_SHORT", message: `본문 ${parsed.textLength}자` });
      if (item.expectForecast && parsed.forecastMissing) {
        issues.push({ code: "FORECAST_MISSING", message: "data-forecast-missing" });
      }
      if (item.expectIndex && !item.lastmod) {
        issues.push({ code: "LASTMOD_MISSING", message: "lastmod 없음" });
      }

      results.push({
        url: item.url,
        status: res.status,
        ok: issues.length === 0,
        issues,
        title: parsed.title,
        h1: parsed.h1s[0] ?? null,
        forecastTable: parsed.hasForecastTable,
      });
    }
  } catch (e) {
    aborted = String(e.message ?? e);
  }

  // title 중복 검사
  const titleMap = new Map();
  for (const r of results) {
    if (!r.title) continue;
    const arr = titleMap.get(r.title) ?? [];
    arr.push(r);
    titleMap.set(r.title, arr);
  }
  for (const [t, arr] of titleMap) {
    if (arr.length <= 1) continue;
    for (const r of arr) {
      r.issues.push({ code: "TITLE_DUPLICATE", message: `중복 title (${arr.length}건): ${t}` });
      r.ok = false;
    }
  }

  return aggregate(results, {
    mode: "live",
    base: BASE,
    target: TARGET,
    sitemapFullCount: fullList.length,
    sitemapGoogleCount: googleList.length,
    googleNotInFull: [...googleSet].filter((u) => !fullSet.has(u)).length,
    aborted,
  });
}

function aggregate(results, extra) {
  const errorCounts = {};
  let passed = 0;
  for (const r of results) {
    if (r.ok) passed++;
    for (const i of r.issues) errorCounts[i.code] = (errorCounts[i.code] ?? 0) + 1;
  }
  return { ...extra, total: results.length, passed, failed: results.length - passed, errorCounts, results };
}

const report = MODE === "live" ? await runLive() : runStatic();

if (JSON_OUT) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`[seo-audit:${report.mode}] total=${report.total} passed=${report.passed} failed=${report.failed}`);
  if (report.sitemapFullCount != null) {
    console.log(`sitemaps: full=${report.sitemapFullCount} google=${report.sitemapGoogleCount} googleNotInFull=${report.googleNotInFull}`);
  }
  if (report.aborted) console.log(`ABORTED: ${report.aborted}`);
  console.log("errorCounts:", JSON.stringify(report.errorCounts));
  for (const r of report.results.filter((x) => !x.ok)) {
    console.log(`FAIL ${r.url} -> ${r.issues.map((i) => `${i.code}(${i.message})`).join(", ")}`);
  }
}
process.exit(report.failed > 0 || report.aborted ? 1 : 0);
