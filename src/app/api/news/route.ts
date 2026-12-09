import { fetchStatus } from "@/lib/warnings";
import { buildNews, fetchLatestInfo, NEWS_LINKS, type NewsItem } from "@/lib/weatherNews";

/** 메인 "날씨 속보" 띠. 모든 방문자가 같은 내용이라 Worker 메모리에 10분 둔다 */
let memo: { at: number; items: Promise<NewsItem[]> } | null = null;

async function load(key: string) {
  const [status, info] = await Promise.all([fetchStatus(key).catch(() => null), fetchLatestInfo(key).catch(() => null)]);
  if (!status && !info) throw new Error("속보 자료 없음");
  return buildNews(status, info);
}

export async function GET() {
  const key = process.env.DATA_GO_KR_KEY;
  if (!key) return Response.json({ items: [] });
  try {
    if (!memo || Date.now() - memo.at > 10 * 60e3) {
      memo = { at: Date.now(), items: load(key) };
      memo.items.catch(() => (memo = null));
    }
    return Response.json({ items: await memo.items }, { headers: { "Cache-Control": "public, max-age=300" } });
  } catch (e) {
    console.error(e);
    return Response.json({ items: [{ icon: "📡", text: "기상청 특보·기상정보 보러 가기", href: NEWS_LINKS.warning }] });
  }
}
