"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { GOLF_WEATHER_FILTERS, matchCourse, type GolfDaysData, type GolfMatch, type GolfPartPick, type GolfWeatherFilter } from "@/lib/golfDays";
import { clampPeriod, type Period } from "@/lib/period";
import { shortDate, weekdayKo } from "@/lib/time";
import { PeriodPicker } from "./PeriodPicker";

export interface GolfRow {
  slug: string;
  name: string;
  /** "경기 용인시" */
  region: string;
  aliases?: string[];
  lat: number;
  lon: number;
  elevation?: number;
}

export interface GolfRegionRow {
  slug: string;
  short: string;
  name: string;
  courses: GolfRow[];
}

/** 시·도를 뺀 시·군·구 ("경기 용인시" → "용인시") */
const city = (region: string) => region.split(" ").slice(1).join(" ") || region;

/** 조건에 맞는 날·부 한 줄 ("토 1·2부 · 일 2부"). 기간이 일주일을 넘으면 날짜로 */
function matchText(ms: GolfMatch[], longPeriod: boolean): string {
  const day = (d: string) => (longPeriod ? shortDate(d) : weekdayKo(d));
  const parts = (ps: number[]) => (ps.length === 3 ? "종일" : `${ps.map((p) => p + 1).join("·")}부`);
  const head = ms.slice(0, 2).map((m) => `${day(m.date)} ${parts(m.parts)}`);
  return ms.length > 2 ? `${head.join(" · ")} 외 ${ms.length - 2}일` : head.join(" · ");
}

export function GolfCards({
  courses,
  matches,
  longPeriod = false,
  km,
}: {
  courses: Pick<GolfRow, "slug" | "name" | "region">[];
  matches?: Record<string, GolfMatch[]>;
  longPeriod?: boolean;
  /** slug → 거리(km) */
  km?: Record<string, number>;
}) {
  return (
    <nav className="ov-grid">
      {courses.map((c) => (
        <Link key={c.slug} href={`/weather/${c.slug}`} className="ov-card" title={`${c.name} 날씨`}>
          <span className="ov-name">
            <b>{c.name}</b>
          </span>
          <span className="ov-country">
            {city(c.region)}
            {km?.[c.slug] == null ? "" : ` · ${Math.round(km[c.slug])}km`}
          </span>
          {matches?.[c.slug]?.length ? <span className="golf-match">✓ {matchText(matches[c.slug], longPeriod)}</span> : null}
        </Link>
      ))}
    </nav>
  );
}

const PART_CHIPS: { id: GolfPartPick; label: string }[] = [
  { id: null, label: "아무 때나" },
  { id: 0, label: "1부 아침" },
  { id: 1, label: "2부 낮" },
  { id: 2, label: "3부 야간" },
];

/** 고른 기간의 골프장별 1·2·3부 요약. 날씨 필터를 처음 켤 때부터 받는다 */
export function useGolfDays(period: Period, enabled: boolean) {
  const [state, setState] = useState<{ key: string; data: GolfDaysData | null; failed: boolean } | null>(null);
  const key = `${period.from}_${period.to}`;
  useEffect(() => {
    if (!enabled || state?.key === key) return;
    let alive = true;
    fetch(`/api/golf-days?from=${period.from}&to=${period.to}`)
      .then((r) => (r.ok ? (r.json() as Promise<GolfDaysData>) : Promise.reject(r.status)))
      .then((data) => alive && setState({ key, data, failed: false }))
      .catch(() => alive && setState({ key, data: null, failed: true }));
    return () => {
      alive = false;
    };
  }, [enabled, key, period.from, period.to, state?.key]);
  return state?.key === key ? state : null;
}

/**
 * 전국 골프장 보기(/golf): 처음엔 지역 칩(이름·골프장 수)만 보이고, 누른 지역의 골프장만 펼친다.
 * 안 고른 지역의 링크도 문서에는 남긴다(hidden). 날씨 칩을 켜면 칩의 숫자가 조건에 맞는 골프장 수로 바뀐다
 */
