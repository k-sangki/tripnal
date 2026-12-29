import { tripStore } from "@/lib/savedTrips";

/** 저장한 항구·해변. 물때 탭(/tide) "내 바다"에 늘 보이고, 갈 날짜가 있으면 그날까지 메인 "다가오는 일정"에도 보인다 */
export interface SavedSea {
  slug: string;
  name: string;
  /** 갈 날 YYYY-MM-DD (항구 화면에서 고른 날). 없으면 오늘 물때를 보여 준다 */
  date?: string;
}

const store = tripStore<SavedSea>(
  "tripnal:seas",
  (s) => s.date ?? "",
  /^(\d{4}-\d{2}-\d{2})?$/,
  () => "9999-12-31",
  (a, b) => a.slug === b.slug,
);
export const { raw: seasRaw, subscribe: subscribeSeas, same: sameSea, add: addSea, remove: removeSea } = store;

/** 지난 날짜는 지우고, 날짜가 있는 곳부터 가까운 순, 나머지는 이름 순으로 */
export function savedSeas(raw: string | null, today: string): SavedSea[] {
  return store
    .upcoming(raw, today)
    .map((s) => (s.date && s.date >= today ? s : { slug: s.slug, name: s.name }))
    .sort((a, b) => (a.date ?? "9").localeCompare(b.date ?? "9") || a.name.localeCompare(b.name, "ko"));
}
