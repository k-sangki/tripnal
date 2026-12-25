/** 현재 위치 아이콘: 조준점 모양, 가운데 민트 점 */
export function LocateIcon({ spinning }: { spinning: boolean }) {
  return (
    <svg className={`locate-ico${spinning ? " spin" : ""}`} width="24" height="24" viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" strokeWidth="2.4" />
      <path d="M12 1.8v3.4M12 18.8v3.4M1.8 12h3.4M18.8 12h3.4" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="12" cy="12" r="3" fill="var(--mint)" />
    </svg>
  );
}
