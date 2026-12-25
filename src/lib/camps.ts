import CAMP_IDS from "@/data/camp-ids.json";
import { matchScore } from "@/lib/fuzzy";

/**
 * 고캠핑 공개 자료(한국관광공사)로 넓힌 전국 캠핑장 목록 (SK 2026-12-25).
 * collector/gocamping.py가 R2 camping/에 올리고, 목록은 /api/camps로 받는다.
 * 새로 들어온 곳의 주소는 /weather/camp-{고캠핑 번호}이고 검색엔진·사이트맵에는 넣지 않는다.
 * 직접 고른 캠핑장(src/lib/places.ts)은 예전 주소를 그대로 쓴다 (camp-ids.json: 주소 → 고캠핑 번호).
 */
export interface CampRow {
  slug: string;
  name: string;
  /** "경기 가평군" */
  region: string;
  aliases?: string[];
  lat: number;
  lon: number;
  elevation?: number;
  /** FLAG 비트 합. 고캠핑 자료에 없는 곳은 없음 */
  flags?: number;
}

/** collector/gocamping.py flags()와 순서가 같다 */
export const FLAG = {
  sea: 1 << 0,
  valley: 1 << 1,
  water: 1 << 2,
  forest: 1 << 3,
  city: 1 << 4,
  tent: 1 << 5,
  auto: 1 << 6,
  glamp: 1 << 7,
  caravan: 1 << 8,
  pet: 1 << 9,
  smallPet: 1 << 10,
  winter: 1 << 11,
  public: 1 << 12,
  power: 1 << 13,
  /** 봄에 쉰다고 적힌 곳. 여름·가을·겨울은 이어지는 세 비트 */
  closedSpring: 1 << 14,
} as const;

const has = (c: CampRow, bits: number) => ((c.flags ?? 0) & bits) !== 0;

/** 그날이 든 계절에 쉰다고 적힌 곳이면 그 계절 이름, 아니면 null */
export function closedSeason(c: CampRow, date: string): string | null {
  const season = Math.floor(((Number(date.slice(5, 7)) + 9) % 12) / 3);
  return has(c, FLAG.closedSpring << season) ? ["봄", "여름", "가을", "겨울"][season] : null;
}

/** 캠핑장 목록의 지역 칩 */
export const CAMP_AREAS: { name: string; sido: string[] }[] = [
  { name: "경기", sido: ["경기"] },
  { name: "서울·인천", sido: ["서울", "인천"] },
  { name: "강원", sido: ["강원"] },
  { name: "충북", sido: ["충북"] },
  { name: "충남·대전", sido: ["충남", "대전", "세종"] },
  { name: "전북", sido: ["전북"] },
  { name: "전남·광주", sido: ["전남", "광주"] },
  { name: "경북·대구", sido: ["경북", "대구"] },
  { name: "경남·부산", sido: ["경남", "부산", "울산"] },
  { name: "제주", sido: ["제주"] },
];
export const inCampArea = (c: { region: string }, area: string) => !!CAMP_AREAS.find((a) => a.name === area)?.sido.includes(c.region.split(" ")[0]);
/** "경기 가평군" → "가평군", "세종" → "세종" */
export const cityOf = (c: { region: string }) => c.region.split(" ").slice(1).join(" ") || c.region;

export type CampSpot = "sea" | "valley" | "water" | "forest";
export const CAMP_SPOTS: { id: CampSpot; label: string; word: string }[] = [
  { id: "sea", label: "🌊 바다·섬", word: "바다" },
  { id: "valley", label: "💦 계곡", word: "계곡" },
  { id: "water", label: "🏞️ 강·호수", word: "강·호수" },
  { id: "forest", label: "🌲 산·숲", word: "숲" },
];
export type CampTrait = "auto" | "stay" | "pet" | "winter" | "public";
export const CAMP_TRAITS: { id: CampTrait; label: string; bits: number }[] = [
  { id: "auto", label: "🚗 오토캠핑", bits: FLAG.auto },
  { id: "stay", label: "🏕️ 글램핑·카라반", bits: FLAG.glamp | FLAG.caravan },
  { id: "pet", label: "🐶 반려견", bits: FLAG.pet },
  { id: "winter", label: "❄️ 겨울 운영", bits: FLAG.winter },
  { id: "public", label: "🏛️ 국·공립", bits: FLAG.public },
];
export const campMatches = (c: CampRow, spot: CampSpot | null, traits: CampTrait[]) =>
  (!spot || has(c, FLAG[spot])) && traits.every((t) => has(c, CAMP_TRAITS.find((x) => x.id === t)!.bits));

