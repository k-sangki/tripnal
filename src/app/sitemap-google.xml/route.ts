/**
 * 구글용 사이트맵 (/sitemap-google.xml). 구글봇이 색인할 수 있는 주소만 적는다 (구글 전용 noindex 페이지 제외).
 * GSC에는 이것만 제출하고, robots.txt의 Sitemap 줄도 이것을 가리킨다.
 * 전체 목록은 /sitemap.xml (네이버·빙·다음에 등록된 주소). 목록과 기준은 src/lib/sitemap.ts.
 */
import { renderSitemapXml, sitemapPages, toSitemap } from "@/lib/sitemap";

export const dynamic = "force-static";

export function GET() {
  return new Response(renderSitemapXml(toSitemap(sitemapPages().filter((p) => p.google))), {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}
