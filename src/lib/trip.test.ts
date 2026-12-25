import { describe, expect, it } from "vitest";
import { DESTINATIONS } from "@/lib/overseas";
import { TRAVEL_ALERT_COUNTRIES } from "@/lib/travelAlert";
import {
  compareLine,
  defaultTrip,
  forecastOpens,
  nightsText,
  normalMonths,
  parseTrip,
  rankTripForecast,
  rankTripNormals,
  skyStrip,
  tripDays,
  tripHeadline,
  tripNormal,
  tripPacking,
  tripPresets,
  tripWeather,
  usualWet,
  versusSeoul,
  type MonthRow,
} from "@/lib/trip";
import { upcomingTrips } from "@/lib/trips";
import type { VerdictDay } from "@/lib/verdict";

const today = "2026-12-26";
const day = (x: Partial<VerdictDay> = {}): VerdictDay => ({ code: 1, rain: 0, prob: 0, gust: 5, tMin: 18, tMax: 25, wave: null, ...x });
const city = (slug: string, flight = 4) => ({ slug, name: slug, country: "태국", flight });

describe("여행 날짜", () => {
  it("주소의 날짜를 확인한다", () => {
    expect(parseTrip("2027-01-01", "2027-01-03", today)).toEqual({ from: "2027-01-01", to: "2027-01-03" });
    expect(parseTrip("2026-12-26", "2026-12-26", today)).not.toBeNull();
    for (const [a, b] of [
      ["2026-12-25", "2026-12-27"],
      ["2027-01-03", "2027-01-01"],
      ["2027-02-30", "2027-03-02"],
      ["2027-01-01", "2027-02-15"],
      ["2028-01-01", "2028-01-02"],
      ["x", "2027-01-01"],
      [null, "2027-01-01"],
    ])
      expect(parseTrip(a, b, today)).toBeNull();
  });
  it("주말과 다가오는 연휴 둘을 보여 주고, 예보가 있는 연휴를 먼저 고른다", () => {
    expect(tripPresets(today).map((p) => p.label)).toEqual(["이번 주말", "신정 연휴", "설 연휴"]);
    expect(defaultTrip(today)).toEqual({ from: "2027-01-01", to: "2027-01-03" });
    // 설까지 16일이 넘게 남았으면 주말
    expect(defaultTrip("2027-01-11")).toEqual({ from: "2027-01-16", to: "2027-01-17" });
    expect(tripPresets("2027-01-10")[0]).toEqual({ label: "다음 주말", from: "2027-01-16", to: "2027-01-17" });
  });
  it("박수와 예보가 다 나오는 날", () => {
    expect(nightsText({ from: "2027-02-06", to: "2027-02-09" })).toBe("3박 4일");
    expect(nightsText({ from: "2027-02-06", to: "2027-02-06" })).toBe("당일");
    expect(forecastOpens({ from: "2027-02-06", to: "2027-02-09" })).toBe("2027-01-25");
  });
});

describe("평년", () => {
  const months: MonthRow[] = Array.from({ length: 12 }, (_, i) => [10 + i, i, i === 1 ? 14 : 0] as const);
  it("두 달에 걸치면 날짜 수만큼 나눈다", () => {
    const n = tripNormal(months, { from: "2027-01-31", to: "2027-02-01" });
    expect(n.hi).toBe(11);
    expect(n.wet).toBeCloseTo(0.5);
    expect(normalMonths({ from: "2027-01-31", to: "2027-02-01" })).toBe("평년 1~2월");
  });
  it("비 오는 날 글", () => {
    expect(usualWet(0.4)).toBe("거의 없음");
    expect(usualWet(1.6)).toBe("2일쯤");
  });
  it("비가 적은 곳부터, 기온으로 거른다", () => {
    const flat = (hi: number, lo: number, wet: number): MonthRow[] => Array.from({ length: 12 }, () => [hi, lo, wet]);
    const all = { dry: flat(30, 20, 1), wet: flat(29, 22, 20), cold: flat(-3, -10, 15) };
    const t = { from: "2027-02-06", to: "2027-02-09" };
    const names = (temp: Parameters<typeof rankTripNormals>[3]) => rankTripNormals([city("wet"), city("dry"), city("cold")], all, t, temp).map((x) => x.city.slug);
    expect(names("hot")).toEqual(["dry", "wet"]);
    expect(names("snow")).toEqual(["cold"]);
    expect(names(null)[0]).toBe("dry");
  });
});

