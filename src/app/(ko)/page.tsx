import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { WeatherApp, type AppPlace } from "@/components/WeatherApp";
import { languageAlternates } from "@/lib/i18n";
import Link from "next/link";
import { HOME_TITLE } from "@/lib/brand";
import { getLeisure } from "@/lib/leisure";
import { getPlace } from "@/lib/places";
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

/** 홈 아래 많이 찾는 장소 바로가기 */
const POPULAR: [string, string[]][] = [
  ["캠핑 날씨", ["jarasum-autocamp", "deogyudae-camp", "hantangang-camp", "nanji-camping", "hongcheongang-camp", "hagampo-camp"]],
  ["등산 날씨", ["seoraksan-daecheongbong", "jirisan-cheonwangbong", "hallasan", "bukhansan-baegundae", "gayasan", "songnisan"]],
  ["바다 물때표·낚시 날씨", ["taean", "anheung-port", "boryeong", "yeongheungdo", "jumunjin-port", "tongyeong"]],
  ["해수욕장·여행 날씨", ["jeju", "hamdeok-beach", "haeundae-beach", "gangneung", "gyeongju", "kkotji-beach"]],
  ["도시 이번주 날씨", ["seoul", "busan", "incheon", "daegu", "daejeon", "gwangju"]],
  ["자전거·스키장 날씨", ["bike-ipobo", "bike-ihwaryeong", "bike-nakdong-estuary", "yongpyong", "high1", "vivaldi-park"]],
];

/**
 * 바로가기 묶음 아래 한 줄 설명과 대표 페이지 링크 (2026-12-09 SK: 색인된 홈에서 개편 끝난 표본으로 본문 링크).
 * 화면 글 속 일반 <a href>라 구글봇이 서버 HTML에서 바로 따라간다.
 */
const POPULAR_NOTE: Record<string, React.ReactNode> = {
  "등산 날씨": (
    <>
      겨울 산은 산 아래보다 정상 날씨를 먼저 보세요. 코스 고르기, 달마다 정상 기온·일출 시각, 아이젠이 필요한 달은{" "}
      <Link href="/weather/odaesan-birobong">오대산 비로봉 산행 길잡이와 정상 날씨</Link>처럼 산 페이지마다 정리해 두었어요.
    </>
  ),
  "바다 물때표·낚시 날씨": (
    <>
      겨울 바다낚시는 물때보다 바람 방향이 먼저예요. 북서풍 부는 날 포인트 고르기와 너울·방파제 결빙은{" "}
      <Link href="/guide/winter-fishing">겨울 바다낚시 날씨 보는 법</Link>에서 확인하세요.
    </>
  ),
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
    const description = `놀러 갈 땐, 트립날씨. 이번 주말(${w.range}) 날씨 1등은 ${w.best}! 여행지 날씨·옷차림, 월별 날씨, 3시간 간격 최대 16일 예보까지.`;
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
        getForecast(SEOUL.lat, SEOUL.lon).catch((e) => {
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
      {!place && defaultForecast?.stale && <div hidden data-forecast-stale="" />}
      <WeatherApp initialPlace={place} defaultForecast={defaultForecast} initialLeisure={one(sp.act)} initialFrom={one(sp.from)} initialTo={one(sp.to)} initialInterval={one(sp.int)} />
      <section className="card seo-text" style={{ marginTop: 16 }}>
        <h2>놀러 갈 땐, 트립날씨: 캠핑날씨·여행날씨·이번주 날씨를 16일까지</h2>
        <p>
          트립날씨(tripnalc)는 캠핑, 등산, 낚시, 자전거, 여행처럼 밖에서 노는 날을 위한 날씨입니다. 이번주 날씨와 주말 날씨는 물론 16일 뒤까지 3시간 간격으로
          기온·비·바람·돌풍을 보여 주고, 바다는 물때표(만조·간조)와 파고, 산은 정상 고도로 보정한 기온을 함께 보여 줍니다.
        </p>
        {POPULAR.map(([title, slugs]) => (
          <div key={title}>
            <h3 className="card-title">{title}</h3>
            <nav className="place-links">
              {slugs.map((slug) => {
                const p = getPlace(slug);
                return p ? (
                  <Link key={slug} href={`/weather/${slug}`}>
                    {p.name} 날씨
                  </Link>
                ) : null;
              })}
            </nav>
            {POPULAR_NOTE[title] && <p className="seo-note">{POPULAR_NOTE[title]}</p>}
          </div>
        ))}
        <h3 className="card-title">예보 읽는 법</h3>
        <p className="seo-note">
          트립날씨는 세 나라 예보 모델의 중간값을 보여 줘요. 같은 날 같은 곳인데 앱마다 비 소식이 다른 까닭과 어느 예보를 믿을지는{" "}
          <Link href="/guide/forecast-models">날씨 앱마다 예보가 다른 이유</Link>에 정리했어요.
        </p>
        <p>
          <Link href="/weather">장소별 날씨 전체 보기</Link>
        </p>
      </section>
      <SiteFooter install={false} />
    </div>
  );
}
