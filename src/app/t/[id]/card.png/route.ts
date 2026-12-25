import { cardKey, validCardId } from "@/lib/featureCard";
import { bucket } from "@/lib/shortLink";

/** 기능 소개 미리보기 그림 (collector/feature_card.py가 만든 1200×630 PNG) */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const o = validCardId(id) ? await (await bucket()).get(cardKey(id, "png")) : null;
  if (!o) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(await o.arrayBuffer(), { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=300" } });
}
