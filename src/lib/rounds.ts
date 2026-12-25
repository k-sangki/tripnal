import { tripStore } from "@/lib/savedTrips";

/** 저장한 라운드(티타임). 골프홈(/golf) 맨 위 "내 라운드"에 보인다 */
export interface Round {
  slug: string;
  name: string;
  /** YYYY-MM-DDTHH:mm (한국 시간) */
  tee: string;
}

const store = tripStore<Round>("tripnal:rounds", (r) => r.tee, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
export const { upcoming: upcomingRounds, raw: roundsRaw, subscribe: subscribeRounds, same: sameRound, add: addRound, remove: removeRound } = store;
