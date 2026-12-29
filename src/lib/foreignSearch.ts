import { PLACE_TEXT } from "@/data/places-i18n";
import { LOCALE_NAME, localePath, type ForeignLocale } from "@/lib/i18n";

/**
 * 메인 검색창에서 영어·일본어·중국어 이름으로도 장소를 찾게 한다 (2026-12-06 SK, 慶州·濟州·Gyeongju 등).
 * 이름은 외국어 페이지가 있는 곳(src/data/places-i18n.ts)만. 페이지는 늘지 않는다.
 * 같은 한자를 간체·일본 신자체·번체로 다르게 쓰므로(济/済/濟) 한 글자로 모아서 비교한다.
 */
const FOLD: Record<string, string> = Object.fromEntries(
  // 간체·신자체 → 번체 (한 줄에 "모을 글자들>대표 글자"를 띄어 적는다)
  `济済>濟 尔>爾 庆>慶 汉>漢 岳>嶽 龙竜>龍 凤>鳳 广広>廣 挟>挾 宝>寶 绿緑>綠 阳>陽 统>統 营営>營 徳>德 乐楽>樂 爱>愛 臺>台 岛>島 东>東 丽>麗 云>雲 异>異 园>園
   临>臨 阁>閣 顺>順 穑>穡 达>達 滩>灘 韩>韓 国>國 归帰>歸 浅>淺 宫>宮 寿>壽 门>門 馆舘>館 桥>橋 乡郷>鄉 场>場 沟渓>溪 贤>賢 礼>禮 关関>關 观観>觀 实実>實 会>會
   仏>佛 图図>圖 书>書 楼>樓 湾>灣 湿>濕 号>號 来>來 双>雙 发発>發 铁鉄>鐵 动>動 区>區 庙>廟 义>義 兴>興 设>設 计>計 术芸>藝 战戦>戰 争>爭 纪>紀 军>軍 购>購
   树>樹 静>靜 汤>湯 车>車 驿駅>驛 码>碼 头>頭 鱼>魚 产>產 産>產 蚕>蠶 体>體 综総>綜 运>運 鸥鴎>鷗 狮>獅 鹭>鷺 县>縣 乌>烏 兰>蘭 庄>莊 历>歷 晋>晉 鸭>鴨
   与>與 内>內 传伝>傳 鲜>鮮 鸡鶏>雞 马>馬 灵霊>靈 灯>燈 扬>揚 缆>纜 滨>濱 线>線 胶>膠 险>險 剧>劇 蔵>藏 余>餘 万>萬 郁>鬱 仑>崙 镇>鎮 镜>鏡 旧>舊 艺>藝
   涂>塗 画>畫 赞>讚 沢泽>澤 华>華 兽>獸 儿児>兒 圣>聖 滝>瀑 团団>團 状>狀 节>節 带帯>帶 瀬>瀨 绝絶>絕 贯>貫 荣>榮 罗>羅 晓>曉 辉>輝 机>機 权>權 离>離 钟>鐘
   条>條 齐>齊 飞>飛 际>際 两>兩 长>長 陆>陸 边辺>邊 尽>盡 荫>蔭 环>環 垦>墾 处>處 学>學 宪>憲 层>層 顶>頂 馀>餘 远>遠 奥>奧 竞>競 现>現 货>貨 盘>盤
   记>記 骆>駱 亚亜>亞 维>維 岭>嶺 蓝>藍 无>無 渊>淵 游>遊 话>話 峯>峰`
    .split(/\s+/)
    .flatMap((pair) => {
      const [from, to] = pair.split(">");
      return [...from].filter((c) => c !== to).map((c) => [c, to] as const);
    }),
);

/** 띄어쓰기·괄호 읽기·가운뎃점·붙임표·대소문자를 무시하고, 히라가나는 가타카나로, 한자 변형은 한 글자로 모은다 */
export function foldName(s: string): string {
  return [...s.normalize("NFKC").replace(/[\s（）()・·\-‐–'’]/g, "").toLowerCase()]
    .map((c) => (c >= "\u3041" && c <= "\u3096" ? String.fromCharCode(c.charCodeAt(0) + 0x60) : (FOLD[c] ?? c)))
    .join("");
}

/** 외국어판 장소의 다른 이름·읽기 (검색에만 쓴다) */
const EXTRA_NAMES: Record<string, Partial<Record<ForeignLocale, string[]>>> = {
  busan: { en: ["Pusan"], ja: ["プサン"] },
  incheon: { ja: ["インチョン"] },
  gyeongju: { ja: ["キョンジュ"] },
  gangneung: { ja: ["カンヌン"] },
  sokcho: { ja: ["ソクチョ"] },
  jeonju: { ja: ["チョンジュ"] },
  daegu: { ja: ["テグ"] },
  yeosu: { ja: ["ヨス"] },
  "haeundae-beach": { ja: ["海雲台海水浴場", "ヘウンデ"], zh: ["海雲台"] },
  "gwangalli-beach": { en: ["Gwangan Bridge"], ja: ["広安里海水浴場", "クァンアルリ", "広安大橋"], zh: ["廣安大橋"] },
  "hyeopjae-beach": { ja: ["挟才海水浴場", "ヒョプチェ"] },
  seongsanpo: { en: ["Seongsan Sunrise Peak"], ja: ["ソンサンイルチュルボン"] },
  "jeonju-hanok-village": { ja: ["チョンジュ韓屋村"] },
  andong: { ja: ["アンドン"] },
  suwon: { ja: ["スウォン"] },
  "seoraksan-daecheongbong": { ja: ["雪岳山", "ソラクサン"], zh: ["雪岳山"] },
  hallasan: { ja: ["ハルラサン", "ハンラサン"] },
  "bukhansan-baegundae": { ja: ["プッカンサン", "ブッカンサン"] },
  "jirisan-cheonwangbong": { ja: ["チリサン"] },
  everland: { zh: ["Everland"] },
  "boseong-green-tea": { ja: ["ポソン緑茶畑"] },
  "damyang-juknokwon": { ja: ["竹緑苑", "タミャン"], zh: ["竹綠苑"] },
  "hamdeok-beach": { ja: ["咸徳海水浴場", "ハムドク"] },
  "jungmun-beach": { ja: ["中文海水浴場"], zh: ["中文海水浴場"] },
};

/** slug → 언어별 외국어 이름들 (괄호 안 읽기도 따로: "済州島（チェジュ）" → 済州島, チェジュ) */
const NAMES: Record<string, { lang: ForeignLocale; name: string; keys: string[] }[]> = Object.fromEntries(
  Object.entries(PLACE_TEXT).map(([slug, langs]) => [
    slug,
    (Object.entries(langs) as [ForeignLocale, { name: string }][]).map(([lang, t]) => ({
      lang,
      name: t.name,
      keys: [t.name, ...t.name.split(/[（）()]/).filter(Boolean), ...(EXTRA_NAMES[slug]?.[lang] ?? [])].map(foldName),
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
