"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useSyncExternalStore } from "react";
import { AD_SLOTS } from "@/lib/adSlots";
import { CAMP_REGIONS, inCampRegion, NIGHT_FILTERS, nightPasses, nightPenalty, nightSnow, nightTags, weekendNights, type NightFilter, type NightRow } from "@/lib/campNight";
import { CAMP_AREAS, CAMP_SPOTS, CAMP_TRAITS, campLine, campMatches, cityOf, closedSeason, inCampArea, searchCamps, type CampRow, type CampSpot, type CampTrait } from "@/lib/camps";
import { dayChip, type RankItem } from "@/lib/hubRank";
import { kstHourKey } from "@/lib/time";
import { FoldForecast } from "../hub/FoldForecast";
import { HubMap } from "../hub/HubMap";
import { HubSearch } from "../hub/HubSearch";
import { rankState } from "../hub/useHubDays";
import { useNearby } from "../hub/useNearby";
import { useToday } from "../hub/useToday";
import { ChipRow, RankLink, WeatherRank } from "../hub/WeatherRank";
import { TopAd } from "../TopAd";
import { MyStays } from "./MyStays";
import { useCampNights, useCamps } from "./useCamps";

const never = () => () => {};
/** 저녁 6시가 지나면 오늘 밤 대신 다음 밤부터 */
const useEvening = () =>
  useSyncExternalStore(
    never,
    () => Number(kstHourKey().slice(11, 13)) >= 18,
    () => false,
  );

const FIRST = 20;
const CITIES = 9;
/** 자료에 없는 칸은 rank 줄에서 비운다. tMax는 비·눈 이름을 가르는 데만 쓰인다 (isSnow: 1° 이하면 눈) */
const dayOf = (row: NightRow) => ({ code: row[0], rain: row[1], prob: row[2], gust: row[3], tMin: row[4], tMax: nightSnow(row) ? 0 : 9, wave: null });
const feelsOf = (row: NightRow | null) => (row?.[5] == null ? "" : `체감 ${row[5]}°`);

/** 캠핑장 줄 목록. 20곳씩 더 본다. hidden은 화면에 숨기고 문서에만 남기는 곳 */
function CampList({ list, hidden = [], line = campLine, rowOf, night }: { list: CampRow[]; hidden?: CampRow[]; line?: (c: CampRow) => string; rowOf: (c: CampRow, date: string) => NightRow | null; night: string }) {
  const [max, setMax] = useState(FIRST);
  return (
    <div className="hub-rank plain">
      <ol>
        {list.slice(0, max).map((c) => {
          const row = rowOf(c, night);
          const closed = closedSeason(c, night);
          const tags = [...(closed ? [`${closed}엔 쉼`] : []), ...(row ? nightTags(row) : [])];
          return (
            <li key={c.slug}>
              <RankLink item={{ slug: c.slug, name: c.name, region: line(c), day: row && dayOf(row) }} kind="camping_list" night href={`/weather/${c.slug}?night=${night}`} temp={feelsOf(row)} tags={tags} />
            </li>
          );
        })}
        {hidden.map((c) => (
          <li key={c.slug} hidden>
            <Link href={`/weather/${c.slug}`} prefetch={false}>
              {c.name} 날씨
            </Link>
          </li>
        ))}
      </ol>
      {list.length > max && (
        <button type="button" className="hub-more" onClick={() => setMax((m) => m + FIRST)}>
          더 보기 ({max}/{list.length.toLocaleString()}) ▾
        </button>
      )}
    </div>
  );
}

