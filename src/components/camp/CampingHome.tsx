"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { AD_SLOTS } from "@/lib/adSlots";
import {
  CAMP_REGIONS,
  inCampRegion,
  NIGHT_FILTERS,
  nightPasses,
  nightPenalty,
  nightSnow,
  nightTags,
  weekendNights,
  type CampNightsData,
  type NightFilter,
  type NightRow,
} from "@/lib/campNight";
import { matchScore } from "@/lib/fuzzy";
import { dayChip, type RankItem } from "@/lib/hubRank";
import { addDays, kstHourKey, weekdayKo } from "@/lib/time";
import { FoldForecast } from "../hub/FoldForecast";
import { HubMap } from "../hub/HubMap";
import { HubSearch } from "../hub/HubSearch";
import { rankState } from "../hub/useHubDays";
import { useNearby } from "../hub/useNearby";
import { useToday } from "../hub/useToday";
import { ChipRow, WeatherRank } from "../hub/WeatherRank";
import { TopAd } from "../TopAd";
import { MyStays } from "./MyStays";

export interface CampRow {
  slug: string;
  name: string;
  /** "경기 가평군" */
  region: string;
  aliases?: string[];
  lat: number;
  lon: number;
  elevation?: number;
}

function useCampNights() {
  const [state, setState] = useState<{ data: CampNightsData | null; failed: boolean } | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/camp-nights")
      .then((r) => (r.ok ? (r.json() as Promise<CampNightsData>) : Promise.reject(r.status)))
      .then((data) => alive && setState({ data, failed: false }))
      .catch(() => alive && setState({ data: null, failed: true }));
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

const never = () => () => {};
/** 저녁 6시가 지나면 오늘 밤 대신 다음 밤부터 */
const useEvening = () =>
  useSyncExternalStore(
    never,
    () => Number(kstHourKey().slice(11, 13)) >= 18,
    () => false,
  );

function CampCards({ list, note, show }: { list: CampRow[]; note: (slug: string) => string | undefined; /** 거짓이면 링크는 문서에 두고 숨긴다 */ show?: (c: CampRow) => boolean }) {
  return (
    <nav className="ov-grid">
      {list.map((c) => {
        const n = note(c.slug);
        return (
          <Link key={c.slug} href={`/weather/${c.slug}`} className="ov-card" title={`${c.name} 날씨`} hidden={show ? !show(c) : undefined}>
            <span className="ov-name">
              <b>{c.name}</b>
            </span>
            <span className="ov-country">
              {c.region}
              {n ? ` · ${n}` : ""}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

/** 캠핑 탭 홈(/camping, SK 2026-12-25 시안): 검색 → 내 캠핑 → 주말 밤 날씨 순위 → 지도 → 캠핑장 목록 → 접어 둔 16일 예보 */
export function CampingHome({ camps, title, serverToday }: { camps: CampRow[]; title: string; serverToday: string }) {
  const router = useRouter();
  const today = useToday(serverToday);
  const evening = useEvening();
  const [text, setText] = useState("");
  const { near, locating, error, pick, locate, clear } = useNearby(camps);
  const found = useMemo(() => {
    if (!text.trim()) return null;
    return camps
      .map((c) => ({ c, s: matchScore(text, [c.name, c.region, ...(c.aliases ?? [])]) }))
      .filter((x) => x.s != null)
      .sort((a, b) => a.s! - b.s!)
      .map((x) => x.c);
  }, [text, camps]);

  const nights = useMemo(() => weekendNights(today, evening), [today, evening]);
  const [chosen, setNight] = useState<string | null>(null);
  const night = chosen && nights.includes(chosen) ? chosen : nights[0];
  const state = useCampNights();
  const data = state?.data;
  const rowOf = useMemo(() => {
    return (slug: string, date: string): NightRow | null => data?.places[slug]?.[data.dates.indexOf(date)] ?? null;
  }, [data]);

  const ranked = useMemo(() => {
    const list: { item: RankItem; p: number }[] = [];
    for (const c of camps) {
      const row = rowOf(c.slug, night);
      if (!row) continue;
      const [code, rain, prob, gust, tMin] = row;
      // tMax는 비·눈 이름을 가르는 데만 쓰인다 (isSnow: 1° 이하면 눈)
      list.push({ item: { slug: c.slug, name: c.name, region: c.region, day: { code, rain, prob, gust, tMin, tMax: nightSnow(row) ? 0 : 9, wave: null } }, p: nightPenalty(row) });
    }
    return list.sort((a, b) => a.p - b.p || a.item.name.localeCompare(b.item.name, "ko")).map((x) => x.item);
  }, [camps, rowOf, night]);

  const regions = useMemo(() => CAMP_REGIONS.map((r) => r.name).filter((r) => camps.some((c) => inCampRegion(c, r))), [camps]);
  const [region, setRegion] = useState<string | null>(null);
  const [filters, setFilters] = useState<NightFilter[]>([]);
  // 이슬점이 없는 예보면 이슬·서리 칩을 뺀다
  const chips = useMemo(() => (data && !Object.values(data.places).some((rows) => rows.some((r) => r?.[8] != null)) ? NIGHT_FILTERS.filter((f) => f.id !== "nodew") : NIGHT_FILTERS), [data]);
  const toggle = (f: NightFilter) => setFilters((xs) => (xs.includes(f) ? xs.filter((x) => x !== f) : [...xs, f]));
  /** 이번 주말 밤 (금·토. 토요일이면 그날만) */
  const weekend = useMemo(() => nights.filter((d) => d <= addDays(nights[0], 1)), [nights]);
  /** 날씨 칩을 켰을 때 slug → 조건에 맞는 밤 ("금·토밤") */
  const matches = useMemo(() => {
    if (!filters.length || !data) return null;
    const out: Record<string, string> = {};
    for (const c of camps) {
      const ok = weekend.filter((d) => {
        const row = rowOf(c.slug, d);
        return row && filters.every((f) => nightPasses(row, f));
      });
      if (ok.length) out[c.slug] = `✓ ${ok.map(weekdayKo).join("·")}밤`;
    }
    return out;
  }, [filters, data, camps, weekend, rowOf]);
  const keep = (c: CampRow) => !matches || !!matches[c.slug];
  const total = camps.filter(keep).length;
  // 캠핑장이 적어 날씨 칩만 켜도 바로 펼친다
  const open = region != null || matches != null;
  const show = (c: CampRow) => open && (!region || inCampRegion(c, region)) && keep(c);
  const empty = !camps.some(show);
  const feels = (slug: string) => {
    const f = rowOf(slug, night)?.[5];
    return f == null ? undefined : `밤 체감 ${f}°`;
  };
  const nightChip = (d: string) => `${dayChip(d, today)}밤`;

  return (
    <>
      <HubSearch
        placeholder="캠핑장·지역 검색 (예: 자라섬, 태안)"
        label="캠핑장 검색"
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
            <CampCards list={found} note={feels} />
          ) : (
            <p className="muted" style={{ margin: 0 }}>
              찾는 캠핑장이 아직 없어요. <Link href="/">메인에서 캠핑장 이름이나 주소로 검색</Link>하면 그곳 날씨를 볼 수 있어요.
            </p>
          )}
        </section>
      )}
      {near && !found && (
        <section className="card hub-gap">
          <div className="hub-head">
            <h2 className="card-title">가까운 캠핑장</h2>
            <button type="button" className="no-capture" onClick={clear}>
              닫기
            </button>
          </div>
          <CampCards list={near.map((n) => n.place)} note={(s) => `${Math.round(near.find((n) => n.place.slug === s)!.km)}km`} />
        </section>
      )}
      <div hidden={!!found}>
        <div className="hub-top">
          <div className="hub-a">
            <MyStays camps={camps} today={today} firstNight={nights[0]} />
          </div>
          <div className="hub-b">
            <WeatherRank
              title="주말 밤 캠핑장 날씨 순위"
              kind="camping"
              regions={regions}
              inRegion={inCampRegion}
              items={ranked}
              state={rankState(state)}
              night
              href={(x) => `/weather/${x.slug}?night=${night}`}
              temp={(x) => {
                const f = rowOf(x.slug, night)?.[5];
                return f == null ? "" : `체감 ${f}°`;
              }}
              tags={(x) => nightTags(rowOf(x.slug, night)!)}
            >
              <ChipRow label="밤" chips={nights.map((d) => ({ id: d, label: nightChip(d) }))} value={night} onChange={setNight} />
            </WeatherRank>
            <TopAd className="hub-ad" slot={AD_SLOTS.mid} fixed={{ width: 320, height: 100 }} />
          </div>
          <div className="hub-c">
            <HubMap
              label="이 근처 캠핑장 보기"
              onPick={(at) => {
                pick(at);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          </div>
        </div>
        <h1 className="hub-h1">🏕️ {title}</h1>
        <p className="sub" style={{ margin: "4px 0 12px" }}>
          {camps.length}곳 · 지역을 누르면 캠핑장이 나와요
        </p>
        <section className="card golf-filter hub-gap">
          <div className="tf-row">
            <h3>지역</h3>
            <nav className="tf-chips golf-regions wide" aria-label="지역">
              {regions.map((r) => (
                <button key={r} type="button" className={region === r ? "on" : undefined} aria-expanded={region === r} aria-controls="camps" onClick={() => setRegion(region === r ? null : r)}>
                  {r} <small>{camps.filter((c) => inCampRegion(c, r) && keep(c)).length}</small>
                </button>
              ))}
            </nav>
          </div>
          <div className="tf-row">
            <h3>주말 밤 날씨</h3>
            <nav className="tf-chips" aria-label="주말 밤 날씨">
              {chips.map((f) => (
                <button key={f.id} type="button" title={f.hint} className={filters.includes(f.id) ? "on" : undefined} onClick={() => toggle(f.id)}>
                  {f.label}
                </button>
              ))}
            </nav>
          </div>
          {filters.length > 0 && (
            <p className="golf-count" aria-live="polite">
              {!state ? "예보 불러오는 중…" : state.failed ? "예보를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요." : `조건에 맞는 캠핑장 ${total}곳`}
            </p>
          )}
        </section>
        {/* 지역이나 날씨를 고르면 펼친다. 나머지 링크도 문서에는 남긴다 */}
        <section id="camps" className="card hub-gap" hidden={!open || empty}>
          <CampCards list={camps} show={show} note={(s) => matches?.[s] ?? feels(s)} />
        </section>
        {matches && empty && (
          <section className="card hub-gap">
            <p className="muted" style={{ margin: 0 }}>
              {region ? `${region}에는 ` : ""}이번 주말 밤 조건에 맞는 캠핑장이 없어요. 날씨 칩을 하나 빼 보세요.
            </p>
          </section>
        )}
      </div>
      <FoldForecast leisure="camping" />
    </>
  );
}
