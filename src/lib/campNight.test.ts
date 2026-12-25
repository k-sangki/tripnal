import { describe, expect, it } from "vitest";
import {
  campHeadline,
  campPacking,
  campReport,
  dewLevel,
  hourWord,
  inCampRegion,
  nightLabel,
  nightPasses,
  nightPenalty,
  nightRow,
  parseNight,
  starView,
  weekendNights,
  type NightRow,
} from "@/lib/campNight";
import { PLACES } from "@/lib/places";
import { addDays } from "@/lib/time";
import type { DayForecast, Slot } from "@/lib/weather/types";

const N = "2026-12-26";
const LAT = 37.818;
const LON = 127.522;

/** 자라섬 12/26~27 실제 예보를 줄인 것 */
function days(over: (at: number) => Partial<Slot> = () => ({})): DayForecast[] {
  return [N, addDays(N, 1)].map((date, d) => ({
    date,
    slots: [0, 3, 6, 9, 12, 15, 18, 21].map((hour) => {
      const temps = d ? [-11.3, -12.1, -12.5, -10.5, -4.4, -2.7, -2.8, -3.8] : [-11.5, -13, -14.1, -13.8, -9.7, -6.7, -7.9, -9.5];
      const temp = temps[hour / 3];
      return {
        time: `${date}T${String(hour).padStart(2, "0")}:00`,
        hour,
        temp,
        feels: temp - 5,
        precip: 0,
        precipProb: 0,
        cloud: 0,
        wind: 2,
        gust: 8,
        windDir: 270,
        code: 0,
        isDay: hour >= 6 && hour < 18,
        snow: 0,
        visibility: 24,
        uv: 0,
        cape: 0,
        dew: temp - 9,
        wave: null,
        windWave: null,
        tide: null,
        pm10: null,
        pm25: null,
        ...over(d * 1440 + hour * 60),
      };
    }),
    tMin: -14,
    tMax: -3,
    precipSum: 0,
    precipProbMax: 0,
    windMax: 3,
    gustMax: 8,
    code: 0,
    sunrise: "07:43",
    sunset: "17:16",
    predictability: 90,
    change: null,
    tides: [],
  }));
}
const report = (over?: (at: number) => Partial<Slot>) => campReport(days(over), N, LAT, LON);

describe("parseNight", () => {
  it("다음 날 예보까지 있는 날만 받는다", () => {
    expect(parseNight(N, "2026-12-25")).toBe(N);
    expect(parseNight("2027-01-08", "2026-12-25")).toBe("2027-01-08");
    for (const bad of ["2027-01-09", "2026-12-24", "2026-02-30", "x", null, undefined]) expect(parseNight(bad, "2026-12-25")).toBeNull();
  });
});

describe("weekendNights", () => {
  it("금·토 밤 세 번, 저녁이 지난 오늘 밤은 뺀다", () => {
    expect(weekendNights("2026-12-25")).toEqual(["2026-12-25", "2026-12-26", "2027-01-01"]);
    expect(weekendNights("2026-12-25", true)).toEqual(["2026-12-26", "2027-01-01", "2027-01-02"]);
    expect(weekendNights("2026-12-27")).toEqual(["2027-01-01", "2027-01-02", "2027-01-08"]);
  });
});

describe("nightRow", () => {
  it("18시부터 다음 날 9시까지만 본다", () => {
    expect(nightRow(days(), N)).toEqual([0, 0, 0, 8, -12, -17, 0, 2, 9]);
    // 낮의 비와 돌풍은 밤 요약에 들어가지 않는다
    expect(nightRow(days((at) => (at === 900 || at === 2160 ? { precip: 5, precipProb: 90, gust: 20 } : {})), N)).toEqual([0, 0, 0, 8, -12, -17, 0, 2, 9]);
  });
  it("다음 날 예보가 없으면 null", () => {
    expect(nightRow(days(), addDays(N, 1))).toBeNull();
  });
});

describe("이슬·서리", () => {
  it("맑고 바람이 약할수록 잘 맺힌다", () => {
    expect(dewLevel(1.5, 10, 1)).toBe("heavy");
    expect(dewLevel(3, 10, 1)).toBe("some");
    expect(dewLevel(3, 90, 4)).toBe("none");
    expect(dewLevel(9, 0, 1)).toBe("none");
    expect(dewLevel(null, 0, 1)).toBeNull();
  });
});

describe("별 보기", () => {
  it("보름 무렵에는 달 뜨기 전만 (12/26 달 뜸 19:53, 박명 끝 18:51)", () => {
    const s = starView(days(), N, LAT, LON)!;
    expect(s.span).toEqual({ from: 19 * 60, to: 20 * 60 });
    expect(s.why).toBe("moon");
    expect(s.moon).toBeGreaterThan(85);
  });
  it("구름이 끼면 없다", () => {
    expect(starView(days(() => ({ cloud: 90 })), N, LAT, LON)).toMatchObject({ span: null, why: "cloud" });
  });
});

describe("문장과 챙길 것", () => {
  it("맑고 추운 밤, 오후 눈 전 철수", () => {
    const r = report((at) => (at === 2340 ? { precipProb: 84, code: 3, cloud: 88 } : {}));
    expect(campHeadline(r)).toBe("밤새 맑고 새벽 3시 체감 -17°까지 내려가요. 일요일은 낮 3시부터 눈 확률 84%라 그 전에 철수하세요.");
    expect(campPacking(r).map((x) => x.title)).toEqual(["겨울용 침낭과 핫팩", "일산화탄소 경보기"]);
  });
  it("밤비", () => {
    const r = report(() => ({ temp: 18, feels: 18, dew: 17, code: 61, precip: 1, precipProb: 80, cloud: 95 }));
    expect(campHeadline(r)).toBe("밤에 비가 올 수 있고(80%), 밤 최저기온은 18°예요. 일요일 텐트를 걷을 때 비 확률이 80%예요.");
    expect(campPacking(r).map((x) => x.title)).toContain("타프와 방수포, 여벌 옷");
    expect(r.wet).toBe(true);
  });
  it("시각과 날짜 말", () => {
    expect(["자정", "새벽 3시", "아침 9시", "낮 12시", "낮 3시", "저녁 9시"]).toEqual([1440, 1620, 1980, 2160, 2340, 1260].map(hourWord));
    expect(nightLabel(N)).toBe("12/26(토) → 27(일) 1박");
    expect(nightLabel("2026-12-31")).toBe("12/31(목) → 1/1(금) 1박");
  });
});

describe("순위와 필터", () => {
  const clear: NightRow = [0, 0, 0, 7, 8, 7, 5, 1, 9];
  const rainy: NightRow = [63, 12, 90, 7, 8, 7, 95, 1, 0.5];
  it("비가 적은 밤이 앞", () => {
    expect(nightPenalty(clear)).toBeLessThan(nightPenalty(rainy));
  });
  it("조건", () => {
    expect((["dry", "calm", "stars", "nodew"] as const).map((f) => nightPasses(clear, f))).toEqual([true, true, true, true]);
    expect((["dry", "calm", "stars", "nodew"] as const).map((f) => nightPasses(rainy, f))).toEqual([false, true, false, false]);
  });
  it("모든 캠핑장이 큰 지역 하나에 들어간다", () => {
    for (const p of PLACES.filter((x) => x.leisure === "camping"))
      expect(["수도권", "강원", "충청", "전라", "경상", "제주"].filter((r) => inCampRegion(p, r))).toHaveLength(1);
  });
});
