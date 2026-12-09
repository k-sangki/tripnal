import type { MetadataRoute } from "next";
import { sitemapPages, toSitemap } from "@/lib/sitemap";

/**
 * 구글용 사이트맵 (/sitemap.xml, GSC·robots.txt 등록). 구글봇이 색인할 수 있는 주소만 적는다.
 * 구글 전용 noindex 페이지까지 담은 전체 목록은 /sitemap-all.xml (네이버·빙·다음용). 목록과 기준은 src/lib/sitemap.ts.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return toSitemap(sitemapPages().filter((p) => p.google));
}
