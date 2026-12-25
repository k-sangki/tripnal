import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { WeatherApp } from "@/components/WeatherApp";
import { getLeisure, type LeisureId } from "@/lib/leisure";
import { PLACES } from "@/lib/places";

/**
 * 상단 캠핑 탭 페이지 (SK 2026-12-17, 등산은 2026-12-25부터 HikingHome): 메인과 같은 예보 화면을 그 활동 기준으로 보여 주고,
 * 아래에 그 활동 장소 목록만 둔다 (예전엔 /weather#hiking·#camping 으로 같은 페이지의 스크롤만 바뀌었음).
 */
export function TabPlacesPage({ leisure, title }: { leisure: LeisureId; title: string }) {
  const l = getLeisure(leisure);
  const list = PLACES.filter((p) => p.leisure === leisure);
  return (
    <div className="shell">
      {/* 예보 화면 안에 홍보 띠가 있어 머리 띠는 끈다 (메인과 같게) */}
      <SiteHeader overseasBanner={false} />
      <WeatherApp initialPlace={null} initialLeisure={leisure} tabMode lockLeisure />
      <section className="card" style={{ marginTop: 16 }}>
        <h1 className="card-title" style={{ fontSize: 18 }}>
          {l.emoji} {title}
        </h1>
        <nav className="place-links">
          {list.map((p) => (
            <Link key={p.slug} href={`/weather/${p.slug}`}>
              {p.name} 날씨
            </Link>
          ))}
        </nav>
      </section>
      <SiteFooter pcAd />
    </div>
  );
}
