import { loadCampPlace } from "@/lib/campStore";
import { getNormals } from "@/lib/climate";
import { getDestination } from "@/lib/overseas";
import { getPlace } from "@/lib/places";
import type { PlanSpot } from "@/lib/plans";

/** 메인 "다가오는 일정"용: 저장한 곳의 좌표 (해외 도시는 월별 평년값도). s=국내 장소, t=해외 도시 */
const SLUG = /^[a-z0-9-]{1,60}$/;
const MAX = 40;

export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams;
  const list = (k: string) => (sp.get(k) ?? "").split(",").filter((x) => SLUG.test(x)).slice(0, MAX);
  const out: Record<string, PlanSpot> = {};
  await Promise.all(
    list("s").map(async (slug) => {
      const p = getPlace(slug) ?? (await loadCampPlace(slug));
      if (p) out[slug] = { lat: p.lat, lon: p.lon, ...(p.elevation != null ? { elevation: p.elevation } : {}) };
    }),
  );
  for (const slug of list("t")) {
    const d = getDestination(slug);
    if (d) out[`t/${slug}`] = { lat: d.lat, lon: d.lon, elevation: d.elevation, months: getNormals(slug)?.map((m) => [m.hi, m.lo, m.rainDays] as const) };
  }
  return Response.json(out, { headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" } });
}
