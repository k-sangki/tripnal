import { GOLF_COURSES } from "@/lib/golf";
import { partRows, sliceDays, type GolfDaysData } from "@/lib/golfDays";
import { getForecast } from "@/lib/weather";
import { kstDate } from "@/lib/time";

/**
 * 전국 골프장 보기(/golf) 날씨 필터용: 골프장별 고른 기간(from~to)의 1·2·3부 요약.
 * 운영은 수집 작업이 올린 R2 golf/days.json, 개발(WEATHER_PROVIDER=mock)은 가짜 예보로 만든다.
 */
async function loadGolfDays(): Promise<GolfDaysData | null> {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const env = (await getCloudflareContext({ async: true })).env as unknown as {
      DATA?: { get(key: string): Promise<{ json<T>(): Promise<T> } | null> };
    };
    const o = await env.DATA?.get("golf/days.json");
    if (o) return await o.json<GolfDaysData>();
  } catch {
    // 바인딩 없는 개발 환경
  }
  if (process.env.WEATHER_PROVIDER !== "mock") return null;
  if (mockCache?.dates[0] === kstDate()) return mockCache;
  const courses: GolfDaysData["courses"] = {};
  let dates: string[] = [];
  for (const c of GOLF_COURSES) {
    const fc = await getForecast(c.lat, c.lon, c.elevation, "mock");
    dates = fc.days.map((d) => d.date);
    courses[c.slug] = fc.days.map(partRows);
  }
  mockCache = { generated: new Date().toISOString(), dates, courses };
  return mockCache;
}

let mockCache: GolfDaysData | null = null;

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const from = searchParams.get("from") ?? "";
  const to = searchParams.get("to") ?? "";
  if (!DATE.test(from) || !DATE.test(to) || from > to) return Response.json({ error: "from, to가 필요합니다." }, { status: 400 });
  const data = await loadGolfDays();
  if (!data) return Response.json({ error: "골프장 예보 요약이 아직 없습니다." }, { status: 503 });
  return Response.json(sliceDays(data, from, to), {
    headers: { "Cache-Control": "public, max-age=600, s-maxage=1800" },
  });
}
