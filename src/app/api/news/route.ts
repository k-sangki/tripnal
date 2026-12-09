import { fetchStatus } from "@/lib/warnings";
import { buildNews, fetchLatestInfo, NEWS_LINKS, type NewsItem } from "@/lib/weatherNews";
import { lastError, translateNews, type NewsLang } from "@/lib/newsTranslate";

/** 메인 "날씨 속보" 띠. 모든 방문자가 같은 내용이라 Worker 메모리에 10분 둔다 */
let memo: { at: number; items: Promise<NewsItem[]> } | null = null;

async function load(key: string) {
  const [status, info] = await Promise.all([fetchStatus(key).catch(() => null), fetchLatestInfo(key).catch(() => null)]);
  if (!status && !info) throw new Error("속보 자료 없음");
  return buildNews(status, info);
}

const LANGS = ["en", "ja", "zh"] as const;

/** ?lang=en|ja|zh 이면 AI 번역판 (번역 실패면 빈 목록 → 띠 숨김) */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("lang");
  const lang = (LANGS as readonly string[]).includes(q ?? "") ? (q as NewsLang) : null;
  const key = process.env.DATA_GO_KR_KEY;
  if (!key) return Response.json({ items: [] });
  try {
    if (!memo || Date.now() - memo.at > 10 * 60e3) {
      memo = { at: Date.now(), items: load(key) };
      memo.items.catch(() => (memo = null));
    }
    const ko = await memo.items;
    const items = lang ? ((await translateNews(ko, lang)) ?? []) : ko;
    if (lang && new URL(request.url).searchParams.get("debug") === "1") return Response.json({ items, error: lastError });
    return Response.json({ items }, { headers: { "Cache-Control": `public, max-age=${lang && !items.length ? 60 : 300}` } });
  } catch (e) {
    console.error(e);
    if (lang) return Response.json({ items: [] });
    return Response.json({ items: [{ icon: "📡", text: "기상청 특보·기상정보 보러 가기", href: NEWS_LINKS.warning }] });
  }
}
