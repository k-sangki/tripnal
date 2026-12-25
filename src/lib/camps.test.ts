import { describe, expect, it } from "vitest";
import CAMP_IDS from "@/data/camp-ids.json";
import { campId, campSlug, cellKey, FLAG, mergeCamps, type CampTuple } from "./camps";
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
});
