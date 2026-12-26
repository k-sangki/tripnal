import { describe, expect, it } from "vitest";
import { bloom, hikeCompareLine, hikeDates, hikeHeadline, hikePacking, hikePicks, hikeReport, hikeRow, isKnps, mountainName, parseHike, rankHikes, sightText, type HikeRow } from "@/lib/hike";
import { PLACES } from "@/lib/places";
import { addDays } from "@/lib/time";
import type { DayForecast, Slot } from "@/lib/weather/types";

const SAT = "2027-01-02";

/** 덕유산 향적봉 1/2 실제 예보를 줄인 것. 칸 시각은 전날 0시부터 센다 */
function days(over: (at: number) => Partial<Slot> = () => ({})): DayForecast[] {
  return [addDays(SAT, -1), SAT].map((date, d) => ({
    date,
    sunrise: "07:39",
    sunset: "17:26",
    slots: [0, 3, 6, 9, 12, 15, 18, 21].map((hour) => ({
      time: `${date}T${String(hour).padStart(2, "0")}:00`,
      hour,
      temp: -18,
      feels: -25,
      precip: 0.6,
      precipProb: 37,
      cloud: 90,
      wind: 6,
      gust: 17.4,
      code: 71,
      snow: 0.5,
      visibility: 0.2,
      dew: -19.6,
      ...over(d * 24 + hour),
    })),
  })) as unknown as DayForecast[];
}
const clear = () => ({ code: 1, cloud: 10, precip: 0, precipProb: 5, snow: 0, visibility: 24, dew: -25 });

describe("날짜", () => {
  it("예보가 있는 날만", () => {
    expect(parseHike("2026-12-26", "2026-12-26")).toBe("2026-12-26");
    expect(parseHike("2027-01-11", "2026-12-26")).toBeNull();
    expect(parseHike("2026-12-32", "2026-12-26")).toBeNull();
  });
  it("이번·다음 주말과 연휴 평일을 날짜 순으로", () => {
    expect(hikeDates("2026-12-26").map((d) => d.label)).toEqual(["오늘(토)", "내일(일)", "1/1(금) 신정", "1/2(토)", "1/3(일)"]);
    expect(hikeDates("2026-12-27").map((d) => d.label)).toEqual(["오늘(일)", "1/1(금) 신정", "1/2(토)", "1/3(일)", "1/9(토)", "1/10(일)"]);
  });
});

describe("hikeRow", () => {
  it("산행 시간 날씨와 전날부터 온 눈·상고대 칸", () => {
    expect(hikeRow(days(), SAT)).toEqual([71, 2.4, 37, 17.4, -18, -18, -25, 5.5, 5]);
  });
  it("마르고 시야가 트인 날은 상고대 조건이 아니다", () => {
    const r = hikeRow(days(clear), SAT)!;
    expect(r[8]).toBe(0);
    expect(bloom(r)).toBeNull();
    expect(bloom([1, 0, 0, 9, -9, -5, -15, 2.6, 0])).toBe("snow");
  });
  it("예보 첫날은 새벽 눈만, 칸이 모자라면 null", () => {
    expect(hikeRow(days(), addDays(SAT, -1))![7]).toBe(1.5);
    expect(hikeRow([], SAT)).toBeNull();
  });
});

describe("순위", () => {
  const rows: Record<string, HikeRow> = {
    a: [1, 0, 10, 12, -9, -5, -15, 0, 0],
    b: [71, 2, 80, 5, -9, -5, -12, 4, 0],
    c: [2, 0, 20, 8, -12, -8, -20, 1, 3],
  };
  const items = Object.keys(rows).map((slug) => ({ slug, name: slug, region: "" }));
  const order = (pick: Parameters<typeof rankHikes>[2]) => rankHikes(items, (s) => rows[s], pick).map((x) => x.item.slug);
  it("바람 약한 산은 눈 올 산을 빼고", () => expect(order("calm")).toEqual(["c", "a"]));
  it("눈꽃은 상고대 조건 먼저, 맞는 산만", () => expect(order("bloom")).toEqual(["c", "b"]));
  it("덜 추운 산", () => expect(order("mild")).toEqual(["a", "c"]));
  it("전체는 모든 산", () => expect(order("all").sort()).toEqual(["a", "b", "c"]));
  it("근거 숫자", () => expect(rankHikes(items, (s) => rows[s], "calm")[0]).toMatchObject({ main: "돌풍 8m/s", sub: "체감 -20° · 눈 20%" }));
  it("계절에 맞는 칩", () => {
    expect(hikePicks("2027-01-02").map((p) => p.id)).toEqual(["all", "calm", "bloom", "mild"]);
    expect(hikePicks("2027-07-02").map((p) => p.id)).toEqual(["all", "calm", "cool"]);
  });
});

describe("산행 화면", () => {
  it("하산 끝은 해 지기 1시간 전, 바람이 비슷하면 약한 때가 없다", () => {
    const r = hikeReport(days(), SAT)!;
    expect(r).toMatchObject({ down: "16:26", calm: null, sinceYesterday: true, visibility: 0.2 });
    expect(hikeHeadline(r)).toBe("산행 시간에 눈이 올 수 있고(37%), 정상 체감은 -25°예요. 돌풍은 종일 최대 17m/s 안팎이에요. 밤새 구름에 잠겨 상고대가 필 조건이에요.");
    expect(hikePacking(r).map((x) => x.title)).toEqual(["두꺼운 패딩·방한모·장갑", "아이젠·스패츠", "헤드랜턴"]);
  });
  it("바람 약한 때는 15시 전에서 고른다", () => {
    const r = hikeReport(days((at) => ({ ...clear(), gust: at === 36 ? 10 : at === 39 ? 5 : 14 })), SAT)!;
    expect(r.calm).toBe(12);
    expect(hikeHeadline(r)).toBe("맑고 정상 체감은 -25°예요. 돌풍은 12~15시에 가장 약하고 최대 14m/s까지 불어요.");
  });
  it("비교 문장", () => {
    const [a, b] = [hikeReport(days(), SAT)!, hikeReport(days(() => ({ ...clear(), gust: 12 })), SAT)!];
    expect(hikeCompareLine([{ name: "덕유산", r: a }, { name: "치악산", r: b }])).toBe("덕유산은 상고대가 필 조건이에요. 덕유산은 산행 시간에 눈 올 확률이 37%예요. 돌풍은 치악산 최대 12m/s, 덕유산 최대 17m/s예요.");
  });
});

it("이름과 시야", () => {
  expect(mountainName("설악산 대청봉")).toEqual(["설악산", "대청봉"]);
  expect(mountainName("정선 백운산")).toEqual(["정선 백운산", ""]);
  expect([0.24, 5.4, 24].map(sightText)).toEqual(["200m", "5km", "20km 넘음"]);
});

it("국립공원 산은 모두 목록에 있는 산", () => {
  expect(PLACES.filter((p) => isKnps(p.slug)).map((p) => p.leisure)).toEqual(Array(29).fill("hiking"));
});
