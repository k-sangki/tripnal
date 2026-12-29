import { describe, expect, it } from "vitest";
import { PLACES } from "@/lib/places";
import { SPOT_REGIONS, SPOTS } from "@/data/spots-i18n";
import { pickSpot, spotMatches } from "@/lib/spotSearch";
import { localMatches, merge, mergeSpots } from "./SearchBar";
import { overseasMatches, withOverseas } from "./SearchBar";
import { DESTINATIONS } from "@/lib/overseas";

describe("localMatches", () => {
  it("이름이 검색어로 시작하는 장소를 먼저 찾는다", () => {
    const r = localMatches(PLACES, "자라섬");
    expect(r[0].name).toBe("자라섬 오토캠핑장");
  });
  it("띄어쓰기를 무시한다", () => {
    expect(localMatches(PLACES, "자라 섬").length).toBeGreaterThan(0);
  });
  it("일본어·중국어(간체·번체)·영어 이름으로도 찾는다", () => {
    expect(localMatches(PLACES, "慶州")[0].address).toMatch(/^경주/);
    expect(localMatches(PLACES, "济州")[0].address).toMatch(/제주/);
    expect(localMatches(PLACES, "濟州")[0].address).toMatch(/제주/);
    expect(localMatches(PLACES, "済州")[0].address).toMatch(/제주/);
    expect(localMatches(PLACES, "gyeongju")[0].address).toMatch(/^경주/);
    expect(localMatches(PLACES, "ソウル")[0].address).toMatch(/^서울/);
    expect(localMatches(PLACES, "慶州")[0].address).toContain("경주");
  });
  it("외국어 이름으로 찾으면 그 언어 페이지로 보낸다", () => {
    expect(localMatches(PLACES, "gyeongju")[0].href).toBe("/en/weather/gyeongju");
    expect(localMatches(PLACES, "ソウル")[0].href).toBe("/ja/weather/seoul");
    expect(localMatches(PLACES, "済州")[0].href).toMatch(/^\/ja\//);
    expect(localMatches(PLACES, "济州")[0].href).toMatch(/^\/zh\//);
    expect(localMatches(PLACES, "首爾")[0].href).toBe("/zh/weather/seoul");
    expect(localMatches(PLACES, "경주")[0].href).toBeUndefined();
  });
  it("최대 4곳", () => {
    expect(localMatches(PLACES, "산").length).toBeLessThanOrEqual(4);
  });
});

describe("merge", () => {
  it("같은 이름이 가까이 있으면 카카오 결과를 뺀다", () => {
    const local = [{ name: "자라섬 오토캠핑장", address: "경기 가평군", lat: 37.818, lon: 127.522 }];
    const remote = [
      { name: "자라섬오토캠핑장", address: "x", lat: 37.82, lon: 127.52 },
      { name: "자라섬", address: "y", lat: 37.81, lon: 127.52 },
    ];
    expect(merge(local, remote).map((r) => r.name)).toEqual(["자라섬 오토캠핑장", "자라섬"]);
  });
});

describe("해외 여행지 검색", () => {
  it("이름이 맞는 해외 여행지는 맨 앞, 페이지 주소를 가진다", () => {
    const r = withOverseas(DESTINATIONS, "홍콩", [{ name: "홍콩", address: "경기 남양주시", lat: 37.6, lon: 127.2 }]);
    expect(r[0]).toMatchObject({ name: "홍콩", href: "/overseas/hong-kong" });
    expect(r[1].href).toBeUndefined();
  });
  it("영문 이름으로도 찾는다", () => {
    expect(overseasMatches(DESTINATIONS, "osaka")[0].href).toBe("/overseas/osaka");
  });
  it("나라 이름이면 그 나라 여행지 3곳", () => {
    const r = overseasMatches(DESTINATIONS, "일본");
    expect(r.length).toBe(3);
    expect(r.every((x) => x.address.includes("일본"))).toBe(true);
  });
});

describe("외국어 관광지 검색", () => {
  const near = { address: "서울 종로구 사직로 161", lat: 37.5776, lon: 126.9769 };
  it.each([
    ["Gyeongbokgung", "경복궁"], ["景福宮", "경복궁"], ["景福宫", "경복궁"], ["キョンボックン", "경복궁"],
    ["Myeongdong", "명동"], ["Myeong-dong", "명동"], ["明洞", "명동"], ["ミョンドン", "명동"], ["みょんどん", "명동"],
    ["Hongdae", "홍대"], ["弘大", "홍대"], ["ホンデ", "홍대"], ["東大門", "흥인지문"], ["圣水洞", "성수동"],
  ])("%s → %s", (term, ko) => {
    expect(spotMatches(term)[0]).toMatchObject({ exact: term !== "Gyeongbokgung", spot: { ko } });
  });
  it("한글 검색어와 한 글자에는 끼어들지 않는다", () => {
    expect(spotMatches("경복궁")).toEqual([]);
    expect(spotMatches("山")).toEqual([]);
  });
  it("고른 뒤에도 그 언어 이름과 한글을 같이 보인다", () => {
    const { spot } = spotMatches("景福宮")[0];
    const r = [{ name: "경복궁 주차장", ...near }, { name: "경복궁", ...near }];
    expect(pickSpot(spot, r, "ja")).toMatchObject({ name: "景福宮（경복궁）", address: "韓国・ソウル" });
    expect(pickSpot(spot, r, "en")!.name).toBe("Gyeongbokgung Palace (경복궁)");
    expect(pickSpot(spot, r, "ko")).toMatchObject({ name: "경복궁", address: near.address });
  });
  it("다른 지역에서 나온 결과는 쓰지 않는다", () => {
    expect(pickSpot(spotMatches("景福宮")[0].spot, [{ name: "경복궁", address: "부산 어딘가", lat: 35, lon: 129 }], "ja")).toBeNull();
  });
  it("이름이 똑같은 관광지가 맨 앞, 카카오의 같은 곳은 한 번만", () => {
    const item = { name: "明洞（명동）", address: "韓国・ソウル", lat: 37.56207, lon: 126.9849 };
    const other = { name: "남산케이블카", address: "서울 중구", lat: 37.5565, lon: 126.984 };
    const same = { name: "명동거리", address: "서울 중구", lat: 37.56208, lon: 126.98491 };
    expect(mergeSpots([{ item, exact: true }], [], [other, same])).toEqual([item, other]);
  });
  it("이름표에 빠진 칸이 없고 같은 이름이 두 번 나오지 않는다", () => {
    const seen = new Set<string>();
    for (const s of SPOTS) {
      expect(SPOT_REGIONS[s.region], s.ko).toBeDefined();
      for (const l of ["en", "ja", "zh"] as const) expect(s[l].every((n) => n && n === n.trim()), s.ko).toBe(true);
      expect(seen.has(s.ko), s.ko).toBe(false);
      seen.add(s.ko);
    }
  });
});
