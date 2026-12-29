"use client";

import { useState } from "react";
import { muldae } from "@/lib/muldae";
import { tideCurve } from "@/lib/seaDays";
import { addSea, removeSea } from "@/lib/seas";
import { shortDate } from "@/lib/time";
import { trackEvent } from "@/lib/track";
import type { DayForecast, Slot } from "@/lib/weather/types";
import { useSeas } from "./useSeas";

const W = 340;
const LEFT = 10;
const TOP = 42;
const BOTTOM = 102;
const x = (h: number) => LEFT + (h / 24) * (W - LEFT * 2);
const hour = (t: string | null, or: number) => (t ? Number(t.slice(0, 2)) + Number(t.slice(3)) / 60 : or);

/** 항구 화면의 물때 곡선: 고른 기간 첫날의 만조·간조와 낮 시간대 파도·돌풍·체감 (SK 2026-12-29 시안) */
export function TideCard({ days, from, today, station, port }: { days: DayForecast[]; /** 고른 기간의 첫날 */ from: string; today: string; station?: string; /** 저장할 수 있는 항구 페이지일 때 */ port: { slug: string; name: string } | null }) {
  const [date, setDate] = useState(from);
  const seas = useSeas(today);
  const i = days.findIndex((d) => d.date === date);
  const day = days[i];
  const curve = tideCurve(days, date);
  if (!day || !curve) return null;
  const next = days[i + 1]?.tides.length ? days[i + 1].date : null;
  const saved = !!port && seas.some((s) => s.slug === port.slug && (s.date ?? today) === date);

  const levels = curve.events.map((e) => e.level);
  const [lo, hi] = [Math.min(...levels, curve.levelAt(0), curve.levelAt(24)), Math.max(...levels, curve.levelAt(0), curve.levelAt(24))];
  const y = (v: number) => BOTTOM - ((v - lo) / (hi - lo || 1)) * (BOTTOM - TOP);
  const line = Array.from({ length: 97 }, (_, k) => `${x(k / 4).toFixed(1)},${y(curve.levelAt(k / 4)).toFixed(1)}`).join(" ");
  const walk = day.slots.filter((s) => s.hour >= 6 && s.hour < 18);
  const row = (label: string, cell: (s: Slot) => string) => (
    <tr>
      <th scope="row">{label}</th>
      {walk.map((s) => (
        <td key={s.hour}>
          <b>{cell(s)}</b>
        </td>
      ))}
    </tr>
  );

  return (
    <section className="card tide-card o-tide">
      <div className="hub-head">
        <h2 className="card-title">
          {shortDate(date)} 물때 · {muldae(date)}
        </h2>
        {station && <small>{station} 관측소</small>}
      </div>
      <svg viewBox={`0 0 ${W} 150`} role="img" aria-label={curve.events.map((e) => `${e.type === "high" ? "만조" : "간조"} ${e.time}`).join(", ")}>
        {/* 해 뜨기 전과 진 뒤 */}
        <rect className="dark" x={x(0)} y={14} width={x(hour(day.sunrise, 7)) - x(0)} height={112} />
        <rect className="dark" x={x(hour(day.sunset, 18))} y={14} width={x(24) - x(hour(day.sunset, 18))} height={112} />
        <polygon points={`${x(0)},126 ${line} ${x(24)},126`} />
        <polyline points={line} />
        {curve.events.map((e) => (
          <g key={e.time} className={e.type === "high" ? "hi" : "lo"}>
            <circle cx={x(e.at)} cy={y(e.level)} r={4} />
            <text x={Math.min(Math.max(x(e.at), 26), W - 26)} y={y(e.level) + (e.type === "high" ? -10 : 18)} textAnchor="middle">
              {e.time}
            </text>
          </g>
        ))}
        {[0, 6, 12, 18, 24].map((h) => (
          <text key={h} className="axis" x={x(h)} y={144} textAnchor={h === 0 ? "start" : h === 24 ? "end" : "middle"}>
            {h}시
          </text>
        ))}
      </svg>
      <table className="hk-hours">
        <thead>
          <tr>
            <td />
            {walk.map((s) => (
              <th key={s.hour} scope="col">
                {String(s.hour).padStart(2, "0")}~{String(s.hour + 3).padStart(2, "0")}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {walk.some((s) => s.wave != null) && row("파도", (s) => (s.wave == null ? "-" : `${s.wave.toFixed(1)}m`))}
          {row("돌풍", (s) => (s.gust == null ? "-" : `${Math.round(s.gust)}m/s`))}
          {row("체감", (s) => (s.feels == null ? "-" : `${Math.round(s.feels)}°`))}
        </tbody>
      </table>
      <div className="rd-share no-capture">
        {port && (
          <button
            type="button"
            aria-pressed={saved}
            onClick={() => {
              const sea = { ...port, date };
              if (saved) return removeSea(sea, today);
              addSea(sea, today);
              trackEvent("sea_save", { from: "place" });
            }}
          >
            {saved ? "★ 내 바다에 저장됨" : "☆ 내 바다에 저장"}
          </button>
        )}
        {date > from && (
          <button type="button" className="back" aria-label={`${shortDate(days[i - 1].date)} 물때`} onClick={() => setDate(days[i - 1].date)}>
            ‹
          </button>
        )}
        {next && (
          <button type="button" onClick={() => setDate(next)}>
            {shortDate(next)} 물때 ›
          </button>
        )}
      </div>
    </section>
  );
}
