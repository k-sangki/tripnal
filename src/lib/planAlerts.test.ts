import { describe, expect, it } from "vitest";
import { dueChoices, mergeRecord, parseValues, planMessages, toPlan, type PlanAlertRecord } from "@/lib/planAlerts";
import { addDays } from "@/lib/time";

const today = "2026-12-29";
const id = "11111111-2222-4333-8444-555555555555";
const sub = { endpoint: "https://push.example/x", keys: { p256dh: "a", auth: "b" } };
const on = { change: true, eve: true, due: true };
const golf = { kind: "golf", slug: "philos-cc", date: "2027-01-02", tee: "2027-01-02T08:00", due: "2026-12-31" };
const key = "golf philos-cc 2027-01-02T08:00";

describe("일정 알림", () => {
  it("일정 형식을 확인한다", () => {
    expect(toPlan(golf)?.key).toBe(key);
    expect(toPlan({ ...golf, tee: "2027-01-03T08:00" })).toBeNull();
    expect(toPlan({ kind: "hike", slug: "../x", date: today })).toBeNull();
    expect(toPlan({ kind: "trip", slug: "osaka", date: today, to: "2026-12-28" })).toBeNull();
    expect(toPlan({ kind: "sea", slug: "boryeong", date: today })?.href).toBe("/weather/boryeong?from=2026-12-29&to=2026-12-29");
  });

  it("저장: 지난 일정·엉뚱한 기한은 빼고, 기준값은 나중 것", () => {
    const body = { id, sub, on, plans: [golf, { kind: "hike", slug: "a", date: "2026-12-28" }, { kind: "hike", slug: "b", date: today, due: today }], base: { [key]: { v: { gust: 8, x: 1 }, at: 100 } } };
    const r = mergeRecord(body, null, today, 1000)!;
    expect(r.plans.map((p) => [p.slug, p.due])).toEqual([["philos-cc", "2026-12-31"], ["b", undefined]]);
    expect(r.base[key]).toEqual({ v: { gust: 8 }, at: 100 });
    const old: PlanAlertRecord = { ...r, base: { [key]: { v: { gust: 12 }, at: 500 } }, sent: [`due ${key} 2026-12-31`, "eve gone"] };
    const m = mergeRecord(body, old, today, 1000)!;
    expect(m.base[key].v).toEqual({ gust: 12 });
    expect(m.sent).toEqual([`due ${key} 2026-12-31`]);
    expect(mergeRecord({ ...body, id: "x" }, null, today, 0)).toBeNull();
    expect(mergeRecord({ ...body, sub: {} }, null, today, 0)).toBeNull();
  });

  it("알림 글은 숫자만", () => {
    const w = { parts: ["체감 -15~-11°", "돌풍 13m/s", "눈 18%"], snow: true, values: { feels: -15, gust: 13, prob: 18 } };
    const m = planMessages(toPlan(golf, "필로스CC")!, "필로스CC", w, [], { base: { feels: -14, gust: 8, prob: 10 }, due: "2026-12-31", today: "2026-12-30" });
    expect(m.change).toEqual({ title: "⛳ 필로스CC 1/2(토) 08:00 돌풍 8 → 13m/s", body: "체감 -15~-11° · 눈 18%" });
    expect(m.due).toEqual({ title: "⛳ 필로스CC 취소 기한 내일 12/31(목)", body: "1/2(토) 08:00 · 체감 -15~-11° · 돌풍 13m/s · 눈 18%" });
    expect(m.eve.title).toBe("⛳ 내일 필로스CC 08:00");
    const sea = planMessages(toPlan({ kind: "sea", slug: "boryeong", date: "2027-01-01" })!, "보령 대천항", { parts: ["무시", "파도 1.5m"], snow: false, values: {} }, [], { today });
    expect(sea.eve.body).toBe("물때 무시 · 파도 1.5m");
    const trip = planMessages(toPlan({ kind: "trip", slug: "osaka", date: "2027-02-27", to: "2027-03-02" }, "오사카")!, "오사카", null, ["평년 낮 10°"], { due: "2027-02-20", today });
    expect(trip.change).toBeNull();
    expect(trip.due!.body).toBe("2/27(토) ~ 3/2(화) · 평년 낮 10°");
  });

  it("취소 기한은 내일부터 가기 전날까지", () => {
    expect(dueChoices("2027-01-02", today, addDays)).toEqual([
      { date: "2027-01-01", n: 1 },
      { date: "2026-12-31", n: 2 },
      { date: "2026-12-30", n: 3 },
    ]);
    expect(dueChoices(today, today, addDays)).toEqual([]);
    expect(dueChoices("2027-03-30", today, addDays)).toHaveLength(30);
  });

  it("주소에 붙인 값", () => expect(parseValues("feels:-12,wave:1.5,x:1,gust:a")).toEqual({ feels: -12, wave: 1.5 }));
});
