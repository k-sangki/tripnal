"use client";

/** 순위 줄 오른쪽의 비교 담기 단추 */
export function PickButton({ name, on, onClick }: { name: string; on: boolean; onClick: () => void }) {
  return (
    <button type="button" className="trip-add no-capture" aria-pressed={on} aria-label={`${name} 비교에 ${on ? "빼기" : "담기"}`} onClick={onClick}>
      <i>{on ? "✓" : "+"}</i>
    </button>
  );
}

/** 담은 곳 이름과 "N곳 비교하기" */
export function PickBar({ names, onCompare }: { names: string[]; onCompare: () => void }) {
  return (
    <div className="trip-bar no-capture">
      <span>{names.join(" · ")}</span>
      <button type="button" disabled={names.length < 2} onClick={onCompare}>
        {names.length < 2 ? "한 곳 더 담기" : `${names.length}곳 비교하기`}
      </button>
    </div>
  );
}