export function GolfFinder({ regions, today }: { regions: GolfRegionRow[]; today: string }) {
  const [pick, setPick] = useState<string | null>(null);
  const [filters, setFilters] = useState<GolfWeatherFilter[]>([]);
  const [part, setPart] = useState<GolfPartPick>(null);
  const [chosen, setPeriod] = useState<Period | null>(null);
  const period = useMemo(() => chosen ?? clampPeriod(null, null, today), [chosen, today]);
  const [picking, setPicking] = useState(false);
  const weatherOn = filters.length > 0;
  const golfDays = useGolfDays(period, weatherOn);
  const all = useMemo(() => regions.flatMap((r) => r.courses), [regions]);
  /** 날씨 필터를 켰고 자료가 왔으면 slug → 맞는 날·부 */
  const matches = useMemo(() => {
    if (!weatherOn || !golfDays?.data) return null;
    const d = golfDays.data;
    const out: Record<string, GolfMatch[]> = {};
    for (const c of all) out[c.slug] = matchCourse(d.courses[c.slug], d.dates, filters, part) ?? [];
    return out;
  }, [weatherOn, golfDays, all, filters, part]);
  const longPeriod = period.to > period.from && Date.parse(period.to) - Date.parse(period.from) > 6 * 86400e3;
  const keep = (c: GolfRow) => !matches || matches[c.slug]?.length > 0;
  const rows = regions.map((r) => ({ ...r, list: r.courses.filter(keep) }));
  const total = rows.reduce((a, r) => a + r.list.length, 0);
  const picked = rows.find((r) => r.slug === pick);
  const toggle = (f: GolfWeatherFilter) => setFilters((xs) => (xs.includes(f) ? xs.filter((x) => x !== f) : [...xs, f]));
  const periodText = period.from === period.to ? shortDate(period.from) : `${shortDate(period.from)}~${shortDate(period.to)}`;

  return (
    <>
      <section className="card golf-filter" style={{ marginTop: 12 }}>
        <div className="tf-row">
          <h3>지역</h3>
          <nav className="tf-chips golf-regions" aria-label="지역">
            {rows.map((r) => (
              <button
                key={r.slug}
                type="button"
                className={pick === r.slug ? "on" : undefined}
                aria-expanded={pick === r.slug}
                aria-controls={r.slug}
                onClick={() => setPick(pick === r.slug ? null : r.slug)}
              >
                {r.short} <small>{r.list.length}</small>
              </button>
            ))}
          </nav>
        </div>
        <div className="tf-row">
          <h3 className="golf-weather-head">
            <span>
              날씨 <span className="golf-period">{periodText} 예보</span>
            </span>
            <button type="button" className="golf-repick" aria-expanded={picking} onClick={() => setPicking((x) => !x)}>
              {picking ? "날짜 접기 ▴" : "다른 날짜 ▾"}
            </button>
          </h3>
          {picking && (
            <div className="golf-period-pick">
              <PeriodPicker value={period} today={today} onChange={setPeriod} />
            </div>
          )}
          <nav className="tf-chips" aria-label="날씨">
            {GOLF_WEATHER_FILTERS.map((f) => (
              <button key={f.id} type="button" title={f.hint} className={filters.includes(f.id) ? "on" : undefined} onClick={() => toggle(f.id)}>
                {f.label}
              </button>
            ))}
          </nav>
        </div>
        {weatherOn && (
          <div className="tf-row">
            <h3>시간대</h3>
            <nav className="tf-chips" aria-label="시간대">
              {PART_CHIPS.map((p) => (
                <button key={p.label} type="button" className={part === p.id ? "on" : undefined} onClick={() => setPart(p.id)}>
                  {p.label}
                </button>
              ))}
            </nav>
          </div>
        )}
        {weatherOn && (
          <p className="golf-count" aria-live="polite">
            {!golfDays
              ? "예보 불러오는 중…"
              : golfDays.failed
                ? "예보를 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요."
                : `조건에 맞는 골프장 ${total}곳`}
          </p>
        )}
      </section>
      {rows.map((r) => (
        <section key={r.slug} id={r.slug} className="card" style={{ marginTop: 12 }} hidden={r.slug !== pick || !r.list.length}>
          <h2 className="card-title">
            <Link href={`/golf/${r.slug}`}>{r.name} 골프장 날씨</Link>{" "}
            <span className="muted">{matches ? `${r.list.length}/${r.courses.length}곳` : `${r.courses.length}곳`}</span>
          </h2>
          <GolfCards courses={r.list} matches={matches ?? undefined} longPeriod={longPeriod} />
        </section>
      ))}
      {matches && (picked ? !picked.list.length : !total) && (
        <section className="card" style={{ marginTop: 12 }}>
          <p className="muted" style={{ margin: 0 }}>
            {picked ? `${picked.short}에는 ` : ""}이 기간에 조건에 맞는 골프장이 없어요. 날씨 칩을 하나 빼거나 날짜를 바꿔 보세요.
          </p>
        </section>
      )}
    </>
  );
}