describe("예보 순위", () => {
  const data: Record<string, VerdictDay[] | null> = {
    sunny: [day(), day()],
    rainy: [day({ rain: 5, prob: 90, code: 63 }), day()],
    maybe: [day({ rain: 0.3, prob: 70, code: 2 }), day()],
    hole: null,
    snowy: [day({ rain: 4, prob: 80, code: 73, tMin: -9, tMax: -2 }), day({ tMin: -8, tMax: -1 })],
  };
  const rank = (temp: Parameters<typeof rankTripForecast>[2]) => rankTripForecast(Object.keys(data).map((s) => city(s)), (s) => data[s], temp);
  it("비 오는 날이 적은 순이고, 예보가 빈 곳은 뺀다", () => {
    expect(rank(null).map((x) => x.city.slug)).toEqual(["sunny", "maybe", "rainy", "snowy"]);
    expect(rank("hot").map((x) => x.city.slug)).not.toContain("snowy");
  });
  it("눈 오는 곳은 눈 오는 날로", () => {
    expect(rank("snow")).toEqual([{ city: city("snowy"), main: "🌨️🌤️", sub: "낮 -2~-1° · 눈 1일" }]);
  });
  it("1mm가 넘어도 확률이 20% 미만이면 비 오는 날로 세지 않고, 세는 날은 비 그림으로", () => {
    expect(tripWeather([day({ rain: 2, prob: 2 }), day({ rain: 2, prob: 40, code: 3 })])!.wet).toBe(1);
    expect(skyStrip([day({ rain: 2, prob: 2, code: 3 }), day({ rain: 2, prob: 40, code: 3 })])).toBe("☁️🌦️");
  });
  it("여행이 길면 하늘 그림을 묶는다", () => {
    expect(skyStrip(Array.from({ length: 7 }, (_, i) => day({ code: i < 5 ? 2 : 63 })))).toBe("⛅5 🌧️2");
  });
});

describe("문장", () => {
  const at = (date: string, x: Partial<VerdictDay> = {}) => ({ ...day(x), date });
  it("여행 화면", () => {
    expect(tripHeadline([at("2027-01-01", { tMax: 30, tMin: 19 }), at("2027-01-02", { tMax: 27, tMin: 20, prob: 25, rain: 0.3 })])).toBe("낮은 27~30°, 아침은 19°까지 내려가요. 비 확률은 1/2(토)에 25%로 가장 높아요.");
    expect(tripHeadline([at("2027-01-01"), at("2027-01-02")])).toContain("비 소식은 없어요");
    expect(tripHeadline([at("2027-01-01", { rain: 9, prob: 80 }), at("2027-01-02", { rain: 9, prob: 80 })])).toContain("2일 내내 비가 이어져요");
    expect(tripHeadline([at("2027-01-01", { rain: 9, prob: 80, code: 73, tMax: -2, tMin: -9 }), at("2027-01-02")])).toContain("1/1(금)에 눈이 와요");
  });
  it("비교 화면", () => {
    const items = [
      { name: "치앙마이", wet: 0, hi: 30 },
      { name: "세부", wet: 1, hi: 30 },
      { name: "다낭", wet: 3, hi: 25 },
    ];
    expect(compareLine(items, 3, false)).toBe("다낭은 3일 내내 비가 이어져요. 치앙마이는 비 오는 날이 없어요. 낮 기온은 치앙마이 30°, 다낭 25°예요.");
    expect(compareLine(items.slice(0, 2), 3, true)).toBe("세부는 비 오는 날이 1일쯤이에요. 치앙마이는 비 오는 날이 거의 없어요. 낮 기온은 30° 안팎으로 비슷해요.");
    expect(compareLine([items[0], { ...items[1], wet: 0 }], 3, false)).toContain("모두 비 오는 날이 없어요.");
  });
  it("서울과 비교·챙길 것", () => {
    expect(versusSeoul(28.4, -4.3)).toBe("32° 더 높아요");
    expect(versusSeoul(-5, 1.6)).toBe("7° 더 낮아요");
    const items = tripPacking({ hi: 30, lo: 19, wet: 1, snow: false, usual: false, seoulMorning: -9, plug: "A·B타입 220V · 멀티 어댑터 권장" });
    expect(items.map((x) => x.icon)).toEqual(["👕", "☔", "🧥", "🔌"]);
  });
  it("기온이 빠진 날이 있으면 셈하지 않는다", () => {
    expect(tripWeather([day(), day({ tMax: null })])).toBeNull();
    expect(tripDays({ from: "2026-12-31", to: "2027-01-01" })).toEqual(["2026-12-31", "2027-01-01"]);
  });
});

describe("내 여행·여행경보", () => {
  it("여행 중에는 남고 오는 날이 지나면 빠진다", () => {
    const raw = JSON.stringify([
      { slug: "osaka", name: "오사카", from: "2026-12-24", to: "2026-12-26" },
      { slug: "tokyo", name: "도쿄", from: "2026-12-20", to: "2026-12-25" },
    ]);
    expect(upcomingTrips(raw, today).map((x) => x.slug)).toEqual(["osaka"]);
  });
  it("여행경보 나라 이름이 여행지 목록과 맞는다", () => {
    const countries = new Set(DESTINATIONS.map((d) => d.country));
    for (const c of TRAVEL_ALERT_COUNTRIES) expect(countries.has(c)).toBe(true);
  });
});
