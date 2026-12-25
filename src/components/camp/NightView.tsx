"use client";

import { useMemo, useState } from "react";
import { campHeadline, campPacking, campReport, dewText, nightLabel, starText, wetSpan, type CampReport } from "@/lib/campNight";
import { addStay, removeStay, sameStay, type Stay } from "@/lib/stays";
import { dayAway, hm, type HalfWeather } from "@/lib/teeTime";
import { addDays, weekdayName } from "@/lib/time";
import { trackEvent } from "@/lib/track";
import { codeIcon } from "@/lib/weather/codes";
import type { DayForecast } from "@/lib/weather/types";
import { PackCard } from "../PackCard";
import { ShareCard, useToast } from "../ShareCard";
import { NightPicker } from "./NightPicker";
import { useStays } from "./useStays";

/** 캡처 창을 열 때 먼저 골라 둘 카드 이름 */
export const NIGHT_CAPS = ["1박 날씨", "설치·밤·철수 날씨", "밤새 체감온도", "텐트와 밤하늘", "챙길 것"];

const range = (a: number | null, b: number | null) => (a == null || b == null ? "-" : a === b ? `${a}°` : `${a}~${b}°`);

/** 설치·밤·철수를 세 칸으로 견주는 표 */
function Plan({ r }: { r: CampReport }) {
  const cols = [
    { icon: "⛺", name: "설치", when: `${weekdayName(r.night)} 15~18시`, w: r.setup },
    { icon: "🌙", name: "밤", when: "18~9시", w: r.dark },
    { icon: "🎒", name: "철수", when: `${weekdayName(addDays(r.night, 1))} 9~12시`, w: r.packup },
  ];
  const snow = cols.some((c) => c.w && wetSpan(c.w)) ? cols.filter((c) => c.w && wetSpan(c.w)).every((c) => c.w!.snow) : cols.every((c) => !c.w || c.w.snow);
  const rows: { label: string; cell: (w: HalfWeather) => string; tone?: (w: HalfWeather) => string | undefined }[] = [
    { label: "하늘", cell: (w) => codeIcon(w.code, w.isDay) },
    { label: "기온", cell: (w) => range(w.tMin, w.tMax) },
    { label: "체감", cell: (w) => range(w.feelsMin, w.feelsMax), tone: (w) => ((w.feelsMin ?? 0) <= -5 ? "cold" : (w.feelsMax ?? 0) >= 31 ? "hot" : undefined) },
    { label: snow ? "눈" : "비", cell: (w) => `${w.prob == null ? "-" : `${Math.round(w.prob)}%`}${w.rain >= 0.1 ? ` ${w.rain}mm` : ""}`, tone: (w) => (wetSpan(w) ? "cold" : undefined) },
    { label: "돌풍", cell: (w) => (w.gust == null ? "-" : `${w.gust}m/s`), tone: (w) => ((w.gust ?? 0) >= 10 ? "hot" : undefined) },
  ];
  return (
    <table className="nv-plan">
      <thead>
        <tr>
          <td />
          {cols.map((c) => (
            <th key={c.name} scope="col">
              <span aria-hidden>{c.icon}</span> {c.name}
              <small>{c.when}</small>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.label}>
            <th scope="row">{row.label}</th>
            {cols.map((c) => (
              <td key={c.name} className={c.w ? row.tone?.(c.w) : undefined}>
                {c.w ? row.cell(c.w) : "-"}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const W = 340;
const PLOT = 118;

/** 15시부터 다음 날 9시까지 체감온도 선과 돌풍 숫자 */
function NightChart({ r }: { r: CampReport }) {
  const p = r.points;
  const lo = Math.min(...p.map((x) => x.feels));
  const hi = Math.max(...p.map((x) => x.feels));
  const x = (at: number) => 24 + ((at - p[0].at) / (p[p.length - 1].at - p[0].at)) * (W - 48);
  // 하루 종일 비슷한 날 선이 들쭉날쭉해 보이지 않게 최소 6도 폭을 잡는다
  const y = (t: number) => 34 + ((hi - t) / Math.max(6, hi - lo)) * 50;
  const stop = (m: number | null) => (m == null ? 0 : Math.min(1, Math.max(0, x(m) / W)));
  const DAY = "#fdf1dc";
  const NIGHT = "#e4e8f5";
  return (
    <svg viewBox={`0 0 ${W} ${PLOT + 24}`} width="100%" className="nv-chart" role="img" aria-label={`체감온도 ${p.map((q) => `${q.label} ${q.feels}도`).join(", ")}`}>
      <defs>
        <linearGradient id="nv-sky">
          <stop offset={Math.max(0, stop(r.sunset) - 0.03)} stopColor={DAY} />
          <stop offset={stop(r.sunset) + 0.05} stopColor={NIGHT} />
          <stop offset={Math.max(0, stop(r.sunrise) - 0.05)} stopColor={NIGHT} />
          <stop offset={Math.min(1, stop(r.sunrise) + 0.03)} stopColor={DAY} />
        </linearGradient>
      </defs>
      <rect width={W} height={PLOT} rx="12" fill="url(#nv-sky)" />
      <polyline points={p.map((q) => `${x(q.at)},${y(q.feels)}`).join(" ")} fill="none" stroke="#1d6fd6" strokeWidth="2.5" strokeLinejoin="round" />
      {p.map((q) => {
        const low = q === r.coldest;
        return (
          <g key={q.at} textAnchor="middle">
            <circle cx={x(q.at)} cy={y(q.feels)} r={low ? 5 : 3.5} fill="#1d6fd6" />
            <text x={x(q.at)} y={y(q.feels) - 10} fontSize={low ? 14 : 12.5} fontWeight={low ? 800 : 600} fill="#12315c">
              {q.feels}°
            </text>
            <text x={x(q.at)} y={PLOT - 8} fontSize="12" fill="#4e5968">
              {q.label}
            </text>
            <text x={x(q.at)} y={PLOT + 18} fontSize="12.5" fontWeight="700" fill={(q.gust ?? 0) >= 10 ? "#d63c3c" : "#4e5968"}>
              {q.gust ?? "-"}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** 캠핑장 페이지의 1박 화면(?night=): 설치·밤·철수 날씨, 밤새 체감온도, 이슬·별, 챙길 것, 보내기 (SK 2026-12-25 시안) */
export function NightView({
  place,
  days,
  night,
  today,
  onNight,
  onCapture,
}: {
  place: { slug: string; name: string; lat: number; lon: number };
  days: DayForecast[];
  night: string;
  today: string;
  /** keep: 저장해 둔 캠핑의 날짜를 바꾸는 것이면 새 날짜도 저장한다 */
  onNight: (night: string, keep: boolean) => void;
  onCapture: () => void;
}) {
  const { slug, name, lat, lon } = place;
  const r = useMemo(() => campReport(days, night, lat, lon), [days, night, lat, lon]);
  const items = useMemo(() => campPacking(r), [r]);
  const stays = useStays(today);
  const me: Stay = { slug, name, night };
  const saved = stays.some((x) => sameStay(x, me));
  const [editing, setEditing] = useState(false);
  const [toast, setToast] = useToast();
  const dew = dewText(r);
  const stars = r.stars && starText(r.stars, hm);

  return (
    <>
      <section className="rd-hero" data-cap={NIGHT_CAPS[0]}>
        <div className="rd-top">
          <span>🏕️ 캠핑 날씨</span>
          <span>{dayAway(night, today)}</span>
        </div>
        <h1>{name}</h1>
        <p className="rd-tee">{nightLabel(night)}</p>
        <p className="rd-do">{campHeadline(r)}</p>
        <div className="rd-pills">
          <span className="on">설치 15시 · 철수 11시</span>
          <button type="button" className="no-capture" aria-expanded={editing} onClick={() => setEditing((x) => !x)}>
            날짜 바꾸기
          </button>
          <button
            type="button"
            className="no-capture"
            aria-pressed={saved}
            onClick={() => {
              if (saved) removeStay(me, today);
              else {
                addStay(me, today);
                trackEvent("night_save");
              }
              setToast(saved ? "내 캠핑에서 뺐어요" : "캠핑 탭 '내 캠핑'에 저장했어요");
            }}
          >
            {saved ? "★ 저장됨" : "☆ 저장"}
          </button>
        </div>
        {editing && (
          <div className="rd-edit no-capture">
            <NightPicker
              today={today}
              initial={night}
              onSubmit={(n) => {
                // 저장해 둔 캠핑의 날짜를 바꾸면 옛 날짜는 지운다
                if (saved) removeStay(me, today);
                setEditing(false);
                onNight(n, saved);
              }}
            />
          </div>
        )}
      </section>

      <section className="card" data-cap={NIGHT_CAPS[1]}>
        <h2 className="card-title">설치·밤·철수 날씨</h2>
        <Plan r={r} />
      </section>

      {r.points.length > 1 && (
        <section className="card" data-cap={NIGHT_CAPS[2]}>
          <h2 className="card-title">밤새 체감온도와 돌풍</h2>
          <NightChart r={r} />
          <p className="nv-key">위: 체감온도 · 아래: 돌풍 m/s</p>
        </section>
      )}

      {(dew || stars) && (
        <section className="card" data-cap={NIGHT_CAPS[3]}>
          <h2 className="card-title">텐트와 밤하늘</h2>
          <div className="nv-tiles">
            {dew && (
              <div>
                💧 {dew.label}
                <b>{dew.title}</b>
                {dew.note}
              </div>
            )}
            {stars && (
              <div>
                ✨ 별 보기
                <b>{stars.title}</b>
                {stars.note}
              </div>
            )}
          </div>
        </section>
      )}

      <PackCard items={items} cap={NIGHT_CAPS[4]} />
      <ShareCard title="같이 갈 사람에게 보내기" path={`/weather/${slug}?night=${night}`} kind="night" onCapture={onCapture} />
      {toast}
    </>
  );
}
