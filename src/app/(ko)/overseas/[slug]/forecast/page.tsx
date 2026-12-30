import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { WeatherApp } from "@/components/WeatherApp";
import { DESTINATIONS, destinationOffset, getDestination, type Destination } from "@/lib/overseas";
import { placeSummary } from "@/lib/seo";
import { NOINDEX } from "@/lib/indexing";
import { getForecast } from "@/lib/weather";
import type { Forecast } from "@/lib/weather/types";

/** 요청마다 그린다 (현지 날짜가 바뀌므로) */
export const dynamic = "force-dynamic";

function title(d: Destination) {
  return `${d.name} 실시간·월별 날씨 · 이번주 ${d.country} 여행, 우산이냐 선글라스냐`;
}

/** 앞으로 7일(현지 날짜) 낮 최고 범위와 비 오는 날 수. 예보가 없으면 기본 문장 (CTR 개선 2026-10-27) */
function liveDescription(d: Destination, f: Forecast | null) {
  const days = f?.days.slice(0, 7) ?? [];
  const highs = days.map((x) => x.tMax).filter((v): v is number => v != null);
  if (!highs.length) return description(d);
  const wet = days.filter((x) => x.precipSum >= 1).length;
  const hook = wet >= 4 ? "우산은 기본, 실내 코스도 챙기세요" : wet >= 1 ? "우산은 접이식으로 하나" : "선글라스 챙길 각";
  return `${d.name} 앞으로 7일 낮 최고 ${Math.round(Math.min(...highs))}~${Math.round(Math.max(...highs))}°, 비 오는 날 ${wet}일. ${hook}! 현지 시간 3시간 간격 예보로 옷차림과 일정을 정하세요.`;
}

function description(d: Destination) {
  return `${d.name}(${d.country}) 이번주·다음 주 날씨를 3시간 간격, 현지 시간으로. 기온·체감온도·비·바람과 일출·일몰을 한눈에 보고 해외여행 일정과 옷차림을 정하세요.`;
}

export async function generateMetadata({ params }: PageProps<"/overseas/[slug]/forecast">): Promise<Metadata> {
  const d = getDestination((await params).slug);
  if (!d) return {};
  const url = `/overseas/${d.slug}/forecast`;
  const image = `/api/og?slug=${d.slug}`;
  // 본문과 같은 예보 (getForecast가 캐시하므로 두 번 계산하지 않는다)
  const forecast = await getForecast(d.lat, d.lon, d.elevation, undefined, destinationOffset(d), { previousFirst: true }).catch(() => null);
  const desc = liveDescription(d, forecast);
  return {
    title: title(d),
    description: desc,
    keywords: [d.name, ...(d.aliases ?? [])].flatMap((n) => [`${n} 날씨`, `${n} 이번주 날씨`]),
    alternates: { canonical: url },
    // 도시 페이지와 겹치는 예보표라 검색에서 뺀다 (애드센스 품질 대응)
    robots: NOINDEX,
    openGraph: { siteName: "트립날씨", locale: "ko_KR", title: title(d), description: desc, url, images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title: title(d), description: desc, images: [image] },
  };
}

export default async function DestinationForecastPage({ params }: PageProps<"/overseas/[slug]/forecast">) {
  const d = getDestination((await params).slug);
  if (!d) notFound();
  const offset = destinationOffset(d);

  let forecast: Forecast | null = null;
  try {
    forecast = await getForecast(d.lat, d.lon, d.elevation, undefined, offset, { previousFirst: true });
  } catch (e) {
    console.error(e);
  }

  const related = DESTINATIONS.filter((x) => x.slug !== d.slug && x.group === d.group);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "TouristDestination", name: d.name, address: d.country, geo: { "@type": "GeoCoordinates", latitude: d.lat, longitude: d.lon } },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "트립날씨", item: "https://tripnalc.com/" },
          { "@type": "ListItem", position: 2, name: "해외 날씨", item: "https://tripnalc.com/overseas" },
          { "@type": "ListItem", position: 3, name: `${d.name} 날씨`, item: `https://tripnalc.com/overseas/${d.slug}` },
          { "@type": "ListItem", position: 4, name: `${d.name} 실시간 날씨`, item: `https://tripnalc.com/overseas/${d.slug}/forecast` },
        ],
      },
    ],
  };

  return (
    <div className="shell">
      {(forecast?.stale || forecast?.refreshing) && <div hidden data-forecast-stale="" />}
      <SiteHeader overseasBanner={false} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Link href={`/overseas/${d.slug}`} className="city-crumb">
        ← {d.name} 월별 날씨·여행 정보
      </Link>
      <WeatherApp
        initialPlace={{ name: d.name, lat: d.lat, lon: d.lon, address: d.country, slug: d.slug }}
        initialForecast={forecast}
        initialLeisure="travel"
        headingSuffix="16일 날씨"
        overseasOffset={offset}
      />

      <section className="card seo-text" style={{ marginTop: 16 }}>
        <h2>{d.name} 여행 날씨 요약</h2>
        {forecast ? placeSummary({ name: d.name, leisure: "travel" }, forecast).map((line) => <p key={line}>{line}</p>) : <p>예보를 불러오는 중입니다.</p>}
        <p>
          {d.name}({d.country})의 날씨를 오늘부터 최대 16일까지 3시간 간격으로, 모두 현지 시간 기준으로 보여드립니다. 기간을 직접 고르면 여행 일정만
          볼 수 있고, 캡처 버튼으로 이미지를 저장해 일행과 공유할 수 있습니다.
        </p>
      </section>

      {related.length > 0 && (
        <section className="card" style={{ marginTop: 12 }}>
          <h2 className="card-title">{d.group} 다른 여행지 16일 날씨</h2>
          <nav className="city-links">
            {related.map((x) => (
              <Link key={x.slug} href={`/overseas/${x.slug}/forecast`}>
                <b>{x.name}</b>
              </Link>
            ))}
          </nav>
          <p className="city-links-all">
            <Link href="/overseas">해외 날씨 전체 보기 →</Link>
          </p>
        </section>
      )}
      <SiteFooter />
    </div>
  );
}
