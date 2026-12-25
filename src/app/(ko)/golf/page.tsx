import type { Metadata } from "next";
import Link from "next/link";
import { GolfHome } from "@/components/golf/GolfHome";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { GOLF_COURSES, activeGolfRegions, coursesIn } from "@/lib/golf";
import { kstDate } from "@/lib/time";
import { Flag } from "@/components/Flag";

export const metadata: Metadata = {
  title: { absolute: "전국 골프장 날씨 · 티오프 시간별 바람·강수 · 지역별 CC 이번주·주말" },
  description: `전국 ${GOLF_COURSES.length}곳 골프장(CC) 날씨를 경기·강원·충청·전라·경상·제주 지역별로. 티오프 시간대(1·2·3부) 바람 세기·방향·돌풍, 강수량·강수확률, 낙뢰, 체감온도를 3시간 간격으로 확인하세요.`,
  keywords: ["골프장 날씨", "전국 골프장 날씨", "CC 날씨", "라운딩 날씨", "골프 날씨", "주말 골프장 날씨"],
  alternates: { canonical: "/golf" },
  openGraph: { siteName: "트립날씨", locale: "ko_KR", url: "/golf" },
};

export default function GolfIndex() {
  const regions = activeGolfRegions();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "tripnalc", item: "https://tripnalc.com/" },
      { "@type": "ListItem", position: 2, name: "전국 골프장 날씨", item: "https://tripnalc.com/golf" },
    ],
  };
  return (
    <div className="shell">
      {/* 탭 홈은 검색이 맨 위에 오게 머리 띠를 끈다 */}
      <SiteHeader overseasBanner={false} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <GolfHome
        serverToday={kstDate()}
        regions={regions.map((r) => ({
          ...r,
          courses: coursesIn(r).map(({ slug, name, region, aliases, lat, lon, elevation }) => ({ slug, name, region, aliases, lat, lon, elevation })),
        }))}
      />
      <section className="card seo-text" style={{ marginTop: 16 }}>
        <h2>골프장 날씨, 이렇게 보세요</h2>
        <p>
          라운딩은 4~5시간 밖에 있으니 티오프 시각 하나보다 그 뒤 몇 시간의 비·바람이 중요합니다. 골프장 페이지에서 3시간 간격으로 강수량·강수확률,
          낙뢰, 풍속·돌풍, 체감온도를 함께 확인하세요.
        </p>
        <p>
          예보는 <Flag c="eu" />ECMWF(유럽)·<Flag c="us" />GFS(미국)·<Flag c="de" />ICON(독일) 세 모델의 가운데 값이며, 골프장 위치의 고도로 기온을 보정합니다. 골프장 위치는 OpenStreetMap(©
          OpenStreetMap contributors) 자료입니다.
        </p>
        <p className="guide-link">
          📖 <Link href="/guide/golf-weather">골프 날씨 보는 법: 바람·기온·비가 스코어에 주는 영향 →</Link> ·{" "}
          <Link href="/guide/rain-probability">강수확률과 강수량 해석 →</Link>
        </p>
      </section>
      <SiteFooter pcAd />
    </div>
  );
}
