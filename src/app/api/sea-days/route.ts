import { readR2 } from "@/lib/campStore";
import { seaRow, type SeaDaysData } from "@/lib/seaDays";
import { TIDE_PLACES } from "@/lib/tide";
import { getForecast } from "@/lib/weather";

/** 물때 탭 바다 비교용: 항구·해변마다 앞으로 16일의 파도·돌풍·만조·간조. collector/weekend.py가 올린 R2 자료를 읽는다 */
async function load(): Promise<SeaDaysData | null> {
  const data = await readR2<SeaDaysData>("sea/days.json");
  if (data) return data;
  if (process.env.WEATHER_PROVIDER !== "mock") return null;
  const places: SeaDaysData["places"] = {};
  let dates: string[] = [];
  for (const p of TIDE_PLACES) {
    const { days } = await getForecast(p.lat, p.lon, p.elevation, "mock");
    dates = days.map((d) => d.date);
    places[p.slug] = dates.map((d) => seaRow(days, d));
  }
  return { generated: new Date().toISOString(), dates, places };
}

export async function GET() {
  const data = await load();
  if (!data) return Response.json({ error: "예보 요약이 아직 없습니다." }, { status: 503 });
  return Response.json(data, { headers: { "Cache-Control": "public, max-age=600, s-maxage=1800" } });
}
