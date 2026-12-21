"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { matchScore } from "@/lib/fuzzy";
import { GOLF_WEATHER_FILTERS, matchCourse, type GolfDaysData, type GolfMatch, type GolfPartPick, type GolfWeatherFilter } from "@/lib/golfDays";
import { clampPeriod, type Period } from "@/lib/period";
import { kstDate, shortDate, weekdayKo } from "@/lib/time";

export interface GolfRow {
  slug: string;
  name: string;
  /** "경기 용인시" */
  region: string;
  aliases?: string[];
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

export function GolfCards({ courses, matches, longPeriod = false }: { courses: GolfRow[]; matches?: Record<string, GolfMatch[]>; longPeriod?: boolean }) {
  return (
    <nav className="ov-grid">
      {courses.map((c) => (
        <Link key={c.slug} href={`/weather/${c.slug}`} className="ov-card" title={`${c.name} 날씨`}>
          <span className="ov-name">
            <b>{c.name}</b>
          </span>
          <span className="ov-country">{city(c.region)}</span>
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

/** 위 예보 화면에서 고른 기간 (WeatherApp이 window.__tripnalPeriod에 두고 tripnal:period로 알려 준다) */
const subscribePeriod = (cb: () => void) => {
  window.addEventListener("tripnal:period", cb);
  return () => window.removeEventListener("tripnal:period", cb);
};
const periodSnapshot = () => (window as unknown as { __tripnalPeriod?: Period }).__tripnalPeriod ?? null;

function useSelectedPeriod(): Period {
  const picked = useSyncExternalStore(subscribePeriod, periodSnapshot, () => null);
  const fallback = useMemo(() => clampPeriod(null, null, kstDate()), []);
  return picked ?? fallback;
}

/** 고른 기간의 골프장별 1·2·3부 요약. 날씨 필터를 처음 켤 때부터 받는다 */
function useGolfDays(period: Period, enabled: boolean) {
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

/** 전국 골프장 보기(/golf): 맨 위 이름·지역 검색, 시·도 칩과 날씨 칩(위에서 고른 기간 예보)으로 거르고, 시·도별 카드 격자 */
export function GolfFinder({ regions }: { regions: GolfRegionRow[] }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [pick, setPick] = useState<string | null>(null);
  const [filters, setFilters] = useState<GolfWeatherFilter[]>([]);
  const [part, setPart] = useState<GolfPartPick>(null);
  const period = useSelectedPeriod();
  const weatherOn = filters.length > 0;
  const golfDays = useGolfDays(period, weatherOn);
  const all = useMemo(() => regions.flatMap((r) => r.courses), [regions]);
  const found = useMemo(() => {
    if (!text.trim()) return null;
    return all
      .map((c) => ({ c, s: matchScore(text, [c.name, c.region, ...(c.aliases ?? [])]) }))
      .filter((x) => x.s != null)
      .sort((a, b) => a.s! - b.s!)
      .map((x) => x.c);
  }, [text, all]);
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
  const shown = (pick ? regions.filter((r) => r.slug === pick) : regions)
    .map((r) => ({ ...r, list: r.courses.filter(keep) }))
    .filter((r) => r.list.length);
  const total = shown.reduce((a, r) => a + r.list.length, 0);
  const toggle = (f: GolfWeatherFilter) => setFilters((xs) => (xs.includes(f) ? xs.filter((x) => x !== f) : [...xs, f]));
  const periodText = period.from === period.to ? shortDate(period.from) : `${shortDate(period.from)}~${shortDate(period.to)}`;

  return (
    <>
      <input
        className="search-input ov-search"
        type="search"
        inputMode="search"
        placeholder="골프장·지역 검색 (예: 남서울, 용인, 제주)"
        aria-label="골프장 검색"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && found?.[0]) router.push(`/weather/${found[0].slug}`);
        }}
      />

      {found ? (
        <section className="card" style={{ marginTop: 12 }}>
          <h2 className="card-title">검색 결과 {found.length}곳</h2>
          {found.length ? (
            <GolfCards courses={found} />
          ) : (
            <p className="muted" style={{ margin: 0 }}>
              찾는 골프장이 없어요. 다른 이름이나 지역으로 검색해 보세요.
            </p>
          )}
        </section>
      ) : (
        <>
          <section className="card golf-filter" style={{ marginTop: 12 }}>
            <div className="tf-row">
              <h3>지역</h3>
              <nav className="tf-chips golf-regions" aria-label="지역">
                <button type="button" className={pick ? undefined : "on"} onClick={() => setPick(null)}>
                  전체 {all.length}
                </button>
                {regions.map((r) => (
                  <button key={r.slug} type="button" className={pick === r.slug ? "on" : undefined} onClick={() => setPick(pick === r.slug ? null : r.slug)}>
                    {r.short} {r.courses.length}
                  </button>
                ))}
              </nav>
            </div>
            <div className="tf-row">
              <h3 className="golf-weather-head">
                <span>
                  날씨 <span className="golf-period">{periodText} 예보</span>
                </span>
                <button
                  type="button"
                  className="golf-repick"
                  onClick={() => document.getElementById("period-pick")?.scrollIntoView({ behavior: "smooth", block: "start" })}
                >
                  다른 날짜 보기 ↑
                </button>
              </h3>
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
          {shown.map((r) => (
            <section key={r.slug} id={r.slug} className="card" style={{ marginTop: 12 }}>
              <h2 className="card-title">
                <Link href={`/golf/${r.slug}`}>{r.name} 골프장 날씨</Link>{" "}
                <span className="muted">{matches ? `${r.list.length}/${r.courses.length}곳` : `${r.courses.length}곳`}</span>
              </h2>
              <GolfCards courses={r.list} matches={matches ?? undefined} longPeriod={longPeriod} />
            </section>
          ))}
          {matches && !total && (
            <section className="card" style={{ marginTop: 12 }}>
              <p className="muted" style={{ margin: 0 }}>
                이 기간엔 조건에 맞는 골프장이 없어요. 날씨 칩을 하나 빼거나 위에서 기간을 바꿔 보세요.
              </p>
            </section>
          )}
        </>
      )}
    </>
  );
}
