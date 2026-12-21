"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Leisure } from "@/lib/leisure";
import { weekday, weekdayKo } from "@/lib/time";
import { fetchForecast } from "@/lib/forecastClient";
import { trackEvent } from "@/lib/track";
import { NEARBY_RANGE, nearbyCandidates, rankNearby, type NearbyCandidate, type NearbyKind } from "@/lib/nearbyBest";
import { dayVerdict, verdictDay } from "@/lib/verdict";
import { codeIcon, codeInfo } from "@/lib/weather/codes";
import type { DayForecast } from "@/lib/weather/types";
import { QueryLink } from "@/components/QueryLink";

/** 줄 세우는 기준 (한 줄 안내) */
const BASIS: Record<NearbyKind, string> = {
  golf: "비·돌풍·안개 적고 기온 알맞은 순",
  hiking: "비·바람 적고 정상 기온 알맞은 순",
  fishing: "비·바람·파고 낮은 순",
  camping: "비·바람 적고 밤 기온 덜 추운 순",
};
const NOUN: Record<NearbyKind, string> = { golf: "골프장", hiking: "산", fishing: "바다 낚시터", camping: "캠핑장" };
const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
const r0 = (x: number | null) => (x == null ? "-" : Math.round(x));

interface Props {
  kind: NearbyKind;
  leisure: Leisure;
  place: { name: string; lat: number; lon: number; slug?: string };
  /** 지금 보는 곳의 예보 (날짜별) */
  days: DayForecast[];
  /** 고른 날 (판정 카드와 같이 움직인다) */
  date: string;
  onPick: (date: string) => void;
}

type Here = NearbyCandidate & { here: true };

/**
 * 예보표 바로 아래: 고른 날, 근처 같은 활동 장소 중 날씨가 나은 곳 (SK 2026-12-20).
 * 화면에 보일 때 처음 한 번만 근처 예보를 받는다 (엣지 캐시된 /api/forecast).
 */
export function NearbyBestCard({ kind, leisure, place, days, date, onPick }: Props) {
  const ref = useRef<HTMLElement>(null);
  const cands = useMemo(() => nearbyCandidates(kind, place), [kind, place]);
  const [seen, setSeen] = useState(false);
  const key = cands.map((c) => c.slug).join(",");
  /** 받은 근처 예보 (장소가 바뀌면 key로 옛 것을 버린다) */
  const [got, setGot] = useState<{ key: string; fc: Record<string, DayForecast[]> } | null>(null);
  const fc = got?.key === key ? got.fc : null;

  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setSeen(true), { rootMargin: "300px" });
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);

  useEffect(() => {
    if (!seen || !cands.length) return;
    const ctrl = new AbortController();
    Promise.all(cands.map((p) => fetchForecast(p, ctrl.signal).then((f) => [p.slug, f.days] as const).catch(() => null))).then((rows) => {
      if (!ctrl.signal.aborted) setGot({ key, fc: Object.fromEntries(rows.filter((x) => x != null)) });
    });
    return () => ctrl.abort();
  }, [seen, cands, key]);

  const ranked = useMemo(() => {
    if (!fc) return null;
    const hereDay = days.find((d) => d.date === date);
    const rows: { place: NearbyCandidate | Here; day: ReturnType<typeof verdictDay> }[] = [];
    if (hereDay) rows.push({ place: { slug: place.slug ?? "", name: place.name, lat: place.lat, lon: place.lon, km: 0, here: true }, day: verdictDay(hereDay) });
    for (const c of cands) {
      const d = fc[c.slug]?.find((x) => x.date === date);
      if (d) rows.push({ place: c, day: verdictDay(d) });
    }
    const all = rankNearby(rows, kind, leisure.group);
    // 다른 곳 3곳 + 지금 보는 곳(순위 자리에)
    let others = 0;
    return all
      .map((row, i) => ({ ...row, n: i + 1 }))
      .filter((row) => ("here" in row.place ? true : ++others <= 3));
  }, [fc, days, date, cands, place, kind, leisure.group]);

  if (!cands.length) return null;
  const sea = kind === "fishing";

  return (
    <section className="card nb" ref={ref}>
      <div className="nb-head">
        <h2>
          {leisure.emoji} {md(date)}({weekdayKo(date)}) 근처 {NOUN[kind]} 날씨 순위
        </h2>
        <small>
          {NEARBY_RANGE[kind].km}km 안 · {BASIS[kind]}
        </small>
      </div>
      <div className="verdict-days" role="tablist" aria-label="날짜 고르기">
        {days.map((d) => {
          const w = weekday(d.date);
          return (
            <button
              key={d.date}
              role="tab"
              aria-selected={d.date === date}
              className={`verdict-day${d.date === date ? " on" : ""}${w === 6 ? " sat" : w === 0 ? " sun" : ""}`}
              onClick={() => onPick(d.date)}
            >
              {md(d.date)}
              <i>{weekdayKo(d.date)}</i>
            </button>
          );
        })}
      </div>
      <ol className="nb-list">
        {!ranked
          ? Array.from({ length: 3 }, (_, i) => <li key={i} className="nb-row nb-skel" aria-hidden />)
          : ranked.map(({ place: p, day: v, n }) => {
              const here = "here" in p;
              const level = dayVerdict(v, kind, leisure.group).level;
              const body = (
                <>
                  <span className="nb-rank">{n}</span>
                  <span className="nb-name">
                    <span className="nb-title">
                      <em className={`verdict-dot ${level}`} aria-hidden />
                      <b>{p.name}</b>
                      {here ? <small className="nb-here">지금 보는 곳</small> : <small>{p.km}km</small>}
                    </span>
                    <span className="nb-nums">
                      <span>
                        {codeIcon(v.code)} {codeInfo(v.code).label}
                      </span>
                      <span>
                        {r0(v.tMin)}°/{r0(v.tMax)}°
                      </span>
                      <span className={v.rain >= 1 ? "bad" : undefined}>☔ {v.rain}mm</span>
                      {sea && v.wave != null ? (
                        <span className={v.wave >= 1.2 ? "bad" : undefined}>🌊 {v.wave.toFixed(1)}m</span>
                      ) : (
                        <span className={(v.gust ?? 0) >= 10 ? "bad" : undefined}>💨 {r0(v.gust)}m/s</span>
                      )}
                    </span>
                  </span>
                </>
              );
              return (
                <li key={p.slug || "here"} className={`nb-row${here ? " here" : ""}`}>
                  {here ? (
                    <div className="nb-link">{body}</div>
                  ) : (
                    <QueryLink
                      className="nb-link"
                      href={`/weather/${p.slug}`}
                      query={`act=${leisure.id}&vd=${date}`}
                      onClick={() => trackEvent("nearby_best_click", { to: p.slug, kind, rank: String(n) })}
                    >
                      {body}
                      <span className="nb-go" aria-hidden>
                        ›
                      </span>
                    </QueryLink>
                  )}
                </li>
              );
            })}
      </ol>
      {ranked && ranked.length <= 1 && <p className="nb-empty">근처 예보를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>}
    </section>
  );
}
