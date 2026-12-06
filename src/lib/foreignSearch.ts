import { PLACE_TEXT } from "@/data/places-i18n";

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

/** slug → 외국어 이름들 (괄호 안 읽기도 따로: "済州島（チェジュ）" → 済州島, チェジュ) */
export const FOREIGN_NAMES: Record<string, string[]> = Object.fromEntries(
  Object.entries(PLACE_TEXT).map(([slug, langs]) => [
    slug,
    [...new Set(Object.values(langs).flatMap((t) => [t.name, ...t.name.split(/[（）()]/).filter(Boolean)]))],
  ]),
);

/** 검색어가 그 장소의 외국어 이름과 맞으면 그 이름, 아니면 null */
export function foreignMatch(slug: string, term: string): { name: string; starts: boolean } | null {
  const t = foldName(term);
  if (!t) return null;
  for (const n of FOREIGN_NAMES[slug] ?? []) {
    const f = foldName(n);
    if (f.startsWith(t)) return { name: n, starts: true };
    if (t.length >= 2 && f.includes(t)) return { name: n, starts: false };
  }
  return null;
}
