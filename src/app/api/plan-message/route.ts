import { loadCampPlace } from "@/lib/campStore";
import { getNormals } from "@/lib/climate";
import { destinationOffset, getDestination } from "@/lib/overseas";
import { getPlace } from "@/lib/places";
import { parseValues, planMessages, toPlan } from "@/lib/planAlerts";
import { inForecast, planNormal, planWeather } from "@/lib/plans";
import { kstDate } from "@/lib/time";
import { getForecast } from "@/lib/weather";

/** 일정 알림 글과 지금 값 (collector/alerts.py가 수집 뒤에 부른다). ?kind=&slug=&date=&to=&tee=&due=&base=feels:-12,gust:8 */
export async function GET(request: Request) {
  const q = Object.fromEntries(new URL(request.url).searchParams);
  const today = kstDate();
  const dest = q.kind === "trip" ? getDestination(q.slug) : undefined;
  const place = q.kind === "trip" ? undefined : (getPlace(q.slug ?? "") ?? (await loadCampPlace(q.slug ?? "")) ?? undefined);
  const spot = dest ?? place;
  const plan = toPlan(q, spot?.name);
  if (!plan || !spot) return Response.json({ error: "일정이 올바르지 않습니다." }, { status: 400 });
  try {
    const f = inForecast(plan, today) ? await getForecast(spot.lat, spot.lon, spot.elevation, undefined, dest && destinationOffset(dest)) : null;
    const w = f && planWeather(plan, f.days, spot, today);
    const normal = planNormal(plan, dest && getNormals(dest.slug)?.map((m) => [m.hi, m.lo, m.rainDays] as const)).slice(1);
    const due = /^\d{4}-\d{2}-\d{2}$/.test(q.due ?? "") ? q.due : undefined;
    return Response.json(
      { url: plan.href, values: w?.values ?? null, ...planMessages(plan, spot.name, w, normal, { base: q.base ? parseValues(q.base) : undefined, due, today }) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    console.error(e);
    return Response.json({ error: "날씨 정보를 가져오지 못했습니다." }, { status: 502 });
  }
}
