import { describe, expect, it } from "vitest";
import { PLACES } from "@/lib/places";
import { localMatches, merge } from "./SearchBar";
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
