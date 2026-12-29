import { dataBucket } from "@/lib/dataBucket";
import { anyOn, ID, mergeRecord, recordKey, type PlanAlertRecord } from "@/lib/planAlerts";
import { kstDate } from "@/lib/time";

/** 메인 "일정 알림" 저장. POST: 켜기·일정 바뀜 (브라우저마다 id 하나) / DELETE ?id=: 끄기 */
export async function POST(request: Request) {
  const text = await request.text();
  if (text.length > 20000) return Response.json({ error: "요청이 너무 깁니다." }, { status: 413 });
  let body: { id?: unknown };
  try {
    body = JSON.parse(text);
  } catch {
    return Response.json({ error: "형식이 맞지 않습니다." }, { status: 400 });
  }
  try {
    const b = await dataBucket();
    const key = typeof body?.id === "string" && ID.test(body.id) ? recordKey(body.id) : null;
    const old = key ? await b.get(key).then((o) => o?.json<PlanAlertRecord>() ?? null) : null;
    const record = mergeRecord(body, old, kstDate(), Date.now());
    if (!key || !record) return Response.json({ error: "알림 정보가 올바르지 않습니다." }, { status: 400 });
    if (anyOn(record.on)) await b.put(key, JSON.stringify(record), { httpMetadata: { contentType: "application/json" } });
    else await b.delete(key);
    return Response.json({ ok: true, plans: record.plans.length });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "알림을 저장하지 못했습니다." }, { status: 502 });
  }
}

export async function DELETE(request: Request) {
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!ID.test(id)) return Response.json({ error: "id가 올바르지 않습니다." }, { status: 400 });
  try {
    await (await dataBucket()).delete(recordKey(id));
    return Response.json({ ok: true });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "알림을 끄지 못했습니다." }, { status: 502 });
  }
}
