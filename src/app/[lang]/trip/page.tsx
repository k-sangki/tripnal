import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ForeignFooter, ForeignHeader } from "@/components/ForeignHeader";
import { TripActions, TripDealList, TripSend } from "@/components/koreatrip/TripParts";
import { KT } from "@/components/koreatrip/text";
import { isSnow } from "@/lib/hubRank";
import { SITE_NAME, isForeignLocale, localePath } from "@/lib/i18n";
import { NOINDEX } from "@/lib/indexing";
import { cityName, forecastEnd, koreaTripQuery, lengthLabel, md, nightsOf, parseKoreaTrip, rangeLabel, routeLabel, tripEnd, tripPlan, weeksLabel } from "@/lib/koreaTrip";
import { tripDeals, tripPack, tripWeatherData } from "@/lib/koreaTripServer";
import { addDays, diffDays, kstDate, shortDate } from "@/lib/time";
import { tripSky } from "@/lib/trip";

/** 내 한국 여행 (?from=2027-01-09&stay=seoul-2,busan-1). 사람마다 다른 화면이라 모든 검색엔진에서 뺀다 */
export const dynamic = "force-dynamic";

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export async function generateMetadata({ params, searchParams }: PageProps<"/[lang]/trip">): Promise<Metadata> {
  const { lang } = await params;
  if (!isForeignLocale(lang)) return {};
  const sp = await searchParams;
  const trip = parseKoreaTrip(one(sp.from), one(sp.stay), kstDate());
  const name = `${KT[lang].name} | ${SITE_NAME[lang]}`;
  const title = trip ? `${routeLabel(trip, lang)} ${rangeLabel(trip.from, tripEnd(trip), lang)}` : name;
  return {
    title: { absolute: name },
    robots: NOINDEX,
    alternates: { canonical: localePath(lang, "/trip") },
    openGraph: { siteName: SITE_NAME[lang], title, url: localePath(lang, "/trip"), images: [`/og?slug=${trip?.stays[0].city ?? "seoul"}&lang=${lang}`] },
  };
}

export default async function KoreaTripPage({ params, searchParams }: PageProps<"/[lang]/trip">) {
  const { lang: l } = await params;
  if (!isForeignLocale(l)) notFound();
  const sp = await searchParams;
  const today = kstDate();
  const t = KT[l];
  const trip = parseKoreaTrip(one(sp.from), one(sp.stay), today);
  const query = trip ? koreaTripQuery(trip) : "";
  const frame = (body: React.ReactNode) => (
    <div className="shell">
      <ForeignHeader locale={l} path={`/trip${query}`} koPath="/" />
      <div className="kt-page">{body}</div>
      <ForeignFooter locale={l} />
    </div>
  );
  if (!trip) {
    return frame(
      <section className="rd-hero">
        <h1>✈️ {t.name}</h1>
        <div style={{ height: 14 }} />
        <TripActions trip={null} today={today} locale={l} />
      </section>,
    );
  }

  const end = tripEnd(trip);
  const w = await tripWeatherData(trip, today);
  const deals = tripDeals(trip, l, today);
  const pack = tripPack(trip, w, l);
  const left = diffDays(today, trip.from);
  const far = tripPlan(trip).filter((p) => p.date >= today && p.date > forecastEnd(today));
  const range = rangeLabel(trip.from, end, l);
  const length = lengthLabel(nightsOf(trip.stays), l);
  const span = (a: string, b: string) => `${md(a, l)}${l === "en" ? " – " : "〜"}${md(b, l)}`;

  return frame(
    <>
      <section className="rd-hero" key={query}>
        <p className="rd-top">
          <span>✈️ {t.name}</span>
          <span>{left >= 0 ? t.left(left) : t.now}</span>
        </p>
        <h1>{routeLabel(trip, l)}</h1>
        <p className="kt-when">
          {range}
          {l === "en" ? ", " : "・"}
          {length}
        </p>
        <TripActions trip={trip} today={today} locale={l} />
      </section>

      {(w.days.length > 0 || w.failed) && (
        <section className="card">
          <h2 className="card-title">
            {t.daily}
            {l === "en" && " (°C)"}
          </h2>
          {w.days.length > 0 && (
            <table className="kt-wx">
              <tbody>
                {w.days.map((d) => (
                  <tr key={d.date}>
                    <td className="d">{shortDate(d.date, l)}</td>
                    <td className="c">{cityName(d.city, l)}</td>
                    <td className="i">{tripSky(d)}</td>
                    <td className="h">{d.tMax == null ? "–" : `${Math.round(d.tMax)}°`}</td>
                    <td className="l">{d.tMin == null ? "–" : `${Math.round(d.tMin)}°`}</td>
                    <td className="p">{d.prob == null ? "–" : `${isSnow(d) ? t.snow : t.rain} ${Math.round(d.prob)}%`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {w.failed && (
            <p className="kt-src" data-forecast-missing="">
              {t.failed} <a href={`${localePath(l, "/trip")}${query}`}>{t.reload}</a>
            </p>
          )}
        </section>
      )}

      {far.length > 0 && (
        <section className="card">
          <h2 className="card-title">
            {t.usual}
            {l === "en" ? `, ${weeksLabel(far[0].date, end, l)} (°C)` : `（${weeksLabel(far[0].date, end, l)}）`}
          </h2>
          <table className="kt-wx">
            <tbody>
              {w.usual.map((u) => (
                <tr key={u.city}>
                  <td className="d">{cityName(u.city, l)}</td>
                  <td className="h">
                    <small>{t.high}</small> {u.hi}°
                  </td>
                  <td className="l">
                    <small>{t.low}</small> {u.lo}°
                  </td>
                  <td className="p">
                    {t.rainDays} {u.rainPct}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="kt-src">
            {t.src}
            {l === "en" ? "; " : "・"}
            {t.opens(md(addDays(far[0].date, diffDays(forecastEnd(today), today)), l))}
          </p>
        </section>
      )}

      {deals.cities.map((c) => c.deals.length > 0 && <TripDealList key={`${query}${c.city}`} title={`${cityName(c.city, l)} ${span(c.from, c.to)}`} deals={c.deals} locale={l} />)}
      {deals.all.length > 0 && <TripDealList key={`${query}all`} title={t.nationwide} deals={deals.all} locale={l} />}

      {pack.length > 0 && (
        <section className="card">
          <h2 className="card-title">{t.pack}</h2>
          <ul className="kt-pack">
            {pack.map((p) => (
              <li key={p.text}>
                <span aria-hidden>{p.icon}</span> {p.text}
              </li>
            ))}
          </ul>
        </section>
      )}

      <TripSend path={localePath(l, "/trip") + query} text={`${t.name}: ${routeLabel(trip, l)} ${range}`} locale={l} />
    </>,
  );
}