/** 캠핑 탭 홈(/camping, SK 2026-12-25 시안): 검색 → 내 캠핑 → 주말 밤 날씨 순위 → 지도 → 캠핑장 찾기 → 접어 둔 16일 예보 */
export function CampingHome({ own, title, serverToday }: { own: CampRow[]; title: string; serverToday: string }) {
  const router = useRouter();
  const today = useToday(serverToday);
  const evening = useEvening();
  const { camps, loading } = useCamps(own);
  const [text, setText] = useState("");
  const { near, locating, error, pick, locate, clear } = useNearby(camps);
  const found = useMemo(() => (text.trim() ? searchCamps(camps, text) : null), [text, camps]);

  const nights = useMemo(() => weekendNights(today, evening), [today, evening]);
  const [chosen, setNight] = useState<string | null>(null);
  const night = chosen && nights.includes(chosen) ? chosen : nights[0];
  const { state, data, rowOf } = useCampNights();

  /** 시·군마다 밤 날씨가 가장 나은 한 곳씩 (날씨가 거의 같은 이웃 캠핑장이 순위를 채우지 않게) */
  const ranked = useMemo(() => {
    const best = new Map<string, { item: RankItem; p: number }>();
    for (const c of camps) {
      const row = rowOf(c, night);
      if (!row || closedSeason(c, night)) continue;
      const p = nightPenalty(row);
      const was = best.get(c.region);
      if (!was || p < was.p) best.set(c.region, { item: { slug: c.slug, name: c.name, region: c.region, day: dayOf(row) }, p });
    }
    return [...best.values()].sort((a, b) => a.p - b.p || a.item.name.localeCompare(b.item.name, "ko")).map((x) => x.item);
  }, [camps, rowOf, night]);
  const bySlug = useMemo(() => new Map(camps.map((c) => [c.slug, c])), [camps]);
  const rowOfItem = (x: RankItem) => rowOf(bySlug.get(x.slug)!, night);

  const [area, setArea] = useState<string | null>(null);
  const [city, setCity] = useState<string | null>(null);
  const [allCities, setAllCities] = useState(false);
  const [spot, setSpot] = useState<CampSpot | null>(null);
  const [traits, setTraits] = useState<CampTrait[]>([]);
  const [filters, setFilters] = useState<NightFilter[]>([]);
  const toggle = <T,>(set: (f: (xs: T[]) => T[]) => void, x: T) => set((xs) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]));
  // 이슬점이 없는 예보면 이슬·서리 칩을 뺀다
  const chips = useMemo(() => (data && ![data.places, data.cells ?? {}].some((x) => Object.values(x).some((rows) => rows.some((r) => r?.[8] != null))) ? NIGHT_FILTERS.filter((f) => f.id !== "nodew") : NIGHT_FILTERS), [data]);

  /** 지역 말고 고른 조건에 맞는 곳 */
  const kept = useMemo(
    () =>
      camps.filter((c) => {
        if (!campMatches(c, spot, traits)) return false;
        if (!filters.length) return true;
        const row = rowOf(c, night);
        return !!row && filters.every((f) => nightPasses(row, f));
      }),
    [camps, spot, traits, filters, rowOf, night],
  );
  const inArea = useMemo(() => (area ? kept.filter((c) => inCampArea(c, area)) : kept), [kept, area]);
  /** 고른 지역의 시·군과 곳 수 (많은 순) */
  const cities = useMemo(() => {
    const n = new Map<string, number>();
    if (area) for (const c of inArea) n.set(cityOf(c), (n.get(cityOf(c)) ?? 0) + 1);
    return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ko"));
  }, [area, inArea]);
  const open = area != null || spot != null || traits.length > 0 || filters.length > 0;
  /** 밤 날씨가 나은 순. 날씨가 같으면 이름순 */
  const list = useMemo(() => {
    if (!open) return [];
    const p = (c: CampRow) => {
      const row = rowOf(c, night);
      return (row ? nightPenalty(row) : 999) + (closedSeason(c, night) ? 1000 : 0);
    };
    return inArea
      .filter((c) => !city || cityOf(c) === city)
      .map((c) => ({ c, p: p(c) }))
      .sort((a, b) => a.p - b.p || a.c.name.localeCompare(b.c.name, "ko"))
      .map((x) => x.c);
  }, [open, inArea, city, rowOf, night]);
  const shown = useMemo(() => new Set(list.map((c) => c.slug)), [list]);
  const nightChip = (d: string) => `${dayChip(d, today)}밤`;
  const listKey = [area, city, spot, traits, filters, night].join("|");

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
          <h2 className="card-title">검색 결과 {found.length.toLocaleString()}곳</h2>
          {found.length ? (
            <CampList key={text} list={found} line={(c) => c.region} rowOf={rowOf} night={night} />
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
          <CampList list={near.map((n) => n.place)} line={(c) => `${Math.round(near.find((n) => n.place.slug === c.slug)!.km)}km · ${campLine(c)}`} rowOf={rowOf} night={night} />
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
              regions={CAMP_REGIONS.map((r) => r.name)}
              inRegion={inCampRegion}
              items={ranked}
              state={rankState(state)}
              night
              href={(x) => `/weather/${x.slug}?night=${night}`}
              temp={(x) => feelsOf(rowOfItem(x))}
              tags={(x) => nightTags(rowOfItem(x)!)}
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
          {loading ? "전국" : `${camps.length.toLocaleString()}곳`} · 지역을 누르면 캠핑장이 나와요
        </p>
        <section className="card golf-filter hub-gap">
          <div className="tf-row">
            <h3>지역</h3>
            <nav className="tf-chips golf-regions wide" aria-label="지역">
              {CAMP_AREAS.map(({ name }) => (
                <button
                  key={name}
                  type="button"
                  className={area === name ? "on" : undefined}
                  aria-expanded={area === name}
                  aria-controls="camps"
                  onClick={() => {
                    setArea(area === name ? null : name);
                    setCity(null);
                    setAllCities(false);
                  }}
                >
                  {name} <small>{loading ? "" : kept.filter((c) => inCampArea(c, name)).length}</small>
                </button>
              ))}
            </nav>
          </div>
          {cities.length > 1 && (
            <div className="tf-row">
              <h3>{area} 시·군</h3>
              <nav className="tf-chips" aria-label="시·군">
                {cities.slice(0, allCities || cities.length <= CITIES + 1 ? undefined : CITIES).map(([name, n]) => (
                  <button key={name} type="button" className={city === name ? "on" : undefined} aria-pressed={city === name} onClick={() => setCity(city === name ? null : name)}>
                    {name} <small>{n}</small>
                  </button>
                ))}
                {!allCities && cities.length > CITIES + 1 && (
                  <button type="button" onClick={() => setAllCities(true)}>
                    {cities.length - CITIES}곳 더 ▾
                  </button>
                )}
              </nav>
            </div>
          )}
          <div className="tf-row">
            <h3>어떤 곳</h3>
            <nav className="tf-chips" aria-label="어떤 곳">
              {CAMP_SPOTS.map((s) => (
                <button key={s.id} type="button" className={spot === s.id ? "on" : undefined} aria-pressed={spot === s.id} onClick={() => setSpot(spot === s.id ? null : s.id)}>
                  {s.label}
                </button>
              ))}
              {CAMP_TRAITS.map((t) => (
                <button key={t.id} type="button" className={traits.includes(t.id) ? "on" : undefined} aria-pressed={traits.includes(t.id)} onClick={() => toggle(setTraits, t.id)}>
                  {t.label}
                </button>
              ))}
            </nav>
          </div>
          <div className="tf-row">
            <h3>{nightChip(night)} 날씨</h3>
            <nav className="tf-chips" aria-label={`${nightChip(night)} 날씨`}>
              {chips.map((f) => (
                <button key={f.id} type="button" title={f.hint} className={filters.includes(f.id) ? "on" : undefined} aria-pressed={filters.includes(f.id)} onClick={() => toggle(setFilters, f.id)}>
                  {f.label}
                </button>
              ))}
            </nav>
          </div>
          {open && (
            <p className="golf-count" aria-live="polite">
              {filters.length > 0 && !state ? "예보 불러오는 중…" : filters.length > 0 && state?.failed ? "예보를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요." : `조건에 맞는 캠핑장 ${list.length.toLocaleString()}곳`}
            </p>
          )}
        </section>
        {/* 지역이나 조건을 고르면 펼친다. 직접 고른 캠핑장 링크는 문서에 남긴다 */}
        <section id="camps" className="card hub-gap" hidden={!list.length}>
          <CampList key={listKey} list={list} hidden={own.filter((c) => !shown.has(c.slug))} rowOf={rowOf} night={night} />
        </section>
        {open && !loading && !list.length && (filters.length === 0 || data) && (
          <section className="card hub-gap">
            <p className="muted" style={{ margin: 0 }}>
              조건에 맞는 캠핑장이 없어요. 고른 칩을 하나 빼 보세요.
            </p>
          </section>
        )}
      </div>
      <FoldForecast leisure="camping" />
    </>
  );
}
