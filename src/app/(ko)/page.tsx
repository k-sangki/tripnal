import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { WeatherApp, type AppPlace } from "@/components/WeatherApp";
import { languageAlternates } from "@/lib/i18n";
import { HOME_TITLE, homeDescription } from "@/lib/brand";
import { getLeisure } from "@/lib/leisure";
import { clampPeriod, periodLabel } from "@/lib/period";
import { kstDate } from "@/lib/time";
import { getForecast, isInKorea, logForecastStatus } from "@/lib/weather";
import { verdictShareTitle } from "@/lib/verdict";
import { loadWeekend, weekendBest } from "@/lib/weekend";

/** WeatherApp의 기본 장소(서울)와 같은 좌표 */
const SEOUL = { lat: 37.5665, lon: 126.978 };

function one(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

/** 검색엔진이 사이트 이름을 "트립날씨"로 알 수 있게 */
const SITE_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": "https://tripnalc.com/#website",
      name: "트립날씨",
      // 주소(tripnalc.com)는 넣지 않는다: 구글이 대체 이름으로 주소를 고르기 쉬워짐
      alternateName: ["트립날씨 tripnalc", "tripnalc"],
      url: "https://tripnalc.com/",
      inLanguage: "ko",
      publisher: { "@id": "https://tripnalc.com/#organization" },
    },
    {
      // AI 답변·검색이 "누가 만든 어떤 서비스인지" 알 수 있게
      "@type": "Organization",
      "@id": "https://tripnalc.com/#organization",
      name: "트립날씨",
      alternateName: "tripnalc",
      url: "https://tripnalc.com/",
      logo: "https://tripnalc.com/icon-v4-512.png",
      email: "contact@tripnalc.com",
      description: "캠핑·등산·낚시·자전거·골프·여행을 위한 대한민국 레저 날씨. ECMWF·GFS·ICON 세 예보의 중간값으로 16일 뒤까지 3시간 간격 예보를 보여 준다.",
      areaServed: "KR",
    },
  ],
};

/** 공유 링크(장소·기간이 붙은 주소)는 카카오톡 등에서 그 장소·기간 날씨가 미리보기로 보이게 한다 */
export async function generateMetadata({ searchParams }: PageProps<"/">): Promise<Metadata> {
  const sp = await searchParams;
  const lat = Number(one(sp.lat));
  const lon = Number(one(sp.lon));
  if (!one(sp.lat) || !Number.isFinite(lat) || !Number.isFinite(lon) || !isInKorea(lat, lon)) {
    // 기본 홈: 설명에 이번 주말 1등 장소를 넣는다 (CTR 개선 2026-10-27). 자료가 없으면 layout 기본 설명
    const w = weekendBest(await loadWeekend(), kstDate());
    // 기본 홈도 자기 자신을 canonical로 (11/18 점검 때 빠져 있었음)
    if (!w) return { title: { absolute: HOME_TITLE }, alternates: { canonical: "/", languages: languageAlternates("/") } };
    const description = homeDescription(w);
    return {
      title: { absolute: HOME_TITLE },
      description,
      alternates: { canonical: "/", languages: languageAlternates("/") },
      openGraph: { siteName: "트립날씨", locale: "ko_KR", title: HOME_TITLE, description },
    };
  }
  const name = one(sp.name)?.slice(0, 40) || "선택한 위치";
  const leisure = getLeisure(one(sp.act));
  const period = clampPeriod(one(sp.from), one(sp.to), kstDate());
  const title = `${name} ${leisure.label} 날씨`;
  const description = `${periodLabel(period)} ${name} 날씨를 3시간 간격으로 확인하세요.`;
  const q = new URLSearchParams({ lat: lat.toFixed(4), lon: lon.toFixed(4), name, act: leisure.id, from: period.from, to: period.to });
  // 판정 카드에서 보낸 링크는 그날 판정 그림으로
  const vd = one(sp.vd);
  const shareTitle = verdictShareTitle(name, leisure.label, vd);
  if (shareTitle) q.set("vd", vd!);
  const image = `/api/og?${q}`;
  return {
    title,
    description,
    // 같은 장소라도 기간마다 다른 화면이라 검색에는 기본 주소만 남긴다
    // 영어·일본어 홈과 서로 가리킨다 (hreflang)
    alternates: { canonical: "/", languages: languageAlternates("/") },
    openGraph: { siteName: "트립날씨", locale: "ko_KR", title: shareTitle ?? title, description, images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function Home({ searchParams }: PageProps<"/">) {
  const sp = await searchParams;
  const lat = Number(one(sp.lat));
  const lon = Number(one(sp.lon));
  const place: AppPlace | null =
    Number.isFinite(lat) && Number.isFinite(lon) && isInKorea(lat, lon) && one(sp.lat)
      ? { name: one(sp.name)?.slice(0, 40) || "선택한 위치", lat, lon }
      : null;
  // 위치를 모를 때 보여 줄 서울 예보를 HTML에 미리 넣는다 (SK 2026-12-10: 구글 렌더링에서 빈 예보·JSON 오류 방지).
  // 느리거나 실패하면 지금처럼 브라우저가 불러온다 (HTML 응답을 붙잡지 않게 3초까지만 기다림)
  let defaultForecastError: unknown;
  const defaultForecast = place
    ? null
    : await Promise.race([
        getForecast(SEOUL.lat, SEOUL.lon, undefined, undefined, undefined, { previousFirst: true }).catch((e) => {
          defaultForecastError = e;
          return null;
        }),
        new Promise<null>((r) =>
          setTimeout(() => {
            defaultForecastError = new Error("home defaultForecast timeout(3s)");
            r(null);
          }, 3000),
        ),
      ]);
  if (!place) {
    logForecastStatus({ route: "/", slug: "seoul-default", forecast: defaultForecast, error: defaultForecastError });
  }

  return (
    <div className="shell">
      <SiteHeader overseasBanner={false} news />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(SITE_LD) }} />
      {/* 홈 기본 서울 예보가 누락·지연 폴백이면 엣지 캐시에 장기 보관하지 않는다 (edgePageCache.ts) */}
      {!place && !defaultForecast && <div hidden data-forecast-missing="" />}
      {!place && (defaultForecast?.stale || defaultForecast?.refreshing) && <div hidden data-forecast-stale="" />}
      <WeatherApp initialPlace={place} defaultForecast={defaultForecast} initialLeisure={one(sp.act)} initialFrom={one(sp.from)} initialTo={one(sp.to)} initialInterval={one(sp.int)} tabMode />
      <SiteFooter install={false} />
    </div>
  );
}
