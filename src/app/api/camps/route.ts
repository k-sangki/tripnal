import { loadCamps } from "@/lib/campStore";

/** 캠핑홈용 전국 캠핑장 목록 (고캠핑 공개 자료, collector/gocamping.py가 한 주에 한 번 올린다) */
export async function GET() {
  const list = await loadCamps();
  if (!list) return Response.json({ error: "캠핑장 목록이 아직 없습니다." }, { status: 503 });
  return Response.json(list, { headers: { "Cache-Control": "public, max-age=3600, s-maxage=21600" } });
}
