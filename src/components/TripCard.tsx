import type { ReactNode } from "react";

/**
 * 장소 이름 바로 아래 티타임·1박·산행 칸 (SK 2026-12-31 "골프·캠핑·등산 모두 이렇게").
 * 날짜를 넣고 "보기"를 누르면 화면을 옮기지 않고 같은 카드 아래로 결과(children)가 이어진다.
 */
export function TripCard({ title, cap, picker, onClose, children }: { title: string; /** 캡처 칩 이름 */ cap: string; picker: ReactNode; onClose: () => void; /** 없으면 날짜 고르는 칸만 */ children?: ReactNode }) {
  const open = children != null;
  return (
    <section className={`card tee-card${open ? "" : " no-capture"}`} data-cap={open ? cap : undefined}>
      <div className="tee-head">
        <h2>{title}</h2>
        {open && (
          <button type="button" className="no-capture" onClick={onClose}>
            접기 ▴
          </button>
        )}
      </div>
      <div className="no-capture">{picker}</div>
      {open && <div className="tee-out">{children}</div>}
    </section>
  );
}

/** 펼친 결과의 첫머리: 언제, 덧붙일 말, 저장 단추, 한 줄 */
export function TripHead({ when, pill, line, saved, onSave }: { when: string; pill?: string; line: string; saved: boolean; onSave: () => void }) {
  return (
    <>
      <div className="tee-when">
        <b>{when}</b>
        {pill && <span>{pill}</span>}
        <button type="button" className="no-capture" aria-pressed={saved} onClick={onSave}>
          {saved ? "★ 저장됨" : "☆ 저장"}
        </button>
      </div>
      <p className="tee-line">{line}</p>
    </>
  );
}
