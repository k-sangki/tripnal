"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { AD_SLOTS } from "@/lib/adSlots";
import { matchScore } from "@/lib/fuzzy";
import { GOLF_WEATHER_FILTERS, passes, type GolfWeatherFilter } from "@/lib/golfDays";
import { rowDay } from "@/lib/hubDays";
import { dayChip, rankByWeather, weekendDays, type RankItem } from "@/lib/hubRank";
import { weekdayKo } from "@/lib/time";
import { MyPlaces } from "../MyPlaces";
import { TopAd } from "../TopAd";
import { FoldForecast } from "./FoldForecast";
import { HubMap } from "./HubMap";
import { HubSearch } from "./HubSearch";
import { useHubDays, rankState } from "./useHubDays";
import { useNearby } from "./useNearby";
import { useToday } from "./useToday";
import { ChipRow, WeatherRank } from "./WeatherRank";

export interface HikingRow {
  slug: string;
  name: string;
  /** "강원 속초시·인제군·양양군" */
  region: string;
  aliases?: string[];
  lat: number;
  lon: number;
  elevation?: number;
  /** 산림청 100대 명산 */
  top100?: boolean;
}

/** 산은 시·도 경계에 많다: "서울 강북구·경기 고양시"는 서울에도 경기에도 넣는다 */
const inRegion = (x: { region: string }, r: string) => x.region.split("·").some((s) => s.startsWith(r));

/** 기온 칩은 산마다 고도가 달라 뺀다 */
const FILTERS = GOLF_WEATHER_FILTERS.filter((f) => f.id !== "mild");

