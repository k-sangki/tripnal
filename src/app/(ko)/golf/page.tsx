import type { Metadata } from "next";
import Link from "next/link";
import { GolfFinder } from "@/components/GolfFinder";
import { WeatherApp } from "@/components/WeatherApp";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { GOLF_COURSES, activeGolfRegions, coursesIn } from "@/lib/golf";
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
      {/* 예보 화면 안에 홍보 띠가 있어 머리 띠는 끈다 (메인과 같게) */}
      <SiteHeader overseasBanner={false} />
      {/* 상단 골프 탭: 메인과 같은 예보 화면을 골프 기준으로 (SK 2026-12-17) */}
      <WeatherApp initialPlace={null} initialLeisure="golf" tabMode lockLeisure />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <h1 style={{ fontSize: 24, letterSpacing: "-0.03em" }}>⛳ 전국 골프장 보기</h1>
      <p className="sub" style={{ margin: "4px 0 12px" }}>
        {GOLF_COURSES.length}곳 · 지역·날씨로 골라 보고, 누르면 3시간 간격 예보를 볼 수 있어요
      </p>
      <GolfFinder
        regions={regions.map((r) => ({
          ...r,
          courses: coursesIn(r).map(({ slug, name, region, aliases }) => ({ slug, name, region, aliases })),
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
