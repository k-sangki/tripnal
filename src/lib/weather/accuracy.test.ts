import { describe, expect, it } from "vitest";
import { accuracyForPlace, type AccuracyArchive } from "./accuracy";

const sampleArchive: AccuracyArchive = {
  generated: "2026-12-14T00:00Z",
  periodStart: "2026-11-14",
  periodEnd: "2026-12-13",
  days: 30,
  minStationSamples: 24,
  minBucketSamples: 15,
  source: "기상청 종관기상관측(ASOS) 시간자료 vs 트립날씨 발표 당시 예보 스냅샷",
  missingPolicy: "결측 슬롯 제외",
  overall: {
    leads: { d1: { tempMaeC: 1.2, tempBiasC: 0.1, tempSamples: 500, windMaeMs: 0.8, windBiasMs: 0.2, windSamples: 500 } },
  },
  stations: {
    "100": {
      id: 100,
      name: "대관령",
      lat: 37.6771,
      lon: 128.7183,
      elevation: 772.4,
      leads: {
        d1: { tempMaeC: 1.4, tempBiasC: -0.2, tempSamples: 80, windMaeMs: 1.1, windBiasMs: 0.3, windSamples: 80 },
        d3: { tempMaeC: 2.1, tempBiasC: 0.1, tempSamples: 72 },
      },
      precipCalibration: [{ bucket: "0-19", rainRatePct: 4.5, samples: 44 }],
    },
  },
};

describe("weather/accuracy", () => {
  it("오대산 비로봉은 가장 가까운 대관령 관측소에 매칭되고 정상-관측소 고도차 경고를 포함한다", () => {
    const view = accuracyForPlace(sampleArchive, 37.7948, 128.5434, 1563);
    expect(view).not.toBeNull();
    expect(view!.stationName).toBe("대관령");
    expect(view!.leads.d1?.tempMaeC).toBe(1.4);
    expect(view!.terrainWarning).toContain("고도 차이");
  });

  it("검증 아카이브가 없거나 해당 관측소 표본이 부족해 누락된 경우 null을 반환한다", () => {
    expect(accuracyForPlace(null, 37.5665, 126.978, 86)).toBeNull();
    // 서울(108)은 sampleArchive.stations에 없음 -> 임의 수치 생성 금지
    expect(accuracyForPlace(sampleArchive, 37.5665, 126.978, 86)).toBeNull();
  });
});
