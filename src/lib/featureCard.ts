import { validTarget } from "./shortLink";
import { withUtm } from "./utm";

/**
 * Threads 기능 소개 글의 미리보기 주소 (tripnalc.com/t/{id}).
 * collector/feature_card.py가 R2 share/{id}.png(기능 화면 캡처 카드)·share/{id}.json을 올린다.
 */
export interface FeatureCard {
  path: string;
  title: string;
  desc: string;
}

export const validCardId = (id: string) => /^[a-z0-9-]{3,40}$/.test(id);
export const cardKey = (id: string, ext: "png" | "json") => `share/${id}.${ext}`;

export function isFeatureCard(o: unknown): o is FeatureCard {
  const c = o as Partial<FeatureCard> | null;
  return !!c && validTarget(c.path) && typeof c.title === "string" && typeof c.desc === "string";
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * 미리보기 로봇은 og 태그를 읽고, 사람은 스크립트로 바로 기능 화면에 간다.
 * 302나 meta refresh로 보내면 로봇도 따라가 도착한 화면의 그림을 쓸 수 있어 스크립트를 쓴다.
 */
export function cardHtml(id: string, card: FeatureCard): string {
  const base = "https://tripnalc.com";
  const to = withUtm(`${base}${card.path}`, "threads", "social");
  const img = `${base}/t/${id}/card.png`;
  const og = [
    ["og:type", "website"],
    ["og:site_name", "트립날씨"],
    ["og:url", `${base}/t/${id}`],
    ["og:title", card.title],
    ["og:description", card.desc],
    ["og:image", img],
    ["og:image:type", "image/png"],
    ["og:image:width", "1200"],
    ["og:image:height", "630"],
  ].map(([p, c]) => `<meta property="${p}" content="${esc(c)}">`);
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(card.title)}</title><meta name="description" content="${esc(card.desc)}"><meta name="robots" content="noindex">${og.join("")}<meta name="twitter:card" content="summary_large_image"><script>location.replace(${JSON.stringify(to).replace(/</g, "\\u003c")})</script></head><body><a href="${esc(to)}">${esc(card.title)}</a></body></html>`;
}
