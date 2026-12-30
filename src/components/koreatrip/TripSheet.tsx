"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { ForeignLocale } from "@/lib/i18n";
import { cityName, lastStart, lengthLabel, MAX_NIGHTS, MAX_STAYS, nightsLabel, nightsOf, setNights, tapDate, TRIP_CITIES, tripEnd, type KoreaTrip } from "@/lib/koreaTrip";
import { addDays, shortDate, weekday, weekdayName } from "@/lib/time";
import { KT } from "./text";

const pad = (n: number) => String(n).padStart(2, "0");
const moveMonth = (ym: string, by: number) => {
  const [y, m] = ym.split("-").map(Number);
  const i = y * 12 + m - 1 + by;
  return `${Math.floor(i / 12)}-${pad((i % 12) + 1)}`;
};
const monthTitle = (ym: string, l: ForeignLocale) => {
  const [y, m] = ym.split("-").map(Number);
  return l === "en" ? `${shortDate(`${ym}-01`, l).split(" ")[1]} ${y}` : `${y}年${m}月`;
};

/** 날짜와 묵을 도시 고르기 */
export function TripSheet({ today, locale: l, initial, onClose, onSubmit }: { today: string; locale: ForeignLocale; initial?: KoreaTrip; onClose: () => void; onSubmit: (t: KoreaTrip) => void }) {
  const t = KT[l];
  const [trip, setTrip] = useState<KoreaTrip>(initial ?? { from: addDays(today, 7), stays: [{ city: "seoul", nights: 3 }] });
  const [picking, setPicking] = useState<"from" | "to">("from");
  const [ym, setYm] = useState(trip.from.slice(0, 7));

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  const end = tripEnd(trip);
  const nights = nightsOf(trip.stays);
  const last = lastStart(today);
  const first = `${ym}-01`;
  const count = Number(addDays(`${moveMonth(ym, 1)}-01`, -1).slice(8));
  const left = Object.keys(TRIP_CITIES).filter((c) => !trip.stays.some((s) => s.city === c));

  return createPortal(
    <div className="sheet-bg" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="kt-title">
      <div className="sheet kt-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="plan-sheet-h">
          <h2 id="kt-title">{t.name}</h2>
          <button type="button" onClick={onClose} aria-label={t.close}>
            ✕
          </button>
        </div>
        <div className="kt-mo">
          <button type="button" aria-label={t.prev} disabled={ym <= today.slice(0, 7)} onClick={() => setYm(moveMonth(ym, -1))}>
            ‹
          </button>
          <b>{monthTitle(ym, l)}</b>
          <button type="button" aria-label={t.next} disabled={ym >= last.slice(0, 7)} onClick={() => setYm(moveMonth(ym, 1))}>
            ›
          </button>
        </div>
        <div className="kt-cal">
          {Array.from({ length: 7 }, (_, i) => (
            <i key={i}>{weekdayName(`2026-11-0${i + 1}`, l)}</i>
          ))}
          {Array.from({ length: weekday(first) }, (_, i) => (
            <span key={`b${i}`} />
          ))}
          {Array.from({ length: count }, (_, i) => {
            const d = addDays(first, i);
            const edge = d === trip.from || d === end;
            return (
              <button
                key={d}
                type="button"
                className={edge ? "e" : d > trip.from && d < end ? "s" : undefined}
                disabled={d < today || d > last}
                aria-pressed={edge}
                aria-label={shortDate(d, l)}
                onClick={() => {
                  const r = tapDate(trip, d, picking);
                  setTrip(r.trip);
                  setPicking(r.picking);
                }}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
        <h3>{t.cities}</h3>
        {trip.stays.map((s, i) => (
          <div className="kt-ct" key={s.city}>
            <b>{cityName(s.city, l)}</b>
            <div>
              <button type="button" aria-label={`${cityName(s.city, l)} ${t.less}`} disabled={trip.stays.length === 1 && s.nights === 1} onClick={() => setTrip({ ...trip, stays: setNights(trip.stays, i, s.nights - 1) })}>
                −
              </button>
              <span>{nightsLabel(s.nights, l)}</span>
              <button type="button" aria-label={`${cityName(s.city, l)} ${t.moreN}`} disabled={nights >= MAX_NIGHTS} onClick={() => setTrip({ ...trip, stays: setNights(trip.stays, i, s.nights + 1) })}>
                ＋
              </button>
            </div>
          </div>
        ))}
        {trip.stays.length < MAX_STAYS && nights < MAX_NIGHTS && (
          <div className="kt-ch">
            {left.map((c) => (
              <button key={c} type="button" onClick={() => setTrip({ ...trip, stays: [...trip.stays, { city: c, nights: 1 }] })}>
                ＋ {cityName(c, l)}
              </button>
            ))}
          </div>
        )}
        <button type="button" className="kt-go" onClick={() => onSubmit(trip)}>
          {t.see(lengthLabel(nights, l))}
        </button>
      </div>
    </div>,
    document.body,
  );
}
