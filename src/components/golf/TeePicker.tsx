"use client";

import { useState } from "react";
import { MAX_DAYS } from "@/lib/period";
import { hm, teeParam, toMin, type Tee } from "@/lib/teeTime";
import { addDays, weekdayKo } from "@/lib/time";

const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))} ${weekdayKo(d)}`;

/** 티오프 날짜·시각 고르기 한 줄. 누르면 "YYYY-MM-DDTHH:mm"을 돌려준다 */
export function TeePicker({
  today,
  initial,
  initialDate,
  disabled,
  onSubmit,
}: {
  today: string;
  initial?: Tee | null;
  initialDate?: string;
  disabled?: boolean;
  onSubmit: (tee: string) => void;
}) {
  const [date, setDate] = useState(initial?.date ?? initialDate ?? today);
  const [time, setTime] = useState(initial ? hm(initial.min) : "08:00");
  const min = toMin(time);
  return (
    <form
      className="tee-row"
      onSubmit={(e) => {
        e.preventDefault();
        if (min != null) onSubmit(teeParam({ date, min }));
      }}
    >
      <select aria-label="티오프 날짜" value={date} onChange={(e) => setDate(e.target.value)}>
        {Array.from({ length: MAX_DAYS }, (_, i) => addDays(today, i)).map((d) => (
          <option key={d} value={d}>
            {md(d)}
          </option>
        ))}
      </select>
      <input type="time" aria-label="티오프 시각" value={time} required onChange={(e) => setTime(e.target.value)} />
      <button type="submit" disabled={disabled || min == null}>
        보기
      </button>
    </form>
  );
}
