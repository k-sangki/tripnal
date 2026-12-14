import { describe, expect, it } from "vitest";
import { auditPageResponse, parseHtmlForAudit, runStaticRepoAudit, summarizeAudit } from "./seoAudit";

const sampleHtml = (opts: {
  canonical?: string;
  robots?: string;
  googlebot?: string;
  title?: string;
  h1?: string;
  extraH1?: string;
  body?: string;
  missingForecast?: boolean;
  hreflang?: boolean;
}) => `<!doctype html>
<html lang="ko"><head>
${opts.title !== undefined ? `<title>${opts.title}</title>` : "<title>오대산 비로봉 날씨</title>"}
${opts.canonical ? `<link rel="canonical" href="${opts.canonical}" />` : ""}
${opts.robots ? `<meta name="robots" content="${opts.robots}" />` : ""}
${opts.googlebot ? `<meta name="googlebot" content="${opts.googlebot}" />` : ""}
${opts.hreflang ? `<link rel="alternate" hreflang="en" href="https://tripnalc.com/en" />` : ""}
</head><body>
${opts.missingForecast ? '<div hidden data-forecast-missing=""></div>' : '<table class="ftab"><tr><td>1</td></tr></table>'}
${opts.h1 !== undefined ? (opts.h1 ? `<h1>${opts.h1}</h1>` : "") : "<h1>오대산 비로봉 16일 날씨</h1>"}
${opts.extraH1 ? `<h1>${opts.extraH1}</h1>` : ""}
<main><p>${opts.body ?? "오대산 비로봉은 강원 평창군 해발 1,563m에 위치한 명산으로, 정상 고도 보정 기온과 체감온도, 풍속, 돌풍, 강수 정보를 3시간 간격으로 제공합니다. ".repeat(4)}</p></main>
</body></html>`;

describe("seoAudit", () => {
  it("정상 색인 허용 페이지 통과", () => {
    const res = auditPageResponse(
      { url: "https://tripnalc.com/weather/odaesan-birobong", expectIndex: true, expectGoogleIndex: true, expectForecast: true },
      200,
      sampleHtml({ canonical: "https://tripnalc.com/weather/odaesan-birobong" }),
    );
    expect(res.ok).toBe(true);
    expect(res.issues).toEqual([]);
  });

  it("구글 전용 noindex(골프장) 정책 일치 검증", () => {
    const ok = auditPageResponse(
      { url: "https://tripnalc.com/weather/philos-cc", expectIndex: true, expectGoogleIndex: false, expectForecast: true },
      200,
      sampleHtml({ canonical: "https://tripnalc.com/weather/philos-cc", robots: "index, follow", googlebot: "noindex, follow" }),
    );
    expect(ok.ok).toBe(true);

    const bad = auditPageResponse(
      { url: "https://tripnalc.com/weather/philos-cc", expectIndex: true, expectGoogleIndex: false, expectForecast: true },
      200,
      sampleHtml({ canonical: "https://tripnalc.com/weather/philos-cc", robots: "index, follow" }),
    );
    expect(bad.ok).toBe(false);
    expect(bad.issues.map((i) => i.code)).toContain("GOOGLEBOT_POLICY_MISMATCH");
  });

  it("예보 누락, canonical 불일치, X-Robots-Tag 충돌, hreflang 노출, title 중복을 감지한다", () => {
    const a = auditPageResponse(
      { url: "https://tripnalc.com/weather/a", expectIndex: true, expectGoogleIndex: true, expectForecast: true },
      200,
      sampleHtml({ canonical: "https://tripnalc.com/weather/other", title: "같은 제목", missingForecast: true, hreflang: true }),
      "noindex",
    );
    const b = auditPageResponse(
      { url: "https://tripnalc.com/weather/b", expectIndex: true, expectGoogleIndex: true, expectForecast: true },
      200,
      sampleHtml({ canonical: "https://tripnalc.com/weather/b", title: "같은 제목" }),
    );
    const summary = summarizeAudit([a, b]);
    expect(summary.failed).toBe(2);
    expect(summary.errorCounts.CANONICAL_MISMATCH).toBe(1);
    expect(summary.errorCounts.FORECAST_MISSING).toBe(1);
    expect(summary.errorCounts.X_ROBOTS_CONFLICT).toBe(1);
    expect(summary.errorCounts.HREFLANG_TO_NOINDEX).toBe(1);
    expect(summary.errorCounts.TITLE_DUPLICATE).toBe(2);
  });

  it("외국어 제외 정책 검증", () => {
    const ok = auditPageResponse(
      { url: "https://tripnalc.com/en", expectIndex: false, expectGoogleIndex: false, isForeign: true },
      200,
      sampleHtml({ canonical: "https://tripnalc.com/en", robots: "noindex, follow" }),
    );
    expect(ok.ok).toBe(true);

    const bad = auditPageResponse(
      { url: "https://tripnalc.com/en", expectIndex: false, expectGoogleIndex: false, isForeign: true },
      200,
      sampleHtml({ canonical: "https://tripnalc.com/en" }),
    );
    expect(bad.issues.map((i) => i.code)).toContain("FOREIGN_POLICY_MISMATCH");
  });

  it("HTML 파서가 H1 중복과 본문 길이를 정확히 추출한다", () => {
    const parsed = parseHtmlForAudit(sampleHtml({ extraH1: "두 번째 제목", body: "짧음" }));
    expect(parsed.h1s).toHaveLength(2);
    expect(parsed.textLength).toBeLessThan(100);
  });

  it("현재 저장소 정적 검증이 오류 없이 통과한다", () => {
    const report = runStaticRepoAudit();
    expect(report.total).toBeGreaterThan(1000);
    expect(report.failed).toBe(0);
    expect(report.errorCounts).toEqual({});
  });
});
