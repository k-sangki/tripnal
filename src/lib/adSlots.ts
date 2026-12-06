/**
 * 애드센스 광고 단위 ID. "use client" 파일(AdSlot.tsx)에 두면 서버 컴포넌트(가이드·해외 도시·월별 페이지)에서
 * 가져올 때 실제 값 대신 클라이언트 참조가 와서 slot이 비고 광고가 안 그려졌다. 그래서 일반 모듈로 분리한다.
 */
export const AD_SLOTS = {
  afterSummary: process.env.NEXT_PUBLIC_AD_SLOT_SUMMARY?.trim(),
  betweenDays: process.env.NEXT_PUBLIC_AD_SLOT_DAYS?.trim(),
  side: process.env.NEXT_PUBLIC_AD_SLOT_SIDE?.trim(),
  bottom: process.env.NEXT_PUBLIC_AD_SLOT_BOTTOM?.trim(),
};