function HikingCards({ list, note, show }: { list: HikingRow[]; note?: (slug: string) => string | undefined; /** 거짓이면 링크는 문서에 두고 숨긴다 */ show?: (p: HikingRow) => boolean }) {
  return (
    <nav className="ov-grid">
      {list.map((p) => {
        const n = note?.(p.slug);
        return (
          <Link key={p.slug} href={`/weather/${p.slug}`} className="ov-card" title={`${p.name} 날씨`} hidden={show ? !show(p) : undefined}>
            <span className="ov-name">
              <b>{p.name}</b>
            </span>
            <span className="ov-country">
              {p.region.split("·")[0]}
              {p.elevation ? ` · ${p.elevation.toLocaleString()}m` : ""}
            </span>
            {n && <span className="golf-match">{n}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

/** 등산 탭 홈(/hiking, SK 2026-12-25 "골프탭과 같은 방식으로"): 검색 → 내 산 → 주말 날씨 순위 → 지도 → 산 목록 → 접어 둔 16일 예보 */
export function HikingHome({ mountains, regions, title, serverToday }: { mountains: HikingRow[]; regions: string[]; title: string; serverToday: string }) {
  const router = useRouter();
  const today = useToday(serverToday);
  const [text, setText] = useState("");
  const { near, locating, error, pick, locate, clear } = useNearby(mountains);
  const found = useMemo(() => {
    if (!text.trim()) return null;
    return mountains
      .map((c) => ({ c, s: matchScore(text, [c.name, c.region, ...(c.aliases ?? [])]) }))
      .filter((x) => x.s != null)
      .sort((a, b) => a.s! - b.s!)
      .map((x) => x.c);
  }, [text, mountains]);

  const days = useMemo(() => weekendDays(today), [today]);
  const [chosen, setDate] = useState<string | null>(null);
  const date = chosen ?? days[0];
  const state = useHubDays("hiking", days[0], days[days.length - 1]);
  const ranked = useMemo(() => {
    const i = state?.data?.dates.indexOf(date) ?? -1;
    const list: RankItem[] = [];
    for (const m of i < 0 ? [] : mountains) {
      const row = state!.data!.places[m.slug]?.[i];
      if (row) list.push({ slug: m.slug, name: m.name, region: m.region, day: rowDay(row) });
    }
    return rankByWeather(list, "hiking", "active");
  }, [state, mountains, date]);

  const [region, setRegion] = useState<string | null>(null);
  /** 켜면 100대 명산을 모두 펼치고, 지역·날씨 칩은 그 안에서 거른다 */
  const [only100, setOnly100] = useState(false);
  const [filters, setFilters] = useState<GolfWeatherFilter[]>([]);
  const toggle = (f: GolfWeatherFilter) => setFilters((xs) => (xs.includes(f) ? xs.filter((x) => x !== f) : [...xs, f]));
  /** 날씨 칩을 켰을 때 slug → 조건에 맞는 주말 요일 ("토·일") */
  const matches = useMemo(() => {
    const d = state?.data;
    if (!filters.length || !d) return null;
    const out: Record<string, string> = {};
    for (const m of mountains) {
      const ok = d.dates.filter((x, i) => days.includes(x) && d.places[m.slug]?.[i] && filters.every((f) => passes(d.places[m.slug][i]!, f)));
      if (ok.length) out[m.slug] = [...new Set(ok.map(weekdayKo))].join("·");
    }
    return out;
  }, [state, filters, mountains, days]);
  const fits = (m: HikingRow) => !matches || !!matches[m.slug];
  const keep = (m: HikingRow) => (!only100 || !!m.top100) && fits(m);
  const total = mountains.filter(keep).length;
  const show = (m: HikingRow) => (region ? inRegion(m, region) : only100) && keep(m);
  const empty = region ? !mountains.some(show) : !total;

  return (
    <>
      <HubSearch
        placeholder="산·지역 검색 (예: 설악산, 평창)"
        label="산 검색"
        value={text}
        onChange={setText}
        onEnter={() => found?.[0] && router.push(`/weather/${found[0].slug}`)}
        onLocate={locate}
        locating={locating}
        error={error}
      />
      {found && (
        <section className="card hub-gap">
          <h2 className="card-title">검색 결과 {found.length}곳</h2>
          {found.length ? (
            <HikingCards list={found} />
          ) : (
            <p className="muted" style={{ margin: 0 }}>
              찾는 산이 없어요. 다른 이름으로 찾거나 <Link href="/">메인에서 주소로 검색</Link>해 보세요.
            </p>
          )}
        </section>
      )}
      {near && !found && (
        <section className="card hub-gap">
          <div className="hub-head">
            <h2 className="card-title">가까운 산</h2>
            <button type="button" className="no-capture" onClick={clear}>
              닫기
            </button>
          </div>
          <HikingCards list={near.map((n) => n.place)} note={(s) => `${Math.round(near.find((n) => n.place.slug === s)!.km)}km`} />
        </section>
      )}
      <div hidden={!!found}>
        <div className="hub-gap">
          {/* 저장소에 담아 둔 산만. 산 페이지로 바로 간다 */}
          <MyPlaces today={today} only="hiking" onPick={(p) => router.push(`/?${new URLSearchParams({ lat: String(p.lat), lon: String(p.lon), name: p.name, act: "hiking" })}`)} />
          <WeatherRank title="주말 산 날씨 순위" kind="hiking" regions={regions} inRegion={inRegion} items={ranked} state={rankState(state)}>
            <ChipRow label="날짜" chips={days.map((d) => ({ id: d, label: dayChip(d, today) }))} value={date} onChange={setDate} />
          </WeatherRank>
          <TopAd slot={AD_SLOTS.mid} fixed={{ width: 320, height: 100 }} />
        </div>
        <div className="hub-gap">
          <HubMap
            label="이 근처 산 보기"
            onPick={(at) => {
              pick(at);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        </div>
        <h1 className="hub-h1">⛰️ {title}</h1>
        <p className="sub" style={{ margin: "4px 0 12px" }}>
          {mountains.length}곳 · 지역을 누르면 산이 나와요
        </p>
        <section className="card golf-filter hub-gap">
          <div className="tf-row">
            <div className="tf-chips">
              <button type="button" className={only100 ? "on" : undefined} aria-pressed={only100} title="산림청 선정 100대 명산" onClick={() => setOnly100((x) => !x)}>
                100대 명산 <small>{mountains.filter((m) => m.top100 && fits(m)).length}</small>
              </button>
            </div>
          </div>
          <div className="tf-row">
            <h3>지역</h3>
            <nav className="tf-chips golf-regions" aria-label="지역">
              {regions.map((r) => (
                <button key={r} type="button" className={region === r ? "on" : undefined} aria-expanded={region === r} aria-controls="mountains" onClick={() => setRegion(region === r ? null : r)}>
                  {r} <small>{mountains.filter((m) => inRegion(m, r) && keep(m)).length}</small>
                </button>
              ))}
            </nav>
          </div>
          <div className="tf-row">
            <h3>주말 날씨</h3>
            <nav className="tf-chips" aria-label="주말 날씨">
              {FILTERS.map((f) => (
                <button key={f.id} type="button" title={f.hint} className={filters.includes(f.id) ? "on" : undefined} onClick={() => toggle(f.id)}>
                  {f.label}
                </button>
              ))}
            </nav>
          </div>
          {filters.length > 0 && (
            <p className="golf-count" aria-live="polite">
              {!state ? "예보 불러오는 중…" : state.failed ? "예보를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요." : `조건에 맞는 산 ${total}곳`}
            </p>
          )}
        </section>
        {/* 100대 명산이나 지역을 골라야 펼친다. 나머지 링크도 문서에는 남긴다 */}
        <section id="mountains" className="card hub-gap" hidden={(!region && !only100) || empty}>
          <HikingCards list={mountains} show={show} note={matches ? (s) => (matches[s] ? `✓ ${matches[s]}` : undefined) : undefined} />
        </section>
        {matches && empty && (
          <section className="card hub-gap">
            <p className="muted" style={{ margin: 0 }}>
              {region ? `${region}에는 ` : ""}이번 주말 조건에 맞는 산이 없어요. 날씨 칩을 하나 빼 보세요.
            </p>
          </section>
        )}
      </div>
      <FoldForecast leisure="hiking" />
    </>
  );
}
