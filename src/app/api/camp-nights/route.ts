import { nightRows, type CampNightsData } from "@/lib/campNight";
import { PLACES } from "@/lib/places";
import { getForecast } from "@/lib/weather";

/** 캠핑홈 밤 날씨 순위용: 캠핑장별 앞으로의 밤 요약. 수집 작업(collector/camp_nights.py)이 올린 R2 자료를 읽는다 */
async function load(): Promise<CampNightsData | null> {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const env = (await getCloudflareContext({ async: true })).env as unknown as {
      DATA?: { get(key: string): Promise<{ json<T>(): Promise<T> } | null> };
    };
    const o = await env.DATA?.get("camping/nights.json");
    if (o) return await o.json<CampNightsData>();
  } catch {
    // 바인딩 없는 개발 환경
  }
  if (process.env.WEATHER_PROVIDER !== "mock") return null;
  const places: CampNightsData["places"] = {};
  let dates: string[] = [];
  for (const p of PLACES.filter((x) => x.leisure === "camping")) {
    const rows = nightRows((await getForecast(p.lat, p.lon, p.elevation, "mock")).days);
    dates = rows.map((r) => r.date);
    places[p.slug] = rows.map((r) => r.row);
  }
  return { generated: new Date().toISOString(), dates, places };
}

export async function GET() {
  const data = await load();
  if (!data) return Response.json({ error: "예보 요약이 아직 없습니다." }, { status: 503 });
  return Response.json(data, { headers: { "Cache-Control": "public, max-age=600, s-maxage=1800" } });
}
