/**
 * 저장한 라운드(티타임). 로그인 없이 브라우저에만 둔다 (즐겨찾기 favorites.ts와 같은 방식).
 * 골프홈(/golf) 맨 위 "내 라운드"에 가까운 날부터 보이고, 지난 라운드는 다음 날 저절로 빠진다.
 */
export interface Round {
  slug: string;
  name: string;
  /** YYYY-MM-DDTHH:mm (한국 시간) */
  tee: string;
}

const KEY = "tripnal:rounds";
export const ROUND_MAX = 8;
export const ROUND_EVENT = "tripnal:rounds";

/** 저장소 글을 읽어 지난 것·깨진 것을 빼고 가까운 순으로 */
export function upcomingRounds(raw: string | null, today: string): Round[] {
  let list: unknown;
  try {
    list = JSON.parse(raw ?? "[]");
  } catch {
    return [];
  }
  if (!Array.isArray(list)) return [];
  return (list as Round[])
    .filter((r) => r && /^[a-z0-9-]+$/.test(r.slug) && typeof r.name === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(r.tee) && r.tee.slice(0, 10) >= today)
    .sort((a, b) => (a.tee < b.tee ? -1 : a.tee > b.tee ? 1 : 0));
}

/** 저장소에 있는 글 그대로 (useSyncExternalStore용: 바뀌지 않으면 같은 값) */
export function roundsRaw(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function subscribeRounds(cb: () => void) {
  window.addEventListener(ROUND_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(ROUND_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export const loadRounds = (today: string): Round[] => upcomingRounds(roundsRaw(), today);

function save(list: Round[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list.slice(0, ROUND_MAX)));
  } catch {
    // 저장이 막힌 브라우저(사생활 보호 모드)
  }
  window.dispatchEvent(new Event(ROUND_EVENT));
}

export const sameRound = (a: Round, b: Round) => a.slug === b.slug && a.tee === b.tee;

export function addRound(r: Round, today: string) {
  const list = loadRounds(today).filter((x) => !sameRound(x, r));
  // 꽉 차면 가장 먼 라운드를 뺀다 (방금 넣은 것은 남긴다)
  save([r, ...list.slice(0, ROUND_MAX - 1)]);
}

export function removeRound(r: Round, today: string) {
  save(loadRounds(today).filter((x) => !sameRound(x, r)));
}
