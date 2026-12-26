import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { HikeCompare } from "@/components/hiking/HikeCompare";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { MAX_HIKE_COMPARE, mountainName, parseHike } from "@/lib/hike";
import { NOINDEX } from "@/lib/indexing";
import { getPlace, PLACES, type Place } from "@/lib/places";
import { kstDate, shortDate } from "@/lib/time";

/** 날짜와 산이 주소로 정해진다: /hiking/compare?d=YYYY-MM-DD&c=slug,slug,slug */
export const dynamic = "force-dynamic";

type Query = Record<string, string | string[] | undefined>;

function parse(sp: Query): { date: string; mountains: Place[] } | null {
  const one = (k: string) => (typeof sp[k] === "string" ? sp[k] : null);
  const date = parseHike(one("d"), kstDate());
  const mountains = [...new Set((one("c") ?? "").split(","))]
    .flatMap((s) => getPlace(s) ?? [])
    .filter((p) => p.leisure === "hiking")
    .slice(0, MAX_HIKE_COMPARE);
  return date && mountains.length ? { date, mountains } : null;
}

export async function generateMetadata({ searchParams }: PageProps<"/hiking/compare">): Promise<Metadata> {
  const q = parse(await searchParams);
  const title = q ? `${q.mountains.map((m) => mountainName(m.name)[0]).join("·")} ${shortDate(q.date)} 산 날씨 비교` : "산 날씨 비교";
  const description = "같은 날의 정상 체감온도와 돌풍, 눈, 하산 시각을 산끼리 나란히 놓고 견줘 보세요.";
  return {
    title,
    description,
    // 날짜·산 조합마다 주소가 달라 검색에서는 뺀다
    robots: NOINDEX,
    alternates: { canonical: "/hiking/compare" },
    openGraph: { siteName: "트립날씨", locale: "ko_KR", title, description },
  };
}

export default async function HikeComparePage({ searchParams }: PageProps<"/hiking/compare">) {
  const q = parse(await searchParams);
  if (!q) redirect("/hiking");
  return (
    <div className="shell">
      <SiteHeader overseasBanner={false} tab="hiking" />
      <HikeCompare
        serverToday={kstDate()}
        date={q.date}
        mountains={q.mountains.map(({ slug, name, lat, lon, elevation }) => ({ slug, name, lat, lon, elevation }))}
        all={PLACES.filter((p) => p.leisure === "hiking").map(({ slug, name, region, aliases }) => ({ slug, name, country: region, aliases }))}
      />
      <SiteFooter />
    </div>
  );
}
