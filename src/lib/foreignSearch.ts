import { PLACE_TEXT } from "@/data/places-i18n";
import { LOCALE_NAME, localePath, type ForeignLocale } from "@/lib/i18n";

/**
 * 메인 검색창에서 영어·일본어·중국어 이름으로도 장소를 찾게 한다 (2026-12-06 SK, 慶州·濟州·Gyeongju 등).
 * 이름은 외국어 페이지가 있는 곳(src/data/places-i18n.ts)만. 페이지는 늘지 않는다.
 * 같은 한자를 간체·일본 신자체·번체로 다르게 쓰므로(济/済/濟) 한 글자로 모아서 비교한다.
 */
const FOLD: Record<string, string> = {
  济: "濟", 済: "濟", 尔: "爾", 庆: "慶", 汉: "漢", 岳: "嶽", 龙: "龍", 凤: "鳳", 广: "廣", 広: "廣", 挟: "挾",
  宝: "寶", 绿: "綠", 緑: "綠", 阳: "陽", 统: "統", 营: "營", 営: "營", 徳: "德", 乐: "樂", 爱: "愛", 臺: "台",
  岛: "島", 东: "東", 丽: "麗", 云: "雲", 异: "異", 园: "園", 临: "臨", 阁: "閣", 顺: "順", 穑: "穡", 达: "達",
  滩: "灘", 韩: "韓", 国: "國", 玉: "玉", 归: "歸", 浅: "淺",
};

/** 띄어쓰기·괄호 읽기·대소문자를 무시하고 한자 변형을 모은다 */
export function foldName(s: string): string {
  return [...s.replace(/[\s（）()・·]/g, "").toLowerCase()].map((c) => FOLD[c] ?? c).join("");
}

/** slug → 언어별 외국어 이름들 (괄호 안 읽기도 따로: "済州島（チェジュ）" → 済州島, チェジュ) */
const NAMES: Record<string, { lang: ForeignLocale; name: string; keys: string[] }[]> = Object.fromEntries(
  Object.entries(PLACE_TEXT).map(([slug, langs]) => [
    slug,
    (Object.entries(langs) as [ForeignLocale, { name: string }][]).map(([lang, t]) => ({
      lang,
      name: t.name,
      keys: [t.name, ...t.name.split(/[（）()]/).filter(Boolean)].map(foldName),
    })),
  ]),
);

const KANA = /[\u3040-\u30ff]/;
/** 일본식 신자체·간체가 들어 있으면 그 언어로 */
const JA_ONLY = /[済広営緑徳]/;
const ZH_HINT = /[济庆尔汉龙凤广宝绿阳统营乐爱岛东丽云异园临阁顺达滩韩国归]/;

/**
 * 같은 한자 이름(慶州)은 일본어·중국어 둘 다 맞으므로 글자 모양과 브라우저 언어로 고른다.
 * 가나 → 일본어, 신자체 → 일본어, 간체 → 중국어, 그 외 한자는 브라우저가 일본어면 일본어, 아니면 중국어(대만).
 */
function chooseLang(term: string, langs: ForeignLocale[], browser: string): ForeignLocale {
  if (langs.length === 1) return langs[0];
  if (KANA.test(term) || JA_ONLY.test(term)) return langs.includes("ja") ? "ja" : langs[0];
  if (ZH_HINT.test(term)) return langs.includes("zh") ? "zh" : langs[0];
  if (/^ja/i.test(browser) && langs.includes("ja")) return "ja";
  if (langs.includes("zh")) return "zh";
  return langs[0];
}

export interface ForeignHit {
  /** 검색어와 맞은 그 언어 이름 (慶州) */
  name: string;
  lang: ForeignLocale;
  /** 그 언어의 장소 페이지 (/ja/weather/gyeongju). 새 페이지가 아니라 원래 있는 외국어판 */
  href: string;
  /** 검색 결과에 붙일 언어 이름 (日本語) */
  label: string;
  starts: boolean;
}

/** 검색어가 그 장소의 외국어 이름과 맞으면 그 언어 페이지로 보낼 정보, 아니면 null */
export function foreignMatch(slug: string, term: string, browser = ""): ForeignHit | null {
  const t = foldName(term);
  if (!t) return null;
  let hits = (NAMES[slug] ?? []).filter((n) => n.keys.some((k) => k.startsWith(t)));
  const starts = hits.length > 0;
  if (!starts && t.length >= 2) hits = (NAMES[slug] ?? []).filter((n) => n.keys.some((k) => k.includes(t)));
  if (!hits.length) return null;
  const lang = /^[a-z0-9' -]+$/i.test(term.trim()) ? "en" : chooseLang(term, hits.map((h) => h.lang), browser);
  const hit = hits.find((h) => h.lang === lang) ?? hits[0];
  return { name: hit.name, lang: hit.lang, href: localePath(hit.lang, `/weather/${slug}`), label: LOCALE_NAME[hit.lang], starts };
}

/** slug를 읽을 수 있는 로마자 이름으로 ("jarasum-autocamp" → "Jarasum Autocamp") */
export function romanName(slug: string): string {
  return slug
    .split("-")
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
}
