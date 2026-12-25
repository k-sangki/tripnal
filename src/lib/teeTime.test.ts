import { describe, expect, it } from "vitest";
import { dayAway, duration, headline, hm, packing, parseTee, roundBrief, roundPlan, roundReport, spanWeather, teeParam } from "@/lib/teeTime";
import type { DayForecast, Slot } from "@/lib/weather/types";

const slot = (hour: number, o: Partial<Slot> = {}): Slot =>
  ({ hour, temp: 18, feels: 18, precip: 0, precipProb: 0, wind: 2, gust: 4, windDir: 225, code: 1, isDay: hour >= 6 && hour < 18, visibility: 20, ...o }) as Slot;
const day = (date: string, slots: Slot[], o: Partial<DayForecast> = {}): DayForecast =>
  ({ date, slots, tMax: 20, tMin: 10, sunrise: "07:45", sunset: "17:17", ...o }) as DayForecast;
const HOURS = [0, 3, 6, 9, 12, 15, 18, 21];
const D = "2026-12-27";
const make = (o: (h: number) => Partial<Slot> = () => ({}), d: Partial<DayForecast> = {}) => [day(D, HOURS.map((h) => slot(h, o(h))), d)];

describe("parseTee", () => {
  const today = "2026-12-25";
  it("오늘부터 16일 안의 날짜·시각만 받는다", () => {
    expect(parseTee("2026-12-27T12:04", today)).toEqual({ date: D, min: 724 });
    expect(parseTee("2026-12-25T06:00", today)).not.toBeNull();
    expect(parseTee("2027-01-09T06:00", today)).not.toBeNull();
    for (const bad of [null, undefined, "", "2026-12-24T12:00", "2027-01-10T06:00", "2026-12-27", "2026-12-27T24:00", "2026-12-27T12:60", "2026-02-30T12:00", "x"]) {
      expect(parseTee(bad, today)).toBeNull();
    }
  });
  it("주소 값으로 되돌린다", () => {
    expect(teeParam({ date: D, min: 724 })).toBe("2026-12-27T12:04");
  });
});

describe("시각 표시", () => {
  it("전반 2시간 15분, 휴식 10분, 후반 2시간 15분", () => {
    const p = roundPlan({ date: D, min: 724 });
    expect([p.front.to, p.back.from, p.finish].map(hm)).toEqual(["14:19", "14:29", "16:44"]);
  });
  it("자정을 넘기면 다음 날 시각으로", () => {
    expect(hm(1500)).toBe("01:00");
    expect(duration(33)).toBe("33분");
    expect(duration(125)).toBe("2시간 5분");
    expect(duration(120)).toBe("2시간");
    expect(dayAway(D, "2026-12-25")).toBe("모레");
    expect(dayAway(D, "2026-12-20")).toBe("7일 뒤");
  });
});

describe("spanWeather", () => {
  it("기온은 칸 사이를 이어 읽고 강수량은 겹친 시간만큼만 센다", () => {
    const w = spanWeather(make((h) => ({ temp: h, precip: h === 12 ? 3 : 0, precipProb: h === 12 ? 70 : 0 })), D, { from: 13 * 60, to: 15 * 60 })!;
    expect([w.tMin, w.tMax]).toEqual([13, 15]);
    expect(w.rain).toBe(2);
    expect(w.prob).toBe(70);
  });
  it("자정을 넘는 후반은 다음 날 칸까지 본다", () => {
    const days = [...make(), day("2026-12-28", HOURS.map((h) => slot(h, { gust: 12 })))];
    expect(spanWeather(days, D, { from: 23 * 60, to: 25 * 60 })!.gust).toBe(12);
  });
  it("예보가 없는 시간이면 null", () => {
    expect(spanWeather([], D, { from: 600, to: 700 })).toBeNull();
  });
  it("영하권 강수는 눈으로 본다", () => {
    expect(spanWeather(make(() => ({ temp: -5 })), D, { from: 720, to: 860 })!.snow).toBe(true);
    expect(spanWeather(make(), D, { from: 720, to: 860 })!.snow).toBe(false);
  });
});

describe("headline·packing", () => {
  const tee = { date: D, min: 724 };
  it("후반 눈과 해 지기까지 남은 시간", () => {
    const r = roundReport(make((h) => ({ temp: -5, feels: -10, code: h === 15 ? 71 : 2, precip: h === 15 ? 0.3 : 0, precipProb: h === 15 ? 70 : 29 }), { tMax: -4 }), tee);
    expect(headline(r)).toContain("눈이 날릴 수 있어요");
    expect(headline(r)).toContain("해 지기까지 33분 남아요");
    expect(packing(r).map((x) => x.title)).toEqual(["패딩·기모 바지·넥워머·핫팩", "컬러볼과 방수 장갑", "골프장에 운영 확인"]);
    expect(roundBrief(r)).toBe("체감 -10° · 후반 눈 70%");
  });
  it("늦게 시작하면 해가 먼저 진다고 알린다", () => {
    const r = roundReport(make(), { date: D, min: 14 * 60 });
    expect(headline(r)).toContain("전에 해가 져요");
    expect(packing(r).at(-1)?.why).toContain("조명");
  });
  it("야간 라운드에는 일몰 경고를 하지 않는다", () => {
    const r = roundReport([...make(), day("2026-12-28", HOURS.map((h) => slot(h)))], { date: D, min: 18 * 60 });
    expect(r.night).toBe(true);
    expect(headline(r)).toContain("야간 라운드예요");
    expect(headline(r)).not.toContain("전에 해가 져요");
  });
  it("비 소식·바람이 없으면 없다고 말한다", () => {
    const r = roundReport(make(() => ({}), { sunset: "19:30", sunrise: "05:30" }), { date: D, min: 8 * 60 });
    expect(headline(r)).toBe("비 예보가 약하고 바람도 세지 않아요. 끝나고 해 지기까지 6시간 50분 남아요.");
    expect(packing(r)).toHaveLength(1);
  });
  it("비가 많고 돌풍이 세면 우비·바람막이·운영 확인", () => {
    const r = roundReport(make(() => ({ precip: 8, precipProb: 90, code: 63, gust: 13 })), { date: D, min: 8 * 60 });
    expect(packing(r).map((x) => x.title)).toEqual(["긴팔 한 장, 더우면 반팔", "우비·우산·여벌 장갑", "바람막이", "골프장에 운영 확인"]);
  });
});
