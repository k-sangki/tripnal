import { describe, expect, it } from "vitest";
import { chipPeriod, clampPeriod, inPeriod, matchPreset, periodNights, presetPeriod } from "./period";

describe("period", () => {
  it("이번 주말: 평일이면 다가오는 토·일", () => {
    expect(presetPeriod("weekend", "2026-10-19")).toEqual({ from: "2026-10-24", to: "2026-10-25" }); // 월요일
  });
  it("이번 주말: 토요일이면 오늘·내일, 일요일이면 오늘", () => {
    expect(presetPeriod("weekend", "2026-10-24")).toEqual({ from: "2026-10-24", to: "2026-10-25" });
    expect(presetPeriod("weekend", "2026-10-25")).toEqual({ from: "2026-10-25", to: "2026-10-25" });
  });
  it("16일은 오늘 포함 16일", () => {
    expect(presetPeriod("16d", "2026-10-19")).toEqual({ from: "2026-10-19", to: "2026-11-03" });
  });
  it("범위를 벗어나거나 뒤집힌 기간을 바로잡는다", () => {
    expect(clampPeriod("2026-10-01", "2026-12-01", "2026-10-19")).toEqual({ from: "2026-10-19", to: "2026-11-03" });
    expect(clampPeriod("2026-10-22", "2026-10-20", "2026-10-19")).toEqual({ from: "2026-10-20", to: "2026-10-22" });
    // 기간이 없으면 이번 주말 (2026-10-19는 월요일)
    expect(clampPeriod("bad", null, "2026-10-19")).toEqual({ from: "2026-10-24", to: "2026-10-25" });
  });
  it("2박 3일 계산과 포함 여부", () => {
    const p = { from: "2026-10-19", to: "2026-10-21" };
    expect(periodNights(p)).toEqual({ days: 3, nights: 2 });
    expect(inPeriod("2026-10-21", p)).toBe(true);
    expect(inPeriod("2026-10-22", p)).toBe(false);
  });
});

import { topic } from "./seo";
describe("topic", () => {
  it("받침에 맞는 조사", () => {
    expect(topic("대청봉")).toBe("대청봉은");
    expect(topic("자라섬 오토캠핑장")).toBe("자라섬 오토캠핑장은");
    expect(topic("태안")).toBe("태안은");
    expect(topic("서귀포")).toBe("서귀포는");
  });
});

describe("chipPeriod", () => {
  it("기본 기간: 일요일엔 다음 토·일(주말 버튼과 같음)", () => {
    expect(clampPeriod(null, null, "2026-12-06")).toEqual({ from: "2026-12-12", to: "2026-12-13" });
    expect(matchPreset(clampPeriod(null, null, "2026-12-06"), "2026-12-06")).toBe("weekend");
    expect(clampPeriod(null, null, "2026-12-05")).toEqual({ from: "2026-12-05", to: "2026-12-06" });
  });
  it("일요일의 주말 버튼은 다음 토·일", () => {
    expect(chipPeriod("weekend", "2026-11-22")).toEqual({ from: "2026-11-28", to: "2026-11-29" });
    expect(matchPreset({ from: "2026-11-28", to: "2026-11-29" }, "2026-11-22")).toBe("weekend");
    expect(matchPreset({ from: "2026-11-22", to: "2026-11-22" }, "2026-11-22")).toBe("today");
  });
  it("다른 요일은 presetPeriod와 같음", () => {
    expect(chipPeriod("weekend", "2026-11-21")).toEqual({ from: "2026-11-21", to: "2026-11-22" });
    expect(chipPeriod("16d", "2026-11-22")).toEqual(presetPeriod("16d", "2026-11-22"));
  });
});
