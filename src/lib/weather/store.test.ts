import { describe, expect, it, vi } from "vitest";
import { isUsableFallback, storedForecast } from "@/lib/weather";
import type { Forecast } from "@/lib/weather/types";

const makeFc = (generatedAt: string, date: string) =>
  ({ generatedAt, source: "ECMWF·GFS·ICON", days: [{ date, slots: [] }] }) as unknown as Forecast;
const fc = makeFc("2026-12-14T00:00:00Z", "2026-12-14");

function memBucket() {
  const m = new Map<string, string>();
  return {
    m,
    get: async (k: string) => (m.has(k) ? { json: async <T,>() => JSON.parse(m.get(k)!) as T } : null),
    put: async (k: string, v: string) => void m.set(k, v),
  };
}

describe("storedForecast", () => {
  it("처음엔 계산해서 넣고, 다음엔 꺼내 쓴다", async () => {
    const b = memBucket();
    const compute = vi.fn(async () => fc);
    expect(await storedForecast("k", compute, b)).toEqual(fc);
    expect(await storedForecast("k", compute, b)).toEqual(fc);
    expect(compute).toHaveBeenCalledTimes(1);
    expect(b.m.has("k")).toBe(true);
  });
  it("버킷이 없거나 고장 나도 예보는 계산한다", async () => {
    const compute = vi.fn(async () => fc);
    expect(await storedForecast("k", compute, null)).toEqual(fc);
    const broken = { get: async () => { throw new Error("x"); }, put: async () => { throw new Error("y"); } };
    expect(await storedForecast("k", compute, broken)).toEqual(fc);
    expect(compute).toHaveBeenCalledTimes(2);
  });
  it("최신 계산이 실패하면 유효한 최근 정상 예보(fc-last)를 stale=true로 돌려준다", async () => {
    const b = memBucket();
    const fresh = makeFc("2026-12-14T00:00:00Z", "2026-12-14");
    const nowMs = Date.parse("2026-12-14T06:00:00Z");
    await storedForecast("k-v1", async () => fresh, b, { fallbackKey: "fc-last/k", today: "2026-12-14", nowMs });
    expect(b.m.has("fc-last/k")).toBe(true);

    const res = await storedForecast(
      "k-v2",
      async () => {
        throw new Error("R2 transient error");
      },
      b,
      { fallbackKey: "fc-last/k", today: "2026-12-14", nowMs },
    );
    expect(res.stale).toBe(true);
    expect(res.generatedAt).toBe("2026-12-14T00:00:00Z");
  });
  it("48시간 넘게 오래되었거나 지난 날짜뿐인 폴백 예보는 최신으로 오인되지 않도록 거부한다", async () => {
    const b = memBucket();
    const oldFc = makeFc("2026-12-10T00:00:00Z", "2026-12-14");
    await b.put("fc-last/old", JSON.stringify(oldFc));
    const nowMs = Date.parse("2026-12-14T06:00:00Z");
    await expect(
      storedForecast("k-v2", async () => {
        throw new Error("fail");
      }, b, { fallbackKey: "fc-last/old", today: "2026-12-14", nowMs }),
    ).rejects.toThrow("fail");

    expect(isUsableFallback(makeFc("2026-12-14T00:00:00Z", "2026-12-12"), "2026-12-14", nowMs)).toBe(false);
    expect(isUsableFallback(makeFc("2026-12-14T00:00:00Z", "2026-12-14"), "2026-12-14", nowMs)).toBe(true);
  });
});
