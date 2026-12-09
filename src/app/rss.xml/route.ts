/** RSS 피드 (/rss.xml). 내용은 src/lib/rss.ts */
import { feedItems, renderFeed } from "@/lib/rss";

export const dynamic = "force-static";

export function GET() {
  return new Response(renderFeed(feedItems()), { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
