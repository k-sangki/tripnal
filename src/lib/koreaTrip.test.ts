import { describe, expect, it } from "vitest";
import { DEALS, type Deal } from "@/data/korea-deals";
import { getPlace } from "@/lib/places";
import { koreaTripQuery, legs, parseKoreaTrip, rangeLabel, setNights, staysLabel, tapDate, TRIP_CITIES, tripEnd, tripPlan, weekOf, weeksLabel } from "./koreaTrip";
import { tripDeals, tripPack, usualOf } from "./koreaTripServer";

const today = "2026-12-30";
const trip = parseKoreaTrip("2027-01-09", "seoul-2,busan-1", today)!;

describe("내 한국 여행 주소", () => {
  it("읽고 다시 쓴다", () => {
    expect(koreaTripQuery(trip)).toBe("?from=2027-01-09&stay=seoul-2,busan-1");
    expect(tripEnd(trip)).toBe("2027-01-12");
  });
  it("틀린 값·지난 여행은 버린다", () => {
    for (const [f, s] of [["2027-02-30", "seoul-2"], ["2027-01-09", "paris-2"], ["2027-01-09", "constructor-2"], ["2027-01-09", "seoul-0"], ["2027-01-09", "seoul-31"], ["2028-01-09", "seoul-2"], ["2026-12-20", "seoul-2"], ["2027-01-09", ""]])
      expect(parseKoreaTrip(f, s, today), `${f} ${s}`).toBeNull();
    expect(parseKoreaTrip("2026-12-28", "seoul-2", today)).not.toBeNull();
  });
  it("옮기는 날은 도착하는 도시", () => {
    expect(tripPlan(trip).map((d) => d.city)).toEqual(["seoul", "seoul", "busan", "busan"]);
    expect(legs(trip)[1]).toEqual({ city: "busan", from: "2027-01-11", to: "2027-01-12" });
  });
});

describe("고르기", () => {
  it("돌아오는 날을 누르면 마지막 도시 밤 수가 바뀐다", () => {
    const a = tapDate(trip, "2027-01-20", "from");
    expect([a.trip.from, a.picking]).toEqual(["2027-01-20", "to"]);
    expect(tapDate(a.trip, "2027-01-25", "to").trip.stays).toEqual([{ city: "seoul", nights: 2 }, { city: "busan", nights: 3 }]);
    expect(tapDate(a.trip, "2027-01-15", "to")).toEqual({ trip: { ...a.trip, from: "2027-01-15" }, picking: "to" });
  });
  it("0박이 되면 도시를 빼고, 마지막 하나는 남긴다", () => {
    expect(setNights(trip.stays, 1, 0)).toEqual([{ city: "seoul", nights: 2 }]);
    expect(setNights([{ city: "seoul", nights: 1 }], 0, 0)).toHaveLength(1);
  });
});

describe("글", () => {
  it("언어별", () => {
    expect(staysLabel(trip, "ja")).toBe("ソウル 2泊・釜山 1泊");
    expect(rangeLabel(trip.from, tripEnd(trip), "zh")).toBe("1/9(六) 〜 1/12(二)");
    expect(weeksLabel("2027-04-02", "2027-04-05", "ja")).toBe("4月第1週");
    expect(weeksLabel("2027-04-28", "2027-05-02", "en")).toBe("Apr, week 4 – May, week 1");
    expect(weekOf("2027-12-31")).toBe(47);
  });
});

describe("혜택과 평년", () => {
  const deal = (id: string, region: Deal["region"], start: string, end?: string) => ({ ...DEALS[0], id, region, start, end, text: { ja: { ...DEALS[0].text.ja!, title: id } } }) as Deal;
  it("도시·날짜가 맞는 것만, 여행 중에 끝나는 것부터", () => {
    const list = [deal("on", "seoul", "2026-01-01"), deal("ends", "seoul", "2026-01-01", "2027-01-10"), deal("over", "seoul", "2026-01-01", "2027-01-08"), deal("later", "seoul", "2027-01-12"), deal("busan", "busan", "2027-01-12", "2027-01-12"), deal("all", "all", "2026-01-01"), deal("jeju", "jeju", "2026-01-01")];
    const r = tripDeals(trip, "ja", today, list);
    expect(r.cities.map((c) => c.deals.map((d) => `${d.id} ${d.tag}`))).toEqual([["ends 1/10まで", "on 実施中"], ["busan 1/12のみ"]]);
    expect(r.count).toBe(4);
  });
  it("도시마다 좌표와 주간 평년값이 있다", () => {
    for (const c of Object.keys(TRIP_CITIES)) {
      expect(getPlace(c), c).toBeTruthy();
      expect(usualOf([{ city: c, date: "2027-04-02" }])[0].hi, c).toBeGreaterThan(5);
    }
  });
  it("먼 여행의 옷차림은 평년 최저로", () => {
    const far = parseKoreaTrip("2027-02-02", "seoul-2", today)!;
    const pack = tripPack(far, { days: [], usual: usualOf(tripPlan(far)), failed: false }, "ja");
    expect(pack[0].text).toMatch(/ソウル 例年 -\d+°/);
    expect(pack.some((p) => p.icon === "🧤")).toBe(true);
  });
});
