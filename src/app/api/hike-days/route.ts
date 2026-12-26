import { readR2 } from "@/lib/campStore";
import { hikeRow, type HikeDaysData } from "@/lib/hike";
import { PLACES } from "@/lib/places";
import { getForecast } from "@/lib/weather";

/** 등산홈 산 비교용: 산마다 앞으로 16일의 산행 요약. collector/weekend.py가 올린 R2 자료를 읽는다 */
async function load(): Promise<HikeDaysData | null> {
  const data = await readR2<HikeDaysData>("hiking/days.json");
  if (data) return data;
  if (process.env.WEATHER_PROVIDER !== "mock") return null;
  const places: HikeDaysData["places"] = {};
  let dates: string[] = [];
  for (const p of PLACES.filter((x) => x.leisure === "hiking")) {
    const { days } = await getForecast(p.lat, p.lon, p.elevation, "mock");
    dates = days.map((d) => d.date);
    places[p.slug] = dates.map((d) => hikeRow(days, d));
  }
  return { generated: new Date().toISOString(), dates, places };
}

export async function GET() {
  const data = await load();
  if (!data) return Response.json({ error: "예보 요약이 아직 없습니다." }, { status: 503 });
  return Response.json(data, { headers: { "Cache-Control": "public, max-age=600, s-maxage=1800" } });
}
