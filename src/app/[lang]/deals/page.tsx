import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ForeignFooter, ForeignHeader } from "@/components/ForeignHeader";
import { DealsList } from "@/components/DealsList";
import { SITE_NAME, localePath } from "@/lib/i18n";
import { INDEX, NOINDEX, foreignPageIndexed } from "@/lib/indexing";
import { DEALS, type DealLocale } from "@/data/korea-deals";

/** 날짜(곧 시작·진행 중·종료)를 요청 때 계산 */
export const dynamic = "force-dynamic";

const DOC: Record<DealLocale, { title: string; description: string; h1: string; lead: string }> = {
  ja: {
    title: "韓国旅行のお得情報｜外国人向け割引・パス・セールまとめ",
    description: "コリアグランドセール、気候同行カード短期券、K-Tour Passなど、外国人旅行者が使える韓国の割引を公式発表で確認してまとめました。期間・対象・注意点つき。",
    h1: "韓国旅行のお得情報",
    lead: "韓国政府・観光公社・自治体が外国人旅行者向けに出している割引を、公式発表で確認してまとめています。内容は変わることがあるので、使う前に公式ページ・出典もご確認ください。",
  },
  zh: {
    title: "韓國旅遊優惠情報｜外國旅客折扣・交通卡・購物節整理",
    description: "韓國購物觀光節、氣候同行卡短期券、K-Tour Pass等外國旅客可用的韓國優惠，依官方公告整理，附期間、對象與注意事項。",
    h1: "韓國旅遊優惠情報",
    lead: "整理韓國政府、觀光公社與地方政府為外國旅客推出的優惠，內容皆以官方公告確認。優惠可能變動，使用前請再確認官方活動頁與資料來源。",
  },
  en: {
    title: "Korea Travel Deals for Foreign Visitors | Discounts, Passes & Free Events",
    description: "Korea Grand Sale, the Climate Card short-term pass, K-Tour Pass, free festivals and more — discounts foreign travelers can use in Korea, checked against official announcements, with dates and tips.",
    h1: "Korea travel deals",
    lead: "Discounts and free events for foreign travelers from Korea's government, tourism organization and cities, each checked against the official announcement. Details can change, so check the official page and source before you go.",
  },
};

const isDealLocale = (s: string): s is DealLocale => s === "ja" || s === "zh" || s === "en";

/**
 * 공유 미리보기 그림: ?d={혜택 id}면 그 혜택 제목·도시 예보 카드, 아니면 서울 카드.
 * X·Threads 글 링크(/ja/deals?d=…#…)가 그림 카드로 펼쳐지게.
 */
export async function generateMetadata({ params, searchParams }: PageProps<"/[lang]/deals">): Promise<Metadata> {
  const { lang } = await params;
  if (!isDealLocale(lang)) return {};
  const d = DOC[lang];
  const q = (await searchParams).d;
  const deal = DEALS.find((x) => x.id === q && x.text[lang]);
  const title = deal ? `${deal.text[lang]!.title}${lang === "en" ? " | " : "｜"}${d.h1}` : d.title;
  const description = deal ? deal.text[lang]!.save : d.description;
  const image = `/og?slug=${deal?.weather ?? "seoul"}&lang=${lang}${deal ? `&deal=${deal.id}` : ""}`;
  return {
    title: { absolute: d.title },
    description: d.description,
    alternates: { canonical: localePath(lang, "/deals") },
    // 외국어 레이아웃은 noindex지만 혜택 모음은 직접 쓴 글이라 색인한다 (src/lib/indexing.ts INDEXED_FOREIGN_PAGES)
    robots: foreignPageIndexed(lang, "/deals") ? INDEX : NOINDEX,
    openGraph: { siteName: SITE_NAME[lang], title, description, url: localePath(lang, "/deals"), images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function Deals({ params }: PageProps<"/[lang]/deals">) {
  const { lang } = await params;
  if (!isDealLocale(lang)) notFound();
  const d = DOC[lang];
  return (
    <div className="shell deals-shell">
      <ForeignHeader locale={lang} path="/deals" koPath="/" />
      <section className="deals-head">
        <h1>{d.h1}</h1>
        <p>{d.lead}</p>
      </section>
      <DealsList locale={lang} />
      <ForeignFooter locale={lang} />
    </div>
  );
}
