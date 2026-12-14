import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DEALS, DEAL_TONES, resolveOfficialUrl, type DealLocale } from "./korea-deals";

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
