import { describe, expect, it } from "vitest";
import CAMP_IDS from "@/data/camp-ids.json";
import { campId, campLine, campMatches, campSlug, cellKey, closedSeason, FLAG, inCampArea, mergeCamps, searchCamps, shortIntro, type CampRow, type CampTuple } from "./camps";
import { getPlace, PLACES } from "./places";

describe("고캠핑 캠핑장 목록", () => {
  it("camp-ids의 주소는 모두 직접 고른 캠핑장이고 번호가 겹치지 않는다", () => {
    for (const slug of Object.keys(CAMP_IDS)) expect(getPlace(slug)?.leisure, slug).toBe("camping");
    expect(new Set(Object.values(CAMP_IDS)).size).toBe(Object.keys(CAMP_IDS).length);
  });

  it("주소와 번호를 서로 바꾼다", () => {
    expect(campId("camp-102416")).toBe(102416);
    expect(campId("jarasum-autocamp")).toBe(2616);
    expect(campSlug(2616)).toBe("jarasum-autocamp");
    expect(campSlug(102416)).toBe("camp-102416");
    expect(campId("camp-1x")).toBeNull();
    expect(campId("hallasan")).toBeNull();
    // 예전 장소 주소와 겹치지 않는다
    expect(PLACES.some((p) => /^camp-\d+$/.test(p.slug))).toBe(false);
  });

  it("같은 캠핑장은 한 번만 넣고 우리 이름을 쓴다", () => {
    const own = [{ slug: "jarasum-autocamp", name: "자라섬 오토캠핑장", region: "경기 가평군", lat: 37.818, lon: 127.522 }];
    const list: CampTuple[] = [
      [2616, "자라섬 캠핑장", "경기 가평군", 37.8185, 127.5195, FLAG.tent],
      [102416, "다온", "충남 예산군", 36.6056, 126.8487, FLAG.tent | FLAG.pet],
    ];
    const out = mergeCamps(own, list);
    expect(out.map((c) => c.slug)).toEqual(["jarasum-autocamp", "camp-102416"]);
    expect(out[0]).toMatchObject({ name: "자라섬 오토캠핑장", flags: FLAG.tent, aliases: ["자라섬 캠핑장"] });
    expect(own[0]).not.toHaveProperty("flags");
  });

  it("칸 이름은 0.05° 단위로 반올림한다 (collector와 같은 값)", () => {
    expect(cellKey(37.7246, 128.8874)).toBe("754_2578");
    expect(cellKey(37.5716, 128.7418)).toBe("751_2575");
  });

  const camp = (name: string, region: string, flags = 0): CampRow => ({ slug: name, name, region, lat: 37, lon: 127, flags });

  it("쉬는 계절은 날짜로 가린다", () => {
    const c = camp("솔밭", "강원 횡성군", FLAG.closedSpring << 3);
    expect(closedSeason(c, "2026-12-26")).toBe("겨울");
    expect(closedSeason(c, "2027-02-28")).toBe("겨울");
    expect(closedSeason(c, "2027-03-01")).toBeNull();
  });

  it("지역·조건으로 거르고 한 줄로 보여 준다", () => {
    const c = camp("다온", "대전 유성구", FLAG.valley | FLAG.forest | FLAG.pet | FLAG.smallPet);
    expect(inCampArea(c, "충남·대전")).toBe(true);
    expect(inCampArea(c, "충북")).toBe(false);
    expect(campMatches(c, "valley", ["pet"])).toBe(true);
    expect(campMatches(c, "sea", [])).toBe(false);
    expect(campMatches(c, null, ["pet", "public"])).toBe(false);
    expect(campLine(c)).toBe("유성구 · 계곡·숲 · 소형견");
  });

  it("검색은 글자가 든 곳을 먼저, 없으면 비슷한 이름을 찾는다", () => {
    const list = [camp("북분솔밭캠핑장", "강원 양양군"), camp("솔밭 캠핑장", "전북 완주군"), camp("자라섬 오토캠핑장", "경기 가평군")];
    expect(searchCamps(list, "솔밭").map((c) => c.name)).toEqual(["솔밭 캠핑장", "북분솔밭캠핑장"]);
    expect(searchCamps(list, "자라썸").map((c) => c.name)).toContain("자라섬 오토캠핑장");
  });

  it("긴 소개는 문장 끝에서 자른다", () => {
    const text = `${"가".repeat(60)}. ${"나".repeat(60)}. ${"다".repeat(100)}.`;
    expect(shortIntro(text)).toBe(`${"가".repeat(60)}. ${"나".repeat(60)}.`);
    expect(shortIntro("짧은 글")).toBe("짧은 글");
  });
});
