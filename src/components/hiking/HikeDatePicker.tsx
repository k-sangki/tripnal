"use client";

import { useState } from "react";
import { MAX_DAYS } from "@/lib/period";
import { addDays, shortDate } from "@/lib/time";

/** 예보가 있는 날짜 16일 */
export const hikeOptions = (today: string) => Array.from({ length: MAX_DAYS }, (_, i) => addDays(today, i)).map((d) => ({ id: d, label: shortDate(d) }));

/** 산행 날짜 고르기 한 줄 */
export function HikeDatePicker({ today, initial, disabled, onSubmit }: { today: string; initial?: string; disabled?: boolean; onSubmit: (date: string) => void }) {
  const [picked, setDate] = useState<string | null>(null);
  const date = picked ?? initial ?? today;
  return (
    <form
      className="tee-row night-row"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(date);
      }}
    >
      <select aria-label="산행 날짜" value={date} onChange={(e) => setDate(e.target.value)}>
        {hikeOptions(today).map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
      <button type="submit" disabled={disabled}>
        보기
      </button>
    </form>
  );
}
