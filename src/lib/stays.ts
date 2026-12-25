import { tripStore } from "@/lib/savedTrips";

/** 저장한 캠핑(1박). 캠핑홈(/camping) 맨 위 "내 캠핑"에 보인다 */
export interface Stay {
  slug: string;
  name: string;
  /** 자는 날 YYYY-MM-DD (한국 날짜) */
  night: string;
}

const store = tripStore<Stay>("tripnal:stays", (s) => s.night, /^\d{4}-\d{2}-\d{2}$/);
export const { upcoming: upcomingStays, raw: staysRaw, subscribe: subscribeStays, same: sameStay, add: addStay, remove: removeStay } = store;
