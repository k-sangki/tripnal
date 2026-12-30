import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { MonthCards } from "@/components/CityClimate";
import { GolfMonths } from "@/components/golf/GolfMonths";
import { CampInfo } from "@/components/camp/CampInfo";
import { loadCampDetail, loadCampPlace } from "@/lib/campStore";
import { WeatherApp } from "@/components/WeatherApp";
import { localMonth } from "@/lib/climate";
import { golfRegionOf } from "@/lib/golf";
import { GOOGLE_ONLY_NOINDEX, googleGraduated, NOINDEX } from "@/lib/indexing";
import { buildGolfDetailReport, isEnhancedGolf, type NearbyForecastInput } from "@/lib/golfAnalysis";
import { golfMonths } from "@/lib/golfClimate";
import { golfIntroRows } from "@/lib/golfIntro";
import { GolfDetailAnalysis } from "@/components/GolfDetailAnalysis";
import { buildMountainDetailReport, isEnhancedMountain, type NearbyMountainForecastInput } from "@/lib/mountainAnalysis";
import { MountainDetailAnalysis } from "@/components/MountainDetailAnalysis";
import { AccuracySummaryCard } from "@/components/AccuracySummaryCard";
import { accuracyForPlace, loadAccuracyArchive } from "@/lib/weather/accuracy";
import { MOUNTAIN_GUIDE, MOUNTAIN_INTRO } from "@/data/mountain-intro";
import { PLACE_INTRO } from "@/data/place-intro";
import { mountainClimateLine } from "@/lib/mountainClimate";
import { mountainMonths } from "@/lib/mountainMonths";
import MountainGuideCard from "@/components/MountainGuideCard";

const kstMonth = () => new Date(Date.now() + 9 * 3600_000).getUTCMonth() + 1;
import { placeContextGuides } from "@/lib/internalLinks";
import { hasForeignPage } from "@/data/places-i18n";
import { languageAlternates } from "@/lib/i18n";
import { krNormals, krYears, monthCityFor } from "@/lib/korea-month";
import { getLeisure } from "@/lib/leisure";
import { getPlace, nearbyPlaces } from "@/lib/places";
import { placeAnswerLine, placeLiveDescription, placeSchemaType, placeSummaryRows, placeTitle, topic } from "@/lib/seo";
import { campHeadline, campReport, nightLabel, parseNight } from "@/lib/campNight";
import { hikeHeadline, hikeReport, parseHike } from "@/lib/hike";
import { headline, parseTee, roundReport, teeParam, teeShareTitle } from "@/lib/teeTime";
import { KST_OFFSET_MIN, kstDate, shortDate } from "@/lib/time";
import { verdictShareTitle } from "@/lib/verdict";
import { getForecast, logForecastStatus } from "@/lib/weather";
import type { Forecast } from "@/lib/weather/types";

/** 요청마다 그린다. 그린 페이지는 worker.ts가 엣지 캐시에 15분, 계산한 예보는 원자료 판이 바뀔 때까지 보관한다. */
export const dynamic = "force-dynamic";

/** 같은 요청의 generateMetadata와 본문이 예보를 두 번 계산하지 않도록 요청 단위로 묶는다 */
const loadPlaceForecast = cache(
  async (lat: number, lon: number, elevation: number | undefined, fresh: boolean): Promise<{ forecast: Forecast | null; error?: unknown }> => {
    try {
      return { forecast: await getForecast(lat, lon, elevation, undefined, undefined, { previousFirst: !fresh }) };
    } catch (error) {
      return { forecast: null, error };
    }
  },
);

/** 직접 고른 장소, 없으면 고캠핑 목록의 캠핑장(camp-{번호}) */
const findPlace = async (slug: string) => getPlace(slug) ?? (await loadCampPlace(slug));

/** 미리보기 이미지 주소. 공유 링크에 붙은 레저·기간을 그대로 넘긴다 */
function ogImage(slug: string, sp: Record<string, string | string[] | undefined>) {
  const q = new URLSearchParams({ slug });
  for (const k of ["act", "from", "to", "vd"]) {
    const v = sp[k];
    if (typeof v === "string") q.set(k, v);
  }
  return `/api/og?${q}`;
}

