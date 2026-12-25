"use client";

import { useState } from "react";
import { nightLabel } from "@/lib/campNight";
import { MAX_DAYS } from "@/lib/period";
import { addDays } from "@/lib/time";

/** 자는 날 고르기 한 줄 (다음 날 예보까지 있는 날만) */
export function NightPicker({ today, initial, disabled, onSubmit }: { today: string; initial?: string; disabled?: boolean; onSubmit: (night: string) => void }) {
  const [picked, setNight] = useState<string | null>(null);
  const night = picked ?? initial ?? today;
  return (
    <form
      className="tee-row night-row"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(night);
      }}
    >
      <select aria-label="캠핑 날짜" value={night} onChange={(e) => setNight(e.target.value)}>
        {Array.from({ length: MAX_DAYS - 1 }, (_, i) => addDays(today, i)).map((d) => (
          <option key={d} value={d}>
            {nightLabel(d)}
          </option>
        ))}
      </select>
      <button type="submit" disabled={disabled}>
        보기
      </button>
    </form>
  );
}
