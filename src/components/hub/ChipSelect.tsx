"use client";

/** 칩처럼 보이는 고르기 상자. 보이는 글 위에 투명한 select를 얹는다 (글자가 16px보다 작은 select는 아이폰이 화면을 키운다) */
export function ChipSelect({ label, text, options, value, on = false, onChange }: { label: string; /** 칩에 보일 글 */ text: string; options: { id: string; label: string }[]; value: string; on?: boolean; onChange: (id: string) => void }) {
  return (
    <span className={`chip-select${on ? " on" : ""}`}>
      <span aria-hidden>{text} ▾</span>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </span>
  );
}
