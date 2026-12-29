import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DEALS, DEAL_TONES, dealWeatherPeriod, resolveOfficialUrl, type Deal, type DealLocale } from "./korea-deals";

const PUBLIC_DIR = path.resolve(process.cwd(), "public");
const TONE_SET = new Set<string>(DEAL_TONES);

describe("korea-deals data integrity (docs/deals-rules.md)", () => {
  it("gives every deal a valid local image under public/deals and explicit source type", () => {
    for (const deal of DEALS) {
      expect(deal.image, `${deal.id} image path`).toMatch(/^\/deals\/[a-z0-9-]+\.(jpg|jpeg|png|webp)$/);
      const filePath = path.join(PUBLIC_DIR, deal.image.replace(/^\//, ""));
      expect(existsSync(filePath), `Missing image file for ${deal.id}: ${filePath}`).toBe(true);
      expect(["official", "ai-fallback"]).toContain(deal.imageSourceType);
    }
  });

  it("gives every deal a clickable HTTPS officialUrl and localized credit for each supported locale", () => {
    for (const deal of DEALS) {
      const locales = Object.keys(deal.text) as DealLocale[];
      expect(locales.length, `${deal.id} locales`).toBeGreaterThan(0);

      for (const locale of locales) {
        const officialUrl = resolveOfficialUrl(deal, locale);
        expect(officialUrl, `${deal.id} (${locale}) officialUrl`).toMatch(/^https:\/\//);

        const credit = deal.imageCredit[locale] ?? deal.imageCredit.ja ?? deal.imageCredit.zh;
        expect(credit && credit.trim().length > 0, `${deal.id} (${locale}) imageCredit`).toBe(true);

        if (deal.imageSourceType === "ai-fallback") {
          expect(credit, `${deal.id} (${locale}) AI fallback disclosure`).toMatch(/AI/i);
        }
      }
    }
  });

  it("assigns every deal a valid pastel tone from DEAL_TONES", () => {
    for (const deal of DEALS) {
      expect(TONE_SET.has(deal.tone), `${deal.id} tone "${deal.tone}"`).toBe(true);
    }
  });
});

describe("dealWeatherPeriod: 혜택 카드의 날씨 링크 날짜", () => {
  const today = "2026-12-29"; // 화요일, 주말 = 1/2~1/3
  const deal = (start: string, end?: string, weatherDays?: Deal["weatherDays"]) => ({ start, end, weatherDays }) as Deal;
  it("하루 행사는 그날", () => {
    expect(dealWeatherPeriod(deal("2027-01-01", "2027-01-01"), today)).toEqual({ from: "2027-01-01", to: "2027-01-01" });
    const sunrise = DEALS.find((d) => d.id === "busan-new-year-sunrise-2027")!;
    expect(dealWeatherPeriod(sunrise, today)?.from).toBe("2027-01-01");
  });
  it("볼거리 날을 따로 적은 행사는 그 날", () => {
    expect(dealWeatherPeriod(deal("2026-12-26", "2026-12-31", ["2026-12-31", "2027-01-01"]), today)).toEqual({ from: "2026-12-31", to: "2027-01-01" });
  });
  it("긴 행사가 주말에도 열려 있으면 기본 기간", () => {
    expect(dealWeatherPeriod(deal("2026-12-11", "2027-02-10"), today)).toBeNull();
    expect(dealWeatherPeriod(deal("2026-12-11"), today)).toBeNull();
  });
  it("주말 전에 끝나거나 주말 뒤에 시작하면 행사 날짜", () => {
    expect(dealWeatherPeriod(deal("2026-12-11", "2026-12-31"), today)).toEqual({ from: "2026-12-29", to: "2026-12-31" });
    expect(dealWeatherPeriod(deal("2027-01-09", "2027-01-31"), today)).toEqual({ from: "2027-01-09", to: "2027-01-10" });
  });
  it("끝났거나 16일 예보 밖이면 기본 기간", () => {
    expect(dealWeatherPeriod(deal("2026-12-01", "2026-12-28"), today)).toBeNull();
    expect(dealWeatherPeriod(deal("2027-01-20", "2027-01-31"), today)).toBeNull();
  });
});
