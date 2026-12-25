"use client";

import { useState } from "react";
import { lastTripDay, MAX_TRIP_DAYS, parseTrip, type TripDates } from "@/lib/trip";
import { addDays } from "@/lib/time";

/** 가는 날·오는 날 고르기 */
export function TripDatePicker({ today, initial, disabled, onSubmit }: { today: string; initial: TripDates; disabled?: boolean; onSubmit: (t: TripDates) => void }) {
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const trip = parseTrip(from, to, today);
  const last = lastTripDay(today);
  const longest = from && addDays(from, MAX_TRIP_DAYS - 1);
  return (
    <form
      className="tee-row trip-row"
      onSubmit={(e) => {
        e.preventDefault();
        if (trip) onSubmit(trip);
      }}
    >
      <label>
        <span>가는 날</span>
        <input
          type="date"
          value={from}
          min={today}
          max={last}
          required
          onChange={(e) => {
            const d = e.target.value;
            setFrom(d);
            // 가는 날을 오는 날 뒤로 옮기면 오는 날도 따라간다
            if (d && (to < d || to > addDays(d, MAX_TRIP_DAYS - 1))) setTo(addDays(d, 2) > last ? last : addDays(d, 2));
          }}
        />
      </label>
      <label>
        <span>오는 날</span>
        <input type="date" value={to} min={from || today} max={longest && longest < last ? longest : last} required onChange={(e) => setTo(e.target.value)} />
      </label>
      <button type="submit" disabled={disabled || !trip}>
        보기
      </button>
    </form>
  );
}
