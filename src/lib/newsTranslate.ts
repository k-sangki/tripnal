/**
 * 날씨 속보 띠의 외국어판: 한국어 소식 글을 Cloudflare Workers AI로 번역한다 (SK 12/10: 검수 없는 AI 번역 허용).
 * 같은 글 묶음은 데이터센터 캐시에 하루 두어 소식이 바뀔 때만 다시 번역한다. 실패하면 null(띠를 숨김).
 */
import { cachedJson } from "./cache";
import { NEWS_LINKS, type NewsItem } from "./weatherNews";

/** 외국어판 링크는 기상청 영문 사이트 (특보 현황 / 단기 예보) */
const EN_LINKS = {
  warning: "https://www.kma.go.kr/neng/forecast/warning.do",
  forecast: "https://www.kma.go.kr/neng/forecast/short-term.do",
};

export type NewsLang = "en" | "ja" | "zh";
/** 앞에서부터 시도 (gemma는 계정 사용 동의가 필요해 5018로 막힘, 12/10 확인) */
const MODELS = ["@cf/meta/llama-3.3-70b-instruct-fp8-fast", "@cf/mistralai/mistral-small-3.1-24b-instruct", "@cf/meta/llama-3.1-8b-instruct-fast"];
const TARGET: Record<NewsLang, string> = {
  en: "English",
  ja: "Japanese",
  zh: "Traditional Chinese as used in Taiwan (繁體中文, never Simplified)",
};
/** 언어별 용어·지명 규칙 (12/10 첫 번역에서 일·중에 "Gangwon"이 영어로 남고, 중국어가 주의보를 警報로 옮김) */
const RULES: Record<NewsLang, string> = {
  en: "주의보 = advisory, 경보 = warning, 예비특보 = preliminary alert, 풍랑 = high seas, 대설 = heavy snow, 강풍 = strong wind. Romanize place names (강원 → Gangwon, 울릉도 → Ulleungdo, 인제 → Inje).",
  ja: "주의보 = 注意報, 경보 = 警報, 예비특보 = 予備特報. Write place names in Japanese (Kanji or Katakana), never in Latin letters (강원 → 江原, 인제 → 麟蹄, 울릉도 → 鬱陵島).",
  zh: "주의보 = 特報 (never 警報), 경보 = 警報, 예비특보 = 預備特報. Write place names in Traditional Chinese characters, never in Latin letters (강원 → 江原, 인제 → 麟蹄, 울릉도 → 鬱陵島).",
};
const PROMPT_VERSION = 3;

function hash(s: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}

/** 모델 답에서 JSON 문자열 배열을 꺼낸다. 개수가 다르면 버린다 */
export function parseArray(text: string, n: number): string[] | null {
  const m = text.match(/\[[\s\S]*\]/);
  if (!m) return null;
  try {
    const arr = JSON.parse(m[0]) as unknown;
    if (!Array.isArray(arr) || arr.length !== n || !arr.every((s) => typeof s === "string" && s.trim())) return null;
    return arr.map((s: string) => s.trim());
  } catch {
    return null;
  }
}

type Ai = { run(model: string, input: unknown): Promise<{ response?: unknown }> };

async function ai(): Promise<Ai | null> {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    return ((await getCloudflareContext({ async: true })).env as unknown as { AI?: Ai }).AI ?? null;
  } catch {
    return null;
  }
}

/** 마지막 번역 실패 이유 (/api/news?lang=..&debug=1 로 확인) */
export let lastError = "";

export async function translateNews(items: NewsItem[], lang: NewsLang): Promise<NewsItem[] | null> {
  if (!items.length) return items;
  const texts = items.map((i) => i.text);
  const run = await ai();
  if (!run) {
    lastError = "AI 바인딩 없음";
    return null;
  }
  try {
    const out = await cachedJson(`news-tr${PROMPT_VERSION}-${lang}-${hash(texts.join("\n"))}`, 24 * 3600, async () => {
      const system =
        `You translate short Korean weather bulletins from the Korea Meteorological Administration into ${TARGET[lang]}. ` +
        "Keep every number, unit (cm, mm), date and time exactly. " +
        RULES[lang] +
        " Keep each line short like a news ticker. " +
        "Reply with only a JSON array of strings, the same length and order as the input.";
      const errors: string[] = [];
      for (const model of MODELS) {
        try {
          const res = await run.run(model, {
            messages: [
              { role: "system", content: system },
              { role: "user", content: JSON.stringify(texts) },
            ],
            max_tokens: 1500,
            temperature: 0.1,
          });
          const text = typeof res.response === "string" ? res.response : JSON.stringify(res.response ?? "");
          const arr = parseArray(text, texts.length);
          if (arr) return arr;
          errors.push(`${model}: 모양 이상 ${text.slice(0, 120)}`);
        } catch (e) {
          errors.push(`${model}: ${String(e).slice(0, 150)}`);
        }
      }
      // 실패를 캐시에 남기지 않도록 던진다
      throw new Error(errors.join(" | "));
    });
    return items.map((it, i) => ({ ...it, text: out[i], href: it.href === NEWS_LINKS.warning ? EN_LINKS.warning : EN_LINKS.forecast }));
  } catch (e) {
    console.error(e);
    lastError = String(e).slice(0, 500);
    return null;
  }
}