/** 목록 둘째 줄: "가평군 · 계곡·숲 · 반려견" */
export function campLine(c: CampRow): string {
  const spots = CAMP_SPOTS.filter((s) => has(c, FLAG[s.id])).map((s) => s.word);
  return [cityOf(c), spots.slice(0, 2).join("·"), has(c, FLAG.pet) && (has(c, FLAG.smallPet) ? "소형견" : "반려견")].filter(Boolean).join(" · ");
}

/** /api/camps 응답: [고캠핑 번호, 이름, 지역, 위도, 경도, 표시 비트] */
export type CampTuple = [number, string, string, number, number, number];
export interface CampList {
  generated: string;
  camps: CampTuple[];
}

/** 캠핑장 시설 정보. 자료에 없는 칸은 빠져 있다 */
export interface CampDetail {
  addr?: string;
  tel?: string;
  home?: string;
  book?: string;
  bookBy?: string[];
  kinds?: string[];
  /** 일반·자동차·글램핑·카라반·개인 카라반 자리 수 */
  sites?: number[];
  ground?: string[];
  toilet?: number;
  shower?: number;
  sink?: number;
  fire?: string;
  has?: string[];
  near?: string[];
  rent?: string[];
  pet?: string;
  season?: string[];
  days?: string;
  intro?: string;
  /** 고캠핑에서 마지막으로 고친 날 */
  at?: string;
}

export const DETAIL_SHARDS = 64;

const ID_OF = CAMP_IDS as Record<string, number>;
const SLUG_OF = new Map(Object.entries(ID_OF).map(([slug, id]) => [id, slug]));

/** 주소에서 고캠핑 번호. 고캠핑에 없는 곳이면 null */
export function campId(slug: string): number | null {
  const m = /^camp-(\d{1,9})$/.exec(slug);
  return m ? Number(m[1]) : (ID_OF[slug] ?? null);
}

export const campSlug = (id: number) => SLUG_OF.get(id) ?? `camp-${id}`;

/** 직접 고른 캠핑장에 고캠핑 목록을 더한다. 같은 곳은 우리 이름·좌표를 쓰고 표시만 붙인다 */
export function mergeCamps(own: CampRow[], list: CampTuple[]): CampRow[] {
  const mine = new Map(own.map((c) => [c.slug, { ...c }]));
  const more: CampRow[] = [];
  for (const [id, name, region, lat, lon, flags] of list) {
    const slug = campSlug(id);
    const same = mine.get(slug);
    if (same) {
      same.flags = flags;
      if (same.name !== name) same.aliases = [...(same.aliases ?? []), name];
    } else more.push({ slug, name, region, lat, lon, flags });
  }
  return [...mine.values(), ...more];
}

/** 밤 날씨를 같이 쓰는 0.05° 칸 (collector/camp_nights.py cell_key와 같다) */
export const cellKey = (lat: number, lon: number) => `${Math.floor(lat * 20 + 0.5)}_${Math.floor(lon * 20 + 0.5)}`;

/** 이름·지역으로 찾기. 글자가 그대로 든 곳이 있으면 그곳만, 없으면 비슷한 이름까지 */
export function searchCamps(camps: CampRow[], text: string): CampRow[] {
  const q = text.replace(/\s/g, "").toLowerCase();
  if (!q) return [];
  const names = (c: CampRow) => [c.name, c.region, ...(c.aliases ?? [])];
  const at = (c: CampRow) => Math.min(...names(c).map((n) => n.replace(/\s/g, "").toLowerCase().indexOf(q)).map((i) => (i < 0 ? Infinity : i)));
  const score = (c: CampRow) => matchScore(text, names(c));
  const exact = camps.map((c) => ({ c, s: at(c) })).filter((x) => x.s < Infinity);
  const hits = exact.length ? exact : camps.flatMap((c) => ((s) => (s == null ? [] : [{ c, s }]))(score(c)));
  return hits.sort((a, b) => a.s - b.s).map((x) => x.c);
}

/** 긴 소개 글은 앞 문장 몇 개만 */
export function shortIntro(text: string, max = 180): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const end = Math.max(cut.lastIndexOf(". "), cut.endsWith(".") ? max - 1 : -1);
  return end > 40 ? cut.slice(0, end + 1) : `${cut.trimEnd()}…`;
}
