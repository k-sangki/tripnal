"use client";

import { useEffect, useRef, useState } from "react";
import type { PlaceResult } from "@/lib/geo";
import type { Place } from "@/lib/places";
import type { Destination } from "@/lib/overseas";
import { loadSdk, sdkSearch } from "@/lib/kakaoSdk";
import { guessLeisure } from "@/lib/leisure";
import { useRouter } from "next/navigation";
import { foreignMatch, romanName } from "@/lib/foreignSearch";
import type { SpotHit } from "@/lib/spotSearch";
import { placeText } from "@/data/places-i18n";
import { isForeignLocale, type Locale } from "@/lib/i18n";
import { markPicked } from "./WelcomePopup";
import { LocateIcon } from "./LocateIcon";
import { useLocale, useT } from "./LocaleContext";

/** 검색 결과 한 줄. href가 있으면 해외 여행지(또는 외국어 이름으로 찾은 장소의 외국어판)라 그 페이지로 이동한다 */
export type SearchItem = PlaceResult & { href?: string; lang?: string; elevation?: number; act?: string };

let sdkBroken = false;

/** 카카오 SDK로 브라우저에서 바로 찾고, 안 되면(도메인 미등록 등) 서버 검색으로 대신한다 */
async function searchRemote(term: string, signal: AbortSignal): Promise<PlaceResult[]> {
  if (!sdkBroken) {
    try {
      // SDK가 막혀 응답이 없을 때 오래 기다리지 않게 3초까지만
      return await Promise.race([sdkSearch(term), new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), 3000))]);
    } catch {
      sdkBroken = true;
    }
  }
  const res = await fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error);
  return json.results;
}

const norm = (s: string) => s.replace(/\s+/g, "").toLowerCase();

/**
 * 우리 장소 목록에서 이름·별칭·지역이 검색어를 포함하는 곳 (이름이 검색어로 시작하면 앞으로).
 * 영어·일본어·중국어 이름(외국어판 있는 곳)과 로마자 이름(slug)으로도 찾는다.
 * 한국어 화면: 외국어 이름으로 찾으면 그 언어 페이지로 보낸다(href).
 * 외국어 화면(locale): 그 자리에서 고르고, 이름은 그 언어 이름(없으면 로마자 · 한글)으로 보여준다.
 */
