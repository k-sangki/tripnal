import { tripStore } from "@/lib/savedTrips";

/** 저장한 산행. 등산홈(/hiking) 맨 위 "내 산행"에 보인다 */
export interface Hike {
  slug: string;
  name: string;
  /** YYYY-MM-DD (한국 날짜) */
  date: string;
}

const store = tripStore<Hike>("tripnal:hikes", (h) => h.date, /^\d{4}-\d{2}-\d{2}$/);
export const { upcoming: upcomingHikes, raw: hikesRaw, subscribe: subscribeHikes, same: sameHike, add: addHike, remove: removeHike } = store;
