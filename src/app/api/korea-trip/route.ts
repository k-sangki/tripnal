import { NextResponse } from "next/server";
import { isForeignLocale } from "@/lib/i18n";
import { parseKoreaTrip } from "@/lib/koreaTrip";
import { tripDeals, tripWeatherData } from "@/lib/koreaTripServer";
import { kstDate } from "@/lib/time";

/** 메인 "내 한국 여행" 한 줄: 낮 기온 범위와 혜택 수. 예보와 평년을 섞지 않게 예보가 있는 날이 있으면 예보만 */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const lang = q.get("lang") ?? "";
  const today = kstDate();
  const trip = parseKoreaTrip(q.get("from"), q.get("stay"), today);
  if (!trip || !isForeignLocale(lang)) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const w = await tripWeatherData(trip, today);
  const highs = (w.days.length ? w.days.map((d) => d.tMax) : w.usual.map((u) => u.hi)).filter((x): x is number => x != null).map(Math.round);
  return NextResponse.json(
    { lo: highs.length ? Math.min(...highs) : null, hi: highs.length ? Math.max(...highs) : null, deals: tripDeals(trip, lang, today).count },
    { headers: { "cache-control": w.failed ? "no-store" : "public, max-age=900" } },
  );
}
