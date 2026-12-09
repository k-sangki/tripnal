/**
 * RSS 피드 내용 (/rss.xml). 네이버 서치어드바이저에 제출해 새 글·개편한 페이지를 빨리 수집하게 한다 (2026-12-09).
 * 사람이 직접 쓴 것만 넣는다: 가이드 글(/guide/{slug})과 개편을 마친 장소(산행 길잡이 등, googleGraduated).
 * 날짜는 사이트맵 lastmod와 같은 기준(그 페이지만의 글·자료가 바뀐 커밋 날짜, src/data/lastmod.json)을 쓴다.
 * 사람에게 보이는 페이지가 아니라 사이트맵에는 넣지 않는다.
 */
import { GUIDES } from "@/data/guides";
import LASTMOD from "@/data/lastmod.json";
import { MOUNTAIN_GUIDE } from "@/data/mountain-intro";
import { getPlace } from "@/lib/places";
import { placeDescription, placeTitle } from "@/lib/seo";

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://tripnalc.com";
const lastmod: Record<string, string> = LASTMOD;

export interface FeedItem {
  title: string;
  link: string;
  description: string;
  date: Date;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** 가이드 글 + 개편을 마친 장소, 최근 바뀐 순 */
export function feedItems(): FeedItem[] {
  const items: FeedItem[] = [];
  for (const g of GUIDES) {
    const path = `/guide/${g.slug}`;
    items.push({ title: g.title, link: `${BASE}${path}`, description: g.description, date: new Date(lastmod[path] ?? `${g.date}T09:00:00+09:00`) });
  }
  for (const slug of Object.keys(MOUNTAIN_GUIDE)) {
    const p = getPlace(slug);
    const path = `/weather/${slug}`;
    if (!p || !lastmod[path]) continue;
    items.push({ title: placeTitle(p), link: `${BASE}${path}`, description: placeDescription(p), date: new Date(lastmod[path]) });
  }
  return items.filter((i) => !Number.isNaN(i.date.getTime())).sort((a, b) => b.date.getTime() - a.date.getTime());
}

export function renderFeed(items: FeedItem[]): string {
  const latest = items[0]?.date ?? new Date(0);
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">`,
    `<channel>`,
    `<title>트립날씨 · 날씨 가이드와 새로 고친 페이지</title>`,
    `<link>${BASE}/</link>`,
    `<description>캠핑·등산·낚시·골프·여행 날씨 가이드와 산행 길잡이를 새로 쓰거나 고친 순서대로 알려 드려요.</description>`,
    `<language>ko</language>`,
    `<lastBuildDate>${latest.toUTCString()}</lastBuildDate>`,
    `<atom:link href="${BASE}/rss.xml" rel="self" type="application/rss+xml"/>`,
    ...items.map((i) =>
      [
        `<item>`,
        `<title>${esc(i.title)}</title>`,
        `<link>${esc(i.link)}</link>`,
        `<guid isPermaLink="true">${esc(i.link)}</guid>`,
        `<description>${esc(i.description)}</description>`,
        `<pubDate>${i.date.toUTCString()}</pubDate>`,
        `</item>`,
      ].join(""),
    ),
    `</channel>`,
    `</rss>`,
    "",
  ].join("\n");
}
