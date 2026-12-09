import type { MetadataRoute } from "next";
import { sitemapPages, toSitemap } from "@/lib/sitemap";

/**
 * 전체 사이트맵 (/sitemap.xml). 네이버·빙·다음에 등록된 주소라 그대로 두고, 구글 전용 noindex 페이지도 함께 적는다.
 * 구글에는 /sitemap-google.xml만 제출한다 (robots.txt도 그쪽을 가리킴). 목록과 기준은 src/lib/sitemap.ts.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return toSitemap(sitemapPages());
}
