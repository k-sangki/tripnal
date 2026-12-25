import { PLACES, type Place } from "@/lib/places";

/**
 * 산림청 선정 100대 명산 (2026-12-25 대조).
 * https://www.forest.go.kr/kfsweb/kfi/kfs/foreston/main/contents/FmmntSrch/selectFmmntSrchList.do?mntUnit=100
 * 산 목록에서 100대 명산이 아닌 곳만 적어 둔다. 이 산들은 검색과 장소 페이지에서는 그대로 나온다.
 */
const NOT_IN_100 = new Set([
  "gwangdeoksan", // 광덕산(천안·아산)
  "joryeongsan", // 조령산
  "cheonghwasan", // 청화산
  "chilbosan", // 칠보산(괴산)
  "bukaksan", // 백운산(함양)
]);

export const in100 = (p: Pick<Place, "slug" | "leisure">) => p.leisure === "hiking" && !NOT_IN_100.has(p.slug);

export const MOUNTAINS_100: Place[] = PLACES.filter(in100);
