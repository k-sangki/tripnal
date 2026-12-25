import CAMP_IDS from "@/data/camp-ids.json";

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
} as const;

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
