/** 슬로건. 트립날C는 로고(tripnalc)와 짝을 이루는 말장난이라 로고 옆·캡처에 쓴다 */
export const SLOGAN = "놀러 갈 땐, 트립날씨";
export const SLOGAN_C = "놀러 갈 땐, 트립날C";

/** 외국어 화면의 슬로건 (로고 옆·캡처) */
export const SLOGAN_FOREIGN = {
  en: "Before you go, TripNalc",
  ja: "おでかけ前に、トリップ天気",
  zh: "出門玩之前，先看旅遊天氣",
} as const;

/** 한국어 홈 검색 제목 (SK 2026-12-14 직접 정한 문구: 브랜드를 앞에 두고 "16일"도 쓰는 홈만의 예외) */
export const HOME_TITLE = "트립날씨 - 여행 날씨·옷차림, 월별, 3시간별 최대 16일";

/** 사이트 설명 최대 글자 수 (네이버 서치어드바이저 "80자 이내" 경고, 2026-12-23) */
export const DESCRIPTION_MAX = 80;

/** 한국어 기본 사이트 설명 (80자 이내) */
export const HOME_DESCRIPTION = "놀러 갈 땐, 트립날씨. 캠핑·등산·낚시·여행지 날씨와 옷차림, 월별 날씨, 3시간 간격 예보를 한눈에.";

/**
 * 홈 설명: 이번 주말 1등 장소를 넣되 80자를 넘으면 뒤쪽 장소부터 뺀다.
 * 하나만 넣어도 넘으면 기본 설명.
 */
export function homeDescription(w: { range: string; items: string[] } | null): string {
  if (!w) return HOME_DESCRIPTION;
  for (let n = w.items.length; n > 0; n--) {
    const d = `놀러 갈 땐, 트립날씨. 이번 주말(${w.range}) 날씨 1등은 ${w.items.slice(0, n).join("·")}! 3시간 간격 예보·옷차림까지.`;
    if (d.length <= DESCRIPTION_MAX) return d;
  }
  return HOME_DESCRIPTION;
}
