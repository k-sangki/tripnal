import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ForeignFooter, ForeignHeader } from "@/components/ForeignHeader";
import { PLACE_TEXT } from "@/data/places-i18n";
import { OG_LOCALE, SITE_NAME, isForeignLocale, languageAlternates, localePath, type ForeignLocale } from "@/lib/i18n";
import { monthName } from "@/lib/korea-month";
import { getPlace } from "@/lib/places";
import { foreignLeisure } from "@/lib/seo-foreign";
import { withFlags } from "@/components/Flag";
import { WeatherApp } from "@/components/WeatherApp";
import { NewsTicker } from "@/components/NewsTicker";

const HOME: Record<ForeignLocale, { title: string; description: string; h1: string; lead: string[]; months: string; groups: Record<string, string> }> = {
  en: {
    title: "TripNalc Weather - Korea Travel Weather & What to Wear, Monthly, 3-Hourly up to 16 Days",
    description:
      "Planning a trip to Korea? Weather and what to wear, monthly climate, and 3-hourly forecasts up to 16 days in Korea time for Seoul, Busan, Jeju, mountains and ski resorts.",
    h1: "Korea weather for your trip",
    lead: [
      "Hour-by-hour forecasts for the places travelers actually go in South Korea, in Korea time (KST, UTC+9), up to 16 days ahead.",
      "Each forecast is the middle value of three global models (ECMWF, GFS and ICON), so one bad model run doesn't ruin your plans.",
    ],
    months: "Korea weather by month",
    groups: { city: "Cities", travel: "Beaches & sights", hiking: "Mountains", ski: "Ski resorts" },
  },
  ja: {
    title: "トリップ天気 Tripnalc - 韓国旅行の天気・服装、月別、3時間ごと最大16日",
    description:
      "韓国旅行の前にチェック。ソウル・釜山・済州・慶州、山やスキー場の天気と服装、月別の気温、3時間ごと最大16日の予報を韓国時間で。雨・風・体感温度をひと目で。",
    h1: "韓国旅行の天気",
    lead: [
      "韓国で旅行者がよく訪れる場所の天気を、韓国時間（日本と時差なし）で最大2週間先まで3時間ごとにお届けします。",
      "予報は世界の3つのモデル（ECMWF・GFS・ICON）の中間値なので、1つのモデルが外れても予定が狂いにくくなっています。",
    ],
    months: "月別 韓国の気温と服装",
    groups: { city: "都市", travel: "ビーチ・観光地", hiking: "山", ski: "スキー場" },
  },
  zh: {
    title: "旅遊天氣 TripNalc - 韓國旅遊天氣・穿搭、每月氣候、每3小時最長16天",
    description:
      "去韓國玩之前先看！首爾、釜山、濟州島、慶州、登山與滑雪場的天氣與穿搭、每月氣候，以及每3小時、最長16天預報（韓國時間）。下雨、風和體感溫度一目了然。",
    h1: "韓國旅遊天氣",
    lead: [
      "旅客常去的韓國景點天氣，以韓國時間（比台灣快1小時）顯示，最長可看16天、每3小時一格。",
      "預報取全球三個模式（ECMWF、GFS、ICON）的中間值，就算其中一個失準，行程也不容易被打亂。",
    ],
    months: "韓國各月份氣溫與穿搭",
    groups: { city: "城市", travel: "海灘・景點", hiking: "登山", ski: "滑雪場" },
  },
};

/** 도시는 따로 묶는다 (나머지 여행지는 해변·명소) */
const CITIES = new Set(["seoul", "busan", "jeju", "incheon", "gyeongju", "gangneung", "sokcho", "jeonju", "daegu", "yeosu", "chuncheon", "suncheon", "tongyeong"]);

export async function generateMetadata({ params }: PageProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isForeignLocale(lang)) return {};
  const h = HOME[lang];
  return {
    title: { absolute: h.title },
    description: h.description,
    alternates: { canonical: localePath(lang, "/"), languages: languageAlternates("/") },
    openGraph: { siteName: SITE_NAME[lang], locale: OG_LOCALE[lang], title: h.title, description: h.description, url: localePath(lang, "/") },
  };
}

export default async function ForeignHome({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isForeignLocale(lang)) notFound();
  const h = HOME[lang];
  const groups: Record<string, { slug: string; name: string; region: string }[]> = { city: [], travel: [], hiking: [], ski: [] };
  for (const [slug, t] of Object.entries(PLACE_TEXT)) {
    const p = getPlace(slug);
    if (!p) continue;
    const g = CITIES.has(slug) ? "city" : foreignLeisure(p);
    groups[g].push({ slug, name: t[lang].name, region: t[lang].region });
  }
  const nonEmptyGroups = Object.entries(groups).filter(([, list]) => list.length > 0);

  return (
    <div className="shell">
      <ForeignHeader locale={lang} path="/" />
      {/* 한국어 메인처럼 검색·지도·기간·예보표 (SK 2026-12-06). 장소는 마지막 장소 → 현재 위치 → 서울 */}
      <NewsTicker locale={lang} />
      <WeatherApp initialPlace={null} initialLeisure="travel" koreaTrip />
      <section className="card seo-text" style={{ marginTop: 16 }}>
        <h2 style={{ fontSize: 20, margin: "0 0 8px" }}>{h.h1}</h2>
        {h.lead.map((x) => (
          <p key={x}>{withFlags(x)}</p>
        ))}
      </section>
      <section id="months" className="card" style={{ marginTop: 12, scrollMarginTop: 124 }}>
        <h2 className="card-title">{h.months}</h2>
        <nav className="place-links">
          {Array.from({ length: 12 }, (_, i) => (
            <Link key={i} href={localePath(lang, `/korea/${i + 1}`)}>
              {monthName(i + 1, lang)}
            </Link>
          ))}
        </nav>
      </section>
      {nonEmptyGroups.map(([g, list], idx) => (
        <section
          key={g}
          id={idx === 0 ? "places" : undefined}
          className="card"
          style={{ marginTop: 12, scrollMarginTop: idx === 0 ? 124 : undefined }}
        >
          <h2 className="card-title">{h.groups[g]}</h2>
          <nav className="place-links">
            {list.map((p) => (
              <Link key={p.slug} href={localePath(lang, `/weather/${p.slug}`)} title={p.region}>
                {p.name}
              </Link>
            ))}
          </nav>
        </section>
      ))}
      <ForeignFooter locale={lang} />
    </div>
  );
}
