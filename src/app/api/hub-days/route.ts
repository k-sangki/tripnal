import { daySummaries, HUB_KINDS, toHubDays, type HubKind } from "@/lib/hubDays";
import { DESTINATIONS } from "@/lib/overseas";
import { getPlace, PLACES } from "@/lib/places";
import { getForecast } from "@/lib/weather";

/** 등산홈·해외홈 날씨 순위용: 장소별 고른 기간(from~to)의 하루 요약. 수집 작업이 올린 R2 자료를 읽는다 */
const KEY: Record<HubKind, string> = { hiking: "weekend/days.json", overseas: "overseas/days.json" };

type Stored = { generated: string; places: Parameters<typeof toHubDays>[1] };

async function load(kind: HubKind): Promise<Stored | null> {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const env = (await getCloudflareContext({ async: true })).env as unknown as {
      DATA?: { get(key: string): Promise<{ json<T>(): Promise<T> } | null> };
    };
    const o = await env.DATA?.get(KEY[kind]);
    if (o) return await o.json<Stored>();
  } catch {
    // 바인딩 없는 개발 환경
  }
  if (process.env.WEATHER_PROVIDER !== "mock") return null;
  const list = kind === "hiking" ? PLACES.filter((p) => p.leisure === "hiking") : DESTINATIONS;
  const places: Stored["places"] = {};
  for (const p of list) places[p.slug] = daySummaries((await getForecast(p.lat, p.lon, p.elevation, "mock")).days);
  return { generated: new Date().toISOString(), places };
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams;
  const kind = HUB_KINDS.find((k) => k === sp.get("kind"));
  const from = sp.get("from") ?? "";
  const to = sp.get("to") ?? "";
  if (!kind || !DATE.test(from) || !DATE.test(to) || from > to) return Response.json({ error: "kind, from, to가 필요합니다." }, { status: 400 });
  const data = await load(kind);
  if (!data) return Response.json({ error: "예보 요약이 아직 없습니다." }, { status: 503 });
  // weekend/days.json에는 캠핑장·바다도 함께 있다
  const keep = kind === "hiking" ? (slug: string) => getPlace(slug)?.leisure === "hiking" : undefined;
  return Response.json(toHubDays(data.generated, data.places, from, to, keep), {
    headers: { "Cache-Control": "public, max-age=600, s-maxage=1800" },
  });
}
