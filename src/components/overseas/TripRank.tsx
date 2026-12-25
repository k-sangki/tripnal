"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type MouseEvent } from "react";
import { hoursText } from "@/lib/countryInfo";
import { FLIGHTS } from "@/lib/finder";
import { trackEvent } from "@/lib/track";
import { TRAVEL_ALERT_COUNTRIES } from "@/lib/travelAlert";
import {
  defaultTemp,
  forecastOpens,
  MAX_COMPARE,
  nightsText,
  normalMonths,
  rankTripForecast,
  rankTripNormals,
  TEMP_PICKS,
  tripLabel,
  tripPresets,
  tripQuery,
  type MonthRow,
  type TempPick,
  type TripCity,
  type TripDates,
} from "@/lib/trip";
import { shortDate } from "@/lib/time";
import type { VerdictDay } from "@/lib/verdict";
import { ChipRow } from "../hub/WeatherRank";
import { TripDatePicker } from "./TripDatePicker";

const FIRST = 7;
const MORE = 20;

/** 해외홈 "휴가 날짜로 여행지 비교": 날짜·비행시간·기온으로 고른 여행지를 비 오는 날이 적은 순으로 (SK 2026-12-26 시안) */
export function TripRank({
  cities,
  months,
  today,
  first,
  state,
  covers,
  daysOf,
}: {
  cities: TripCity[];
  months: Record<string, MonthRow[]>;
  today: string;
  first: TripDates;
  state: "loading" | "failed" | "ready";
  covers: (t: TripDates) => boolean;
  daysOf: (slug: string, t: TripDates) => VerdictDay[] | null;
}) {
  const router = useRouter();
  const presets = useMemo(() => tripPresets(today), [today]);
  const [chosen, setTrip] = useState<TripDates | null>(null);
  const trip = chosen ?? first;
  const [editing, setEditing] = useState(false);
  const [flight, setFlight] = useState<number | null>(6);
  const [pickedTemp, setTemp] = useState<TempPick | null | undefined>(undefined);
  const temp = pickedTemp === undefined ? defaultTemp(first) : pickedTemp;
  const [picks, setPicks] = useState<TripCity[]>([]);
  const [open, setOpen] = useState(false);

  // 예보를 못 받았으면 가까운 날짜도 평년으로 보여 준다
  const usual = state === "failed" || !covers(trip);
  const list = useMemo(() => {
    const near = cities.filter((c) => (!flight || c.flight <= flight) && !TRAVEL_ALERT_COUNTRIES.includes(c.country));
    return usual ? rankTripNormals(near, months, trip, temp) : rankTripForecast(near, (slug) => daysOf(slug, trip), temp);
  }, [cities, months, daysOf, flight, temp, trip, usual]);
  const loading = !usual && state === "loading";
  const preset = presets.find((p) => p.from === trip.from && p.to === trip.to)?.label;

  const toggle = (c: TripCity) => setPicks((xs) => (xs.some((x) => x.slug === c.slug) ? xs.filter((x) => x.slug !== c.slug) : [...xs, c].slice(-MAX_COMPARE)));
  // 링크 주소는 도시 페이지로 두고 누를 때만 날짜를 붙인다: 날짜마다 다른 주소를 검색 로봇이 따라가지 않게 (TripFinder의 월별 링크와 같은 방식)
  const go = (e: MouseEvent<HTMLAnchorElement>, slug: string) => {
    trackEvent("rank_click", { kind: "overseas" });
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    router.push(`/overseas/${slug}${tripQuery(trip)}`);
  };

  return (
    <section className="card hub-rank trip-rank hub-gap">
      <h2 className="card-title">휴가 날짜로 여행지 비교</h2>
      <button type="button" className="trip-dates" aria-expanded={editing} onClick={() => setEditing((x) => !x)}>
        <b>{tripLabel(trip)}</b>
        <span>
          {nightsText(trip)} {editing ? "▴" : "▾"}
        </span>
      </button>
      {editing && (
        <TripDatePicker
          key={`${trip.from} ${trip.to}`}
          today={today}
          initial={trip}
          onSubmit={(t) => {
            setTrip(t);
            setEditing(false);
          }}
        />
      )}
      <nav className="hub-chips" aria-label="날짜">
        {presets.map((p) => (
          <button
            key={p.label}
            type="button"
            className={!editing && p.label === preset ? "on" : undefined}
            aria-pressed={p.label === preset}
            onClick={() => {
              setTrip({ from: p.from, to: p.to });
              setEditing(false);
            }}
          >
            {p.label}
          </button>
        ))}
        <button type="button" className={editing || !preset ? "on" : undefined} aria-pressed={editing || !preset} onClick={() => setEditing(true)}>
          날짜 고르기
        </button>
      </nav>
      <h3>비행시간</h3>
      <ChipRow label="비행시간" chips={[...FLIGHTS.map((f) => ({ id: f as number | null, label: `${f}시간 안` })), { id: null, label: "전체" }]} value={flight} onChange={setFlight} />
      <h3>어떤 날씨</h3>
      <ChipRow label="어떤 날씨" chips={[{ id: null as TempPick | null, label: "전체" }, ...TEMP_PICKS]} value={temp} onChange={setTemp} />
      {usual && (
        <p className="trip-usual">
          {normalMonths(trip)} 날씨{state !== "failed" && ` · 예보는 ${shortDate(forecastOpens(trip))}부터 나와요`}
        </p>
      )}
      {loading || !list.length ? (
        <p className="hub-rank-empty" aria-live="polite">
          {loading ? "예보 불러오는 중…" : "조건에 맞는 여행지가 없어요."}
        </p>
      ) : (
        <ol>
          {list.slice(0, open ? MORE : FIRST).map(({ city, main, sub }, i) => {
            const on = picks.some((x) => x.slug === city.slug);
            return (
              <li key={city.slug}>
                <Link href={`/overseas/${city.slug}`} prefetch={false} onClick={(e) => go(e, city.slug)}>
                  <span className="n">{i + 1}</span>
                  <span className="who">
                    <b>{city.name}</b>
                    <small>
                      {city.country === city.name ? "" : `${city.country} · `}비행 {hoursText(city.flight)}
                    </small>
                  </span>
                  <span className="wx">
                    <b>{main}</b>
                    <small>{sub}</small>
                  </span>
                </Link>
                <button type="button" className="trip-add no-capture" aria-pressed={on} aria-label={`${city.name} 비교에 ${on ? "빼기" : "담기"}`} onClick={() => toggle(city)}>
                  <i>{on ? "✓" : "+"}</i>
                </button>
              </li>
            );
          })}
        </ol>
      )}
      {!loading && list.length > FIRST && (
        <button type="button" className="hub-more" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? "접기 ▴" : "더 보기 ▾"}
        </button>
      )}
      {picks.length > 0 && (
        <div className="trip-bar no-capture">
          <span>{picks.map((c) => c.name).join(" · ")}</span>
          <button
            type="button"
            disabled={picks.length < 2}
            onClick={() => {
              trackEvent("trip_compare");
              router.push(`/overseas/compare${tripQuery(trip)}&c=${picks.map((c) => c.slug).join(",")}`);
            }}
          >
            {picks.length < 2 ? "한 곳 더 담기" : `${picks.length}곳 비교하기`}
          </button>
        </div>
      )}
    </section>
  );
}
