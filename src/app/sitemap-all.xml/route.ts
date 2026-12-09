/**
 * 네이버·빙·다음용 전체 사이트맵 (/sitemap-all.xml). 구글 전용 noindex 페이지도 다른 검색엔진에는 색인 대상이라 함께 적는다.
 * 구글용은 /sitemap.xml. robots.txt에는 적지 않고 각 웹마스터 도구에 직접 제출한다. 목록과 기준은 src/lib/sitemap.ts.
 */
import { renderSitemapXml, sitemapPages, toSitemap } from "@/lib/sitemap";

export const dynamic = "force-static";

export function GET() {
  return new Response(renderSitemapXml(toSitemap(sitemapPages())), {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}
