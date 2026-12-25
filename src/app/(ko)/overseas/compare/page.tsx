import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CompareView, type CompareCity } from "@/components/overseas/CompareView";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { getNormals } from "@/lib/climate";
import { flightHours, hoursText } from "@/lib/countryInfo";
import { NOINDEX } from "@/lib/indexing";
import { DESTINATIONS, destinationOffset, getDestination, type Destination } from "@/lib/overseas";
import { KST_OFFSET_MIN, kstDate, kstNoon } from "@/lib/time";
import { MAX_COMPARE, parseTrip, tripLabel, tripNormal, type TripDates } from "@/lib/trip";
import { sunTimes } from "@/lib/weather/aggregate";

/** 날짜와 여행지가 주소로 정해진다: /overseas/compare?from=&to=&c=slug,slug,slug */
export const dynamic = "force-dynamic";

type Query = Record<string, string | string[] | undefined>;

function parse(sp: Query): { trip: TripDates; cities: Destination[] } | null {
  const one = (k: string) => (typeof sp[k] === "string" ? sp[k] : null);
  const trip = parseTrip(one("from"), one("to"), kstDate());
  const cities = [...new Set((one("c") ?? "").split(","))].flatMap((s) => getDestination(s) ?? []).slice(0, MAX_COMPARE);
  return trip && cities.length ? { trip, cities } : null;
}

export async function generateMetadata({ searchParams }: PageProps<"/overseas/compare">): Promise<Metadata> {
  const q = parse(await searchParams);
  const title = q ? `${q.cities.map((c) => c.name).join("·")} ${tripLabel(q.trip)} 날씨 비교` : "해외 여행지 날씨 비교";
  const description = "같은 날짜의 여행지 날씨를 나란히 놓고 비 오는 날과 기온을 견줘 보세요.";
  return {
    title,
    description,
    // 날짜·여행지 조합마다 주소가 달라 검색에서는 뺀다
    robots: NOINDEX,
    alternates: { canonical: "/overseas/compare" },
    openGraph: { siteName: "트립날씨", locale: "ko_KR", title, description },
  };
}

function toCity(d: Destination, trip: TripDates): CompareCity | null {
  const normals = getNormals(d.slug);
  if (!normals) return null;
  const offset = destinationOffset(d, kstNoon(trip.from));
  const diff = (offset - KST_OFFSET_MIN) / 60;
  return {
    slug: d.slug,
    name: d.name,
    country: d.country,
    normal: tripNormal(
      normals.map((m) => [m.hi, m.lo, m.rainDays]),
      trip,
    ),
    sunset: sunTimes(trip.from, d.lat, d.lon, offset).sunset,
    flight: hoursText(flightHours(d)),
    timeDiff: diff ? `${diff > 0 ? "+" : "-"}${hoursText(Math.abs(diff))}` : "없음",
  };
}

export default async function ComparePage({ searchParams }: PageProps<"/overseas/compare">) {
  const q = parse(await searchParams);
  if (!q) redirect("/overseas");
  return (
    <div className="shell">
      <SiteHeader overseasBanner={false} />
      <CompareView
        serverToday={kstDate()}
        trip={q.trip}
        cities={q.cities.flatMap((d) => toCity(d, q.trip) ?? [])}
        all={DESTINATIONS.map(({ slug, name, en, country, aliases }) => ({ slug, name, en, country, aliases }))}
      />
      <SiteFooter />
    </div>
  );
}