export async function generateMetadata({ params, searchParams }: PageProps<"/weather/[slug]">): Promise<Metadata> {
  const place = await findPlace((await params).slug);
  if (!place) return {};
  const title = placeTitle(place);
  // 본문과 같은 예보 (요청 단위 cache로 한 번만 계산)
  const sp = await searchParams;
  const { forecast } = await loadPlaceForecast(place.lat, place.lon, place.elevation, sp._w != null);
  const description = placeLiveDescription(place, forecast);
  const url = `/weather/${place.slug}`;
  // 티타임 링크(?tee=)는 미리보기에 티오프 시각과 그 시간 날씨를 넣는다. 검색용 제목·설명·canonical은 그대로
  const tee = place.leisure === "golf" && typeof sp.tee === "string" ? parseTee(sp.tee, kstDate()) : null;
  // 캠핑장 1박 링크(?night=)도 같다
  const night = place.leisure === "camping" && typeof sp.night === "string" ? parseNight(sp.night, kstDate()) : null;
  // 산행 링크(?hike=)도 같다
  const hike = place.leisure === "hiking" && typeof sp.hike === "string" ? parseHike(sp.hike, kstDate()) : null;
  const trip: Record<string, string> | null = tee ? { tee: teeParam(tee) } : night ? { night } : hike ? { hike } : null;
  const image = trip ? `/api/og?${new URLSearchParams({ slug: place.slug, ...trip })}` : ogImage(place.slug, sp);
  // 판정 카드에서 보낸 링크는 미리보기 제목을 "○○, 11/7(토) 가도 될까?"로
  const shareTitle = tee
    ? teeShareTitle(place.name, tee, shortDate(tee.date))
    : night
      ? `${place.name} ${nightLabel(night)} 날씨`
      : hike
        ? `${place.name} ${shortDate(hike)} 산행 날씨`
      : verdictShareTitle(place.name, getLeisure(typeof sp.act === "string" ? sp.act : place.leisure).label, typeof sp.vd === "string" ? sp.vd : undefined);
  const hikeDay = hike && forecast ? hikeReport(forecast.days, hike) : null;
  const tripLine = !forecast ? null : tee ? headline(roundReport(forecast.days, tee)) : night ? campHeadline(campReport(forecast.days, night, place.lat, place.lon)) : hikeDay ? hikeHeadline(hikeDay) : null;
  return {
    // 구글 결과 위에 사이트 이름(트립날씨)이 따로 나오니 뒤에 "| 트립날씨"를 붙이지 않는다
    title: { absolute: title },
    description,
    keywords: [
      `${place.name} 날씨`,
      `${place.name} 이번주 날씨`,
      `${place.name} 주말 날씨`,
      ...(place.leisure === "fishing" ? [`${place.name} 물때표`, `${place.name} 바다 날씨`] : []),
      ...(place.leisure === "golf" ? [`${place.name} 골프장 날씨`, `${place.name} 라운딩 날씨`, "골프장 날씨"] : []),
      `${place.name} ${getLeisure(place.leisure).label} 날씨`,
      ...(place.aliases ?? []).map((a) => `${a} 날씨`),
    ],
    // 영어·일본어판이 있는 장소는 서로 가리킨다 (hreflang)
    alternates: { canonical: url, ...(hasForeignPage(place.slug) ? { languages: languageAlternates(url) } : {}) },
    // 구글에는 개편(산행 길잡이 등)이 끝난 장소만 보여준다. 나머지는 구글에서만 noindex (src/lib/indexing.ts)
    // 고캠핑으로 더한 캠핑장 3,000곳은 모든 검색엔진에서 뺀다 (구글 회복 중 페이지 급증을 피함)
    ...(getPlace(place.slug) ? (googleGraduated(place.slug, place.leisure) ? {} : { robots: GOOGLE_ONLY_NOINDEX }) : { robots: NOINDEX }),
    openGraph: { siteName: "트립날씨", locale: "ko_KR", title: shareTitle ?? title, description: tripLine ?? description, url, images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function PlacePage({ params, searchParams }: PageProps<"/weather/[slug]">) {
  const place = await findPlace((await params).slug);
  if (!place) notFound();
  const camp = place.leisure === "camping" ? await loadCampDetail(place.slug) : null;

  // _w: 예보를 미리 채우는 작업(collector/prewarm.py)이 붙인다. 직전 예보로 때우지 않고 그 자리에서 새로 계산한다
  const { tee, night, hike, _w } = await searchParams;
  const { forecast, error: forecastError } = await loadPlaceForecast(place.lat, place.lon, place.elevation, _w != null);
  /** 이웃 장소까지 하나라도 직전 예보로 그렸으면 이 판은 엣지 캐시에 두지 않는다 */
  let refreshing = Boolean(forecast?.refreshing);
  logForecastStatus({ route: "/weather/[slug]", slug: place.slug, forecast, error: forecastError });

  const leisure = getLeisure(place.leisure);
  // 장소마다 다른 소개 (같은 틀 페이지로 보이지 않게)
  const mountain = MOUNTAIN_INTRO[place.slug];
  const intro = mountain ?? PLACE_INTRO[place.slug];
  const guide = MOUNTAIN_GUIDE[place.slug];
  const months = guide && place.elevation ? mountainMonths(place.slug, place.lat, place.lon, place.elevation) : null;
  // 같은 레저 중 가까운 곳 (같은 날 갈 만한 대안, 내부 링크)
  const related = nearbyPlaces(place, 8);
  const golf = place.leisure === "golf";
  // 월별 평년 날씨 페이지 (도시 자신, 또는 40km 안의 가까운 도시)
  const monthCity = monthCityFor(place);
  const monthCityName = monthCity ? (getPlace(monthCity.slug)?.name ?? monthCity.slug) : "";
  const monthYears = monthCity ? krYears(monthCity.slug) : null;
  const nowMonth = localMonth(KST_OFFSET_MIN);
  const golfRegion = golf ? golfRegionOf(place) : undefined;
  // 골프장 소개: 자료로 계산한 코스·날씨 특징 (src/lib/golfIntro.ts)
  const golfRows = golf ? golfIntroRows(place, kstDate()) : [];
  // 달마다 라운딩 날씨 (평년): 검색 많은 8곳 (src/lib/golfClimate.ts)
  const gMonths = golf ? golfMonths(place) : null;
  // 대표 골프장 4곳(P1 PR 4): 시간대별 라운드 기상 분석 + 인근 골프장 실제 예보 비교 (1.5초 상한, 실패 시 본문만 표시)
  let golfReport = null;
  if (golf && forecast && isEnhancedGolf(place.slug)) {
    const nearbyTargets = related.filter((r) => r.km <= 40).slice(0, 3);
    const nearbyFetched = await Promise.all(
      nearbyTargets.map(async ({ place: q, km }): Promise<NearbyForecastInput | null> => {
        const nbFc = await Promise.race([
          getForecast(q.lat, q.lon, q.elevation, undefined, undefined, { previousFirst: _w == null }).catch(() => null),
          new Promise<null>((r) => setTimeout(() => r(null), 1500)),
        ]);
        return nbFc ? { place: q, km, forecast: nbFc } : null;
      }),
    );
    refreshing ||= nearbyFetched.some((x) => x?.forecast.refreshing);
    golfReport = buildGolfDetailReport(
      place,
      forecast,
      nearbyFetched.filter((x): x is NearbyForecastInput => x != null),
    );
  }
  // 대표 산 3곳(P1 PR 5): 정상 기상·고도 보정·적설·결빙·인근 산 비교·공식 통제 경로 (1.5초 상한)
  let mountainReport = null;
  if (place.leisure === "hiking" && forecast && isEnhancedMountain(place.slug)) {
    const nearbyTargets = related.filter((r) => r.km <= 80).slice(0, 3);
    const nearbyFetched = await Promise.all(
      nearbyTargets.map(async ({ place: q, km }): Promise<NearbyMountainForecastInput | null> => {
        const nbFc = await Promise.race([
          getForecast(q.lat, q.lon, q.elevation, undefined, undefined, { previousFirst: _w == null }).catch(() => null),
          new Promise<null>((r) => setTimeout(() => r(null), 1500)),
        ]);
        return nbFc ? { place: q, km, forecast: nbFc } : null;
      }),
    );
    refreshing ||= nearbyFetched.some((x) => x?.forecast.refreshing);
    mountainReport = buildMountainDetailReport(
      place,
      forecast,
      nearbyFetched.filter((x): x is NearbyMountainForecastInput => x != null),
    );
  }
  // 실측 검증 정확도(verify/accuracy/latest.json): 충분한 표본이 있는 관측소만 표시 (임의 수치 생성 없음)
  const accuracyView =
    golfReport || mountainReport
      ? accuracyForPlace(await loadAccuracyArchive(), place.lat, place.lon, forecast?.elevation ?? place.elevation)
      : null;
  const crumbs = golf
    ? [
        { name: "전국 골프장 날씨", item: "https://tripnalc.com/golf" },
        ...(golfRegion ? [{ name: `${golfRegion.name} 골프장 날씨`, item: `https://tripnalc.com/golf/${golfRegion.slug}` }] : []),
      ]
    : [{ name: "장소별 날씨", item: "https://tripnalc.com/weather" }];
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": placeSchemaType(place),
        name: place.name,
        ...(intro ? { description: intro.intro } : {}),
        address: place.region,
        geo: { "@type": "GeoCoordinates", latitude: place.lat, longitude: place.lon, ...(place.elevation ? { elevation: place.elevation } : {}) },
      },
      {
        // 예보를 언제 새로 만들었는지 (AI 답변이 최신 자료인지 판단하는 데 쓴다)
        "@type": "WebPage",
        url: `https://tripnalc.com/weather/${place.slug}`,
        name: `${place.name} 날씨`,
        inLanguage: "ko",
        ...(forecast?.generatedAt ? { dateModified: forecast.generatedAt } : {}),
        isPartOf: { "@id": "https://tripnalc.com/#website" },
        publisher: { "@type": "Organization", "@id": "https://tripnalc.com/#organization", name: "트립날씨", url: "https://tripnalc.com/" },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "트립날씨", item: "https://tripnalc.com/" },
          ...crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 2, ...c })),
          { "@type": "ListItem", position: crumbs.length + 2, name: `${place.name} 날씨`, item: `https://tripnalc.com/weather/${place.slug}` },
        ],
      },
    ],
  };

  return (
    <div className="shell">
      <SiteHeader overseasBanner={false} tab={golf ? "golf" : place.leisure === "fishing" ? "tide" : place.leisure === "camping" || place.leisure === "hiking" ? place.leisure : undefined} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      {/* 예보를 못 그린 판이나 최근 정상 폴백 판은 정상 엣지 캐시에 넣지 않는다 (src/lib/edgePageCache.ts) */}
      {!forecast && <div hidden data-forecast-missing="" />}
      {(forecast?.stale || refreshing) && <div hidden data-forecast-stale="" />}
      <WeatherApp
        initialPlace={{ name: place.name, lat: place.lat, lon: place.lon, address: place.region, elevation: place.elevation, slug: place.slug }}
        initialForecast={forecast}
        initialLeisure={place.leisure}
        headingSuffix="16일 날씨"
        heroAddress={camp?.addr}
        answerLine={forecast ? placeAnswerLine(place, forecast) : null}
        initialTee={golf && typeof tee === "string" ? tee : null}
        initialNight={place.leisure === "camping" && typeof night === "string" ? night : null}
        initialHike={place.leisure === "hiking" && typeof hike === "string" ? hike : null}
      />

      {camp && !intro && <CampInfo name={place.name} detail={camp} intro />}

      {intro && (
        <section className="card seo-text" style={{ marginTop: 16 }}>
          <h2>
            {topic(place.name)} 어떤 {mountain ? "산" : "곳"}?
          </h2>
          <p>
            {place.name}({place.region}
            {place.elevation ? `, 해발 ${place.elevation.toLocaleString()}m` : ""}). {intro.intro}
          </p>
          {intro.sight && <p>{intro.sight}</p>}
          {intro.course && (
            <p>
              <b>대표 코스</b> · {intro.course}
            </p>
          )}
          {intro.weather && (
            <p>
              <b>이 산 날씨의 특징</b> · {intro.weather}
            </p>
          )}
          {mountain && mountainClimateLine(place.slug) && (
            <p>
              <b>정상 평년 날씨</b> · {mountainClimateLine(place.slug)}
              <small className="muted"> (NASA POWER 평년값을 해발 {place.elevation?.toLocaleString()}m로 보정)</small>
            </p>
          )}
          <p>
            <b>많이 찾는 때</b> · {intro.best}
          </p>
          {intro.caution && (
            <p>
              <b>주의할 점</b> · {intro.caution}
            </p>
          )}
        </section>
      )}

      {camp && intro && <CampInfo name={place.name} detail={camp} intro={false} />}

      {mountainReport && <MountainDetailAnalysis name={place.name} report={mountainReport} />}

      {guide && place.elevation && (
        <MountainGuideCard name={place.name} elevation={place.elevation} guide={guide} months={months} thisMonth={kstMonth()} />
      )}

      {golfRows.length > 0 && (
        <section className="card seo-text" style={{ marginTop: 16 }}>
          <h2>{place.name}, 어떤 골프장?</h2>
          {golfRows.map((r) => (
            <p key={r.label}>
              <span aria-hidden>{r.icon}</span> <b>{r.label}</b> · {r.text}
            </p>
          ))}
          <p className="sum-note">자료: OpenStreetMap 지도, Copernicus 지형 고도, NASA POWER 평년값으로 계산한 값이에요.</p>
        </section>
      )}

      {gMonths && <GolfMonths name={place.name} data={gMonths} thisMonth={kstMonth()} />}

      {golfReport && <GolfDetailAnalysis name={place.name} report={golfReport} />}
      {accuracyView && <AccuracySummaryCard view={accuracyView} />}

      <section className="card seo-text" style={{ marginTop: intro || golfRows.length ? 12 : 16 }}>
        <h2>
          {place.name} {leisure.label} 날씨 요약
        </h2>
        {forecast ? (
          <dl className="sum-rows">
            {placeSummaryRows(place, forecast).map((r) => (
              <div key={r.label}>
                <dt>
                  <span aria-hidden>{r.icon}</span> {r.label}
                </dt>
                <dd>{r.parts.map((x, i) => (typeof x === "string" ? x : <b key={i}>{x.b}</b>))}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p>예보를 불러오는 중입니다.</p>
        )}
        <p className="sum-note">
          {place.name}({place.region})의 날씨를 오늘부터 최대 16일까지 3시간 간격으로 보여드립니다. 기간을 직접 고르면 1박 2일, 2박 3일처럼 원하는
          날짜만 볼 수 있고, 캡처 버튼으로 이미지를 저장해 일행과 공유할 수 있습니다.
        </p>
        <p className="guide-link">
          📖{" "}
          {placeContextGuides(place).map((g, i) => (
            <span key={g.slug}>
              {i > 0 && " · "}
              <Link href={`/guide/${g.slug}`}>{g.h1} →</Link>
            </span>
          ))}
        </p>
      </section>

      {monthCity && (
        <section className="card" style={{ marginTop: 12 }}>
          <h2 className="card-title">📅 {monthCityName} 월별 날씨·옷차림</h2>
          <p className="muted" style={{ margin: "0 0 10px" }}>
            {monthCity.km > 0 ? `가까운 ${monthCityName}(${Math.round(monthCity.km)}km)의 ` : ""}기상청 평년값{monthYears ? `(${monthYears[0]}~${monthYears[1]})` : ""}
            이에요. 달을 누르면 그달 옷차림을 볼 수 있어요.
          </p>
          <MonthCards
            slug={monthCity.slug}
            normals={krNormals(monthCity.slug)!}
            good={[]}
            current={nowMonth}
            hrefBase={`/weather/${monthCity.slug}`}
          />
        </section>
      )}

      {related.length > 0 && (
        <section className="card" style={{ marginTop: 12 }}>
          <h2 className="card-title">{place.name} 근처 {leisure.label} 날씨</h2>
          <nav className="place-links">
            {related.map(({ place: p, km }) => (
              <Link key={p.slug} href={`/weather/${p.slug}`}>
                {p.name} 날씨 · {Math.round(km)}km
              </Link>
            ))}
            {golf && (
              <>
                {golfRegion && <Link href={`/golf/${golfRegion.slug}`}>{golfRegion.name} 골프장 날씨 전체</Link>}
                <Link href="/golf">전국 골프장 날씨</Link>
              </>
            )}
            {place.leisure === "hiking" && <Link href="/weather">전국 등산·장소별 날씨</Link>}
            {place.leisure === "fishing" && <Link href="/tide">전국 물때표·바다날씨</Link>}
          </nav>
        </section>
      )}
      <SiteFooter langPath={hasForeignPage(place.slug) ? `/weather/${place.slug}` : undefined} install={false} />
    </div>
  );
}
