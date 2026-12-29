/**
 * 애드센스 광고 단위 ID. "use client" 파일(AdSlot.tsx)에 두면 서버 컴포넌트(가이드·해외 도시·월별 페이지)에서
 * 가져올 때 실제 값 대신 클라이언트 참조가 와서 slot이 비고 광고가 안 그려졌다. 그래서 일반 모듈로 분리한다.
 */
export const AD_SLOTS = {
  afterSummary: process.env.NEXT_PUBLIC_AD_SLOT_SUMMARY?.trim(),
  betweenDays: process.env.NEXT_PUBLIC_AD_SLOT_DAYS?.trim(),
  side: process.env.NEXT_PUBLIC_AD_SLOT_SIDE?.trim(),
  bottom: process.env.NEXT_PUBLIC_AD_SLOT_BOTTOM?.trim(),
  /** 모바일 장소 카드 아래 낮은 가로 배너. 따로 만든 광고 단위가 없으면 요약 광고 단위를 같이 쓴다 */
  top: process.env.NEXT_PUBLIC_AD_SLOT_TOP?.trim() || process.env.NEXT_PUBLIC_AD_SLOT_SUMMARY?.trim(),
  /**
   * 모바일 날짜 선택과 예보 사이 100px 배너 (2026-12-17). 아래 예보 광고(요약 광고 단위)와 같은 단위를 쓰면
   * 애드센스가 먼저 채운 100px 크기를 아래 광고에도 적용해 둘 다 100px로 줄었다 → 장소 페이지에서 안 쓰는 BOTTOM 단위를 쓴다.
   */
  /* 반응형 단위에 349×100 같은 비표준 크기를 요청하니 아이폰에서 unfilled → 고정 320×100 단위(SK 12/17 생성) */
  mid: "9830473039",
};

/**
 * 저장한 일정을 여는 링크에 붙인다: 다시 찾아온 사람이 자기 일정을 열 때는 전면 광고(비네트)를 띄우지 않는다 (2026-12-29 SK).
 * 애드센스 공식 방법: https://support.google.com/adsense/answer/17016693
 */
export const NO_FULL_AD = { "data-google-vignette": "false" } as const;
