/**
 * 저장한 일정(골프 티타임·캠핑 날짜·해외여행). 로그인 없이 브라우저에만 둔다 (즐겨찾기 favorites.ts와 같은 방식).
 * 가까운 날부터 보이고, 지난 일정은 저절로 빠진다.
 */
export const TRIP_MAX = 8;

/** 일정 알림 설정 (planAlertsClient.ts). 켠 적이 없으면 그 코드를 받지 않는다 */
export const PLAN_ALERTS_KEY = "tripnal:plan-alerts";

function alertsOn() {
  try {
    return window.localStorage.getItem(PLAN_ALERTS_KEY) != null;
  } catch {
    return false;
  }
}

interface Trip {
  slug: string;
  name: string;
}

/** key: 저장소 이름이자 바뀜을 알리는 이벤트 이름, when: 정렬·구분에 쓰는 날짜 글("YYYY-MM-DD…"), shape: 그 글의 형식,
 *  last: 이 날이 지나면 목록에서 뺀다 (기본은 when의 날짜), same: 같은 일정인지 (기본은 곳과 날짜가 모두 같을 때) */
export function tripStore<T extends Trip>(
  key: string,
  when: (x: T) => string,
  shape: RegExp,
  last: (x: T) => string = (x) => when(x).slice(0, 10),
  same: (a: T, b: T) => boolean = (a, b) => a.slug === b.slug && when(a) === when(b),
) {
  /** 저장소 글을 읽어 지난 것·깨진 것을 빼고 가까운 순으로 */
  const upcoming = (raw: string | null, today: string): T[] => {
    let list: unknown;
    try {
      list = JSON.parse(raw ?? "[]");
    } catch {
      return [];
    }
    if (!Array.isArray(list)) return [];
    return (list as T[])
      .filter((x) => x && /^[a-z0-9-]+$/.test(x.slug) && typeof x.name === "string" && shape.test(when(x)) && last(x) >= today)
      .sort((a, b) => (when(a) < when(b) ? -1 : when(a) > when(b) ? 1 : 0));
  };

  /** 저장소에 있는 글 그대로 (useSyncExternalStore용: 바뀌지 않으면 같은 값) */
  const raw = (): string | null => {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  };

  const subscribe = (cb: () => void) => {
    window.addEventListener(key, cb);
    window.addEventListener("storage", cb);
    return () => {
      window.removeEventListener(key, cb);
      window.removeEventListener("storage", cb);
    };
  };

  const save = (list: T[]) => {
    try {
      window.localStorage.setItem(key, JSON.stringify(list.slice(0, TRIP_MAX)));
    } catch {
      // 저장이 막힌 브라우저(사생활 보호 모드)
    }
    window.dispatchEvent(new Event(key));
    // 일정 알림을 켜 두었으면 바뀐 일정을 서버에도 알린다
    if (alertsOn()) void import("@/lib/planAlertsClient").then((m) => m.syncPlanAlerts());
  };

  const others = (x: T, today: string) => upcoming(raw(), today).filter((y) => !same(x, y));

  return {
    upcoming,
    raw,
    subscribe,
    same,
    /** 꽉 차면 가장 먼 일정을 뺀다 (방금 넣은 것은 남긴다) */
    add: (x: T, today: string) => save([x, ...others(x, today).slice(0, TRIP_MAX - 1)]),
    remove: (x: T, today: string) => save(others(x, today)),
  };
}