export function localMatches(places: Place[], term: string, locale: Locale = "ko"): SearchItem[] {
  const t = norm(term);
  if (!t) return [];
  const latin = /^[a-z0-9' -]+$/i.test(term.trim());
  return places
    .map((p) => {
      const name = norm(p.name);
      let score = name.startsWith(t) ? 0 : name.includes(t) ? 1 : (p.aliases ?? []).some((a) => norm(a).includes(t)) ? 2 : norm(p.region).includes(t) ? 3 : -1;
      const f = score < 0 ? foreignMatch(p.slug, term, typeof navigator === "undefined" ? "" : navigator.language) : null;
      if (f) score = f.starts ? 0 : 1;
      // 로마자 이름 (jarasum-autocamp → "jarasum") — 외국어판이 없는 곳도 영문으로 찾게
      if (score < 0 && latin && t.length >= 3) {
        const slug = p.slug.replace(/-/g, "");
        score = slug.startsWith(t) ? 1 : slug.includes(t) ? 2 : -1;
      }
      return { p, score, f };
    })
    .filter((x) => x.score >= 0)
    .sort((a, b) => a.score - b.score)
    .slice(0, 4)
    .map(({ p, f }): SearchItem => {
      if (isForeignLocale(locale)) {
        const tx = placeText(p.slug, locale);
        // 외국어 이름만으로는 지도·택시에서 쓰기 어려워 한글 이름을 같이 보인다 (2026-12-29 SK)
        return { name: tx?.name ?? `${romanName(p.slug)} · ${p.name}`, address: tx ? `${tx.region} · ${p.name}` : p.region, lat: p.lat, lon: p.lon, elevation: p.elevation, act: p.leisure };
      }
      return f
        ? { name: f.name, address: `${p.name} · ${p.region}`, lat: p.lat, lon: p.lon, href: f.href, lang: f.label }
        : { name: p.name, address: p.region, lat: p.lat, lon: p.lon, elevation: p.elevation, act: p.leisure };
    });
}

/**
 * 해외 여행지(/overseas) 중 이름·영문 이름·별칭·나라가 검색어와 맞는 곳.
 * 이름이 맞는 곳을 먼저, 나라만 맞는 곳("일본")은 그 뒤에, 모두 3곳까지.
 */
export function overseasMatches(list: Destination[], term: string): SearchItem[] {
  const t = norm(term);
  if (!t) return [];
  const scored = list
    .map((d) => {
      const names = [d.name, d.en, ...(d.aliases ?? [])].map(norm);
      const score = names.some((n) => n.startsWith(t)) ? 0 : names.some((n) => n.includes(t)) ? 1 : t.length >= 2 && norm(d.country).startsWith(t) ? 2 : -1;
      return { d, score };
    })
    .filter((x) => x.score >= 0)
    .sort((a, b) => a.score - b.score);
  const item = (d: Destination): SearchItem => ({
    name: d.name,
    address: `해외 · ${d.country === d.name ? d.en : `${d.country} · ${d.en}`}`,
    lat: d.lat,
    lon: d.lon,
    href: `/overseas/${d.slug}`,
  });
  return scored.slice(0, 3).map((x) => item(x.d));
}

/** 해외 여행지 결과를 맨 앞에, 그 뒤에 우리 장소·카카오 결과 */
export function withOverseas(list: Destination[] | null, term: string, domestic: SearchItem[]): SearchItem[] {
  return list ? [...overseasMatches(list, term), ...domestic] : domestic;
}

/** 외국어 이름으로 찾은 관광지를 한글 검색어로 다시 찾는다. 한 곳이 실패해도 나머지는 보인다 */
async function searchSpots(hits: SpotHit[], locale: Locale, signal: AbortSignal): Promise<{ item: SearchItem; exact: boolean }[]> {
  if (!hits.length) return [];
  const { pickSpot } = await import("@/lib/spotSearch");
  const found = await Promise.all(
    hits.map(async ({ spot, exact }) => {
      const item = pickSpot(spot, await searchRemote(spot.query, signal).catch(() => []), locale);
      return item && { item, exact };
    }),
  );
  return found.filter((x) => x != null);
}

/** 이름이 똑같은 관광지 → 우리 장소 → 이름이 비슷한 관광지 → 카카오. 가까운 같은 곳은 한 번만 */
export function mergeSpots(spots: { item: SearchItem; exact: boolean }[], local: SearchItem[], remote: PlaceResult[]): SearchItem[] {
  const pickBy = (exact: boolean) => spots.filter((x) => x.exact === exact).map((x) => x.item);
  const close = (a: PlaceResult, b: PlaceResult) => Math.abs(a.lat - b.lat) < 0.0005 && Math.abs(a.lon - b.lon) < 0.0005;
  const head = [...pickBy(true), ...local, ...pickBy(false)];
  return merge(head, remote.filter((r) => !spots.some((x) => close(x.item, r))));
}

/** 우리 장소 결과를 앞에 두고, 이름이 같고 가까운(약 2km) 카카오 결과는 뺀다 */
export function merge<T extends PlaceResult>(local: T[], remote: T[]): T[] {
  const near = (a: PlaceResult, b: PlaceResult) => Math.abs(a.lat - b.lat) < 0.02 && Math.abs(a.lon - b.lon) < 0.02;
  return [...local, ...remote.filter((r) => !local.some((l) => norm(l.name) === norm(r.name) && near(l, r)))];
}

interface Props {
  /** act: 고른 곳에 맞는 활동 (우리 장소면 그 장소 페이지의 활동, 아니면 이름으로 짐작) */
  onSelect: (p: { name: string; lat: number; lon: number; address?: string; elevation?: number; act: string }) => void;
  onLocate: () => void;
  locating: boolean;
}

export function SearchBar({ onSelect, onLocate, locating }: Props) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<SearchItem[]>([]);
  const router = useRouter();
  const { locale } = useLocale();
  const tt = useT();
  const foreign = locale !== "ko";
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const places = useRef<Place[] | null>(null);
  const overseas = useRef<Destination[] | null>(null);
  const findSpots = useRef<((term: string) => SpotHit[]) | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // 검색 결과가 오기 전에 Enter(키보드 "검색")를 누르면, 그 검색어의 결과가 오는 대로 첫 번째를 고른다
  const pendingEnter = useRef<string | null>(null);
  const doneFor = useRef<string | null>(null);
  const pick = (r: SearchItem) => {
    markPicked();
    if (r.href) router.push(r.href);
    else onSelect({ name: r.name, lat: r.lat, lon: r.lon, address: r.address, elevation: r.elevation, act: r.act ?? guessLeisure(r.name) });
    pendingEnter.current = null;
    setOpen(false);
    setSearching(false);
    setQ("");
    inputRef.current?.blur();
  };
  const pickRef = useRef(pick);
  useEffect(() => {
    pickRef.current = pick;
  });
  // 장소 목록은 검색창을 처음 누를 때 불러온다 (첫 화면 용량을 늘리지 않게)
  const loadPlaces = () => {
    if (!places.current) import("@/lib/places").then((m) => (places.current = m.PLACES));
    if (!overseas.current) import("@/lib/overseas").then((m) => (overseas.current = m.DESTINATIONS));
    if (!findSpots.current) import("@/lib/spotSearch").then((m) => (findSpots.current = m.spotMatches));
    // 카카오 SDK도 미리 불러 둔다 (첫 검색 대기 줄이기)
    if (!sdkBroken) loadSdk().catch(() => (sdkBroken = true));
  };

  useEffect(() => {
    const term = q.trim();
    doneFor.current = null;
    if (term.length < 1) return;
    // 우리 장소 목록에서 찾은 결과는 기다림 없이 바로 보여 주고, 카카오 결과가 오면 뒤에 붙인다
    if (places.current) {
      setResults(withOverseas(foreign ? null : overseas.current, term, localMatches(places.current, term, locale)));
      setOpen(true);
    }
    setSearching(true);
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const [remote, spots] = await Promise.all([
          searchRemote(term, ctrl.signal),
          searchSpots(findSpots.current?.(term) ?? [], locale, ctrl.signal),
        ]);
        if (ctrl.signal.aborted) return;
        const merged = withOverseas(foreign ? null : overseas.current, term, mergeSpots(spots, places.current ? localMatches(places.current, term, locale) : [], remote));
        setResults(merged);
        doneFor.current = term;
        if (pendingEnter.current === term && merged[0]) return pickRef.current(merged[0]);
        setError(null);
        setOpen(true);
        setSearching(false);
      } catch (e) {
        if ((e as Error).name !== "AbortError") {
          setError(tt("검색에 실패했습니다. 잠시 후 다시 시도해 주세요."));
          setSearching(false);
          pendingEnter.current = null;
        }
      }
    }, 150);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
    // tt는 locale에만 따라 바뀐다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, locale, foreign]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  return (
    <div className="search" ref={boxRef}>
      <div className="search-row">
        <input
          ref={inputRef}
          className="search-input"
          type="search"
          inputMode="search"
          placeholder={foreign ? tt("장소 검색") : "국내외 여행지, 산, 바다, 주소 검색"}
          aria-label={tt("장소 검색")}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => {
            loadPlaces();
            if (results.length) setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            const term = (e.target as HTMLInputElement).value.trim();
            if (!term) return;
            // 지금 보이는 목록이 이 검색어의 최종 결과일 때만 바로 고르고, 아니면 결과를 기다린다
            if (doneFor.current === term && results[0]) pick(results[0]);
            else pendingEnter.current = term;
          }}
        />
        <button className="icon-btn" onClick={onLocate} aria-label={tt("현재 위치 날씨")} title={tt("현재 위치")} disabled={locating}>
          <LocateIcon spinning={locating} />
        </button>
      </div>
      {error && <p className="muted">{error}</p>}
      {foreign && !q && <p className="muted search-hint">{tt("SEARCH_HINT")}</p>}
      {open && q.trim() && (
        <ul className="search-results" role="listbox">
          {results.length === 0 && <li className="muted" style={{ padding: 12 }}>{searching ? tt("찾는 중…") : tt("검색 결과가 없습니다.")}</li>}
          {results.map((r) => (
            <li key={`${r.name}-${r.lat}-${r.lon}`}>
              <button
                onClick={() => pick(r)}
              >
                <strong>
                  {r.name}
                  {r.href && <span className="search-abroad">{r.lang ?? "✈️ 해외 16일 예보"}</span>}
                </strong>
                <span className="muted">{r.address}</span>
              </button>
            </li>
          ))}
          {searching && results.length > 0 && <li className="muted search-more">{tt("더 찾는 중…")}</li>}
        </ul>
      )}
    </div>
  );
}
