import { tripStore } from "@/lib/savedTrips";

/** 저장한 해외여행. 해외홈(/overseas) 맨 위 "내 여행"에 보인다 */
export interface SavedTrip {
  slug: string;
  name: string;
  /** YYYY-MM-DD */
  from: string;
  to: string;
}

const store = tripStore<SavedTrip>("tripnal:trips", (t) => `${t.from}~${t.to}`, /^\d{4}-\d{2}-\d{2}~\d{4}-\d{2}-\d{2}$/, (t) => t.to);
export const { upcoming: upcomingTrips, raw: tripsRaw, subscribe: subscribeTrips, same: sameTrip, add: addTrip, remove: removeTrip } = store;
