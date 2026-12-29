import { SPOT_REGIONS, SPOTS, type Spot } from "@/data/spots-i18n";
import { foldName } from "@/lib/foreignSearch";
import type { PlaceResult } from "@/lib/geo";
import { isForeignLocale, type ForeignLocale, type Locale } from "@/lib/i18n";
import { guessLeisure } from "@/lib/leisure";

/**
 * 외국어 이름으로 관광지 찾기 (景福宮·ミョンドン·Hongdae). 2026-12-29 SK.
 * 카카오 검색은 한자·가나를 못 알아듣고 영어 이름은 엉뚱한 곳을 먼저 보여 줘서, 이름표(spots-i18n)로 한글 검색어를 찾아 대신 검색한다.
 */
const LANGS: ForeignLocale[] = ["en", "ja", "zh"];
const KEYS = SPOTS.map((spot) => ({ spot, keys: [...new Set(LANGS.flatMap((l) => spot[l]).map(foldName))] }));

/** 0 = 이름이 똑같음, 1 = 그 말로 시작, 2 = 들어 있음, -1 = 아님 */
function score(keys: string[], t: string): number {
  if (keys.includes(t)) return 0;
  // 한 글자(山)나 로마자 두 글자(se)로는 너무 많이 걸린다
  if (t.length < (/^[a-z0-9]+$/.test(t) ? 3 : 2)) return -1;
  if (keys.some((k) => k.startsWith(t))) return 1;
  return keys.some((k) => k.includes(t)) ? 2 : -1;
}

export interface SpotHit {
  spot: Spot;
  exact: boolean;
}

/** 검색어와 이름이 맞는 관광지 (똑같은 이름 → 시작하는 이름 → 들어 있는 이름). 카카오를 한 곳마다 부르므로 2곳까지 */
export function spotMatches(term: string, max = 2): SpotHit[] {
  const t = foldName(term);
  if (!t || /[가-힣]/.test(t)) return [];
  return KEYS.map(({ spot, keys }) => ({ spot, s: score(keys, t) }))
    .filter((x) => x.s >= 0)
    .sort((a, b) => a.s - b.s)
    .slice(0, max)
    .map(({ spot, s }) => ({ spot, exact: s === 0 }));
}

/** 화면에 보일 이름: 그 언어 이름과 한글을 같이 (景福宮（경복궁）). 한국어 화면은 한글만 */
export function spotName(spot: Spot, locale: Locale): string {
  if (!isForeignLocale(locale)) return spot.ko;
  const name = spot[locale][0];
  if (name === spot.ko) return name;
  return locale === "en" ? `${name} (${spot.ko})` : `${name}（${spot.ko}）`;
}

const flat = (s: string) => s.replace(/\s/g, "");

/** 한글 검색어로 받은 카카오 결과에서 그 관광지를 고른다: 지역이 맞는 것 중 이름이 같은 곳, 없으면 첫 번째 */
export function pickSpot(spot: Spot, results: PlaceResult[], locale: Locale): (PlaceResult & { act: string }) | null {
  const region = SPOT_REGIONS[spot.region];
  const near = results.filter((r) => region.ko.some((k) => r.address?.startsWith(k)));
  const hit = near.find((r) => flat(r.name) === flat(spot.ko)) ?? near.find((r) => flat(r.name) === flat(spot.query)) ?? near[0];
  if (!hit) return null;
  return {
    name: spotName(spot, locale),
    address: isForeignLocale(locale) ? region[locale] : hit.address,
    lat: hit.lat,
    lon: hit.lon,
    act: guessLeisure(spot.ko),
  };
}
