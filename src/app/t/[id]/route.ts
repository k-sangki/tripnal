import { cardHtml, cardKey, isFeatureCard, validCardId } from "@/lib/featureCard";
import { bucket } from "@/lib/shortLink";

/** Threads 기능 소개 글의 미리보기 주소 → 누르면 그 기능 화면. 없는 주소는 첫 화면으로 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (validCardId(id)) {
    try {
      const o = await (await bucket()).get(cardKey(id, "json"));
      const card = o ? await o.json<unknown>() : null;
      if (isFeatureCard(card)) {
        return new Response(cardHtml(id, card), {
          headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300", "X-Robots-Tag": "noindex" },
        });
      }
    } catch (e) {
      console.error(e);
    }
  }
  return new Response(null, { status: 302, headers: { Location: "https://tripnalc.com/", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}
