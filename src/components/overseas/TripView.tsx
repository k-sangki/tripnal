"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { fetchForecast } from "@/lib/forecastClient";
import { dayAway, spanWeather, type HalfWeather } from "@/lib/teeTime";
import { shortDate, weekdayName } from "@/lib/time";
import { trackEvent } from "@/lib/track";
import {
  degrees,
  forecastOpens,
  isWetDay,
  nightsText,
  normalMonths,
  tripDays,
  tripHeadline,
  tripLabel,
  tripPacking,
  tripQuery,
  tripWeather,
  usualWet,
  versusSeoul,
  type TripDates,
  type TripNormal,
} from "@/lib/trip";
import { addTrip, removeTrip, sameTrip, type SavedTrip } from "@/lib/trips";
import type { VerdictDay } from "@/lib/verdict";
import { codeIcon } from "@/lib/weather/codes";
import type { DayForecast } from "@/lib/weather/types";
import { CapturePicker } from "../CapturePicker";
import { NoCrawlLink } from "../NoCrawlLink";
import { PackCard } from "../PackCard";
import { ShareCard, useToast } from "../ShareCard";
import { useToday } from "../hub/useToday";
import { TripDatePicker } from "./TripDatePicker";
import { useTrips } from "./useTrips";

const CAPS = ["여행 날씨", "날마다 날씨", "서울과 비교", "챙길 것"];
const SEOUL = { lat: 37.5665, lon: 126.978 };
const PARTS = [
  { name: "오전", from: 360, to: 720 },
  { name: "오후", from: 720, to: 1080 },
  { name: "저녁·밤", from: 1080, to: 1440 },
];

type TripDay = VerdictDay & { date: string };
const toDay = (d: DayForecast): TripDay => ({ date: d.date, code: d.code, rain: d.precipSum, prob: d.precipProbMax, gust: d.gustMax, tMin: d.tMin, tMax: d.tMax, wave: null });

function PartCell({ w, night }: { w: HalfWeather | null; night: boolean }) {
  if (!w || w.tMin == null || w.tMax == null) return <td>-</td>;
  return (
    <td>
      <span aria-hidden>{codeIcon(w.code, !night)}</span>
      <b>{degrees(w.tMin, w.tMax)}</b>
      <small className={isWetDay(w) ? "wet" : undefined}>
        {w.snow ? "눈" : "비"} {Math.round(w.prob ?? 0)}%
      </small>
    </td>
  );
}

export interface TripPlace {
  slug: string;
  name: string;
  country: string;
  lat: number;
  lon: number;
  /** "약 4시간 반" */
  flight: string;
  /** "한국보다 2시간 느림" */
  timeDiff: string;
  plug?: string;
}

/** 해외 도시 페이지의 여행 화면(?from=&to=): 날마다 오전·오후·밤, 서울과 비교, 챙길 것, 보내기 (SK 2026-12-26 시안) */
export function TripView({
  place,
  trip,
  normal,
  seoulNormal,
  sunset,
  serverToday,
  children,
}: {
  place: TripPlace;
  trip: TripDates;
  normal: TripNormal | null;
  /** 여행 기간 서울의 평년 낮 최고 */
  seoulNormal: number;
  /** 가는 날 현지 해 지는 시각 "HH:MM" */
  sunset: string | null;
  serverToday: string;
  /** 접어 둘 도시 안내 (월별 날씨·여행 준비) */
  children: ReactNode;
}) {
  const router = useRouter();
  const today = useToday(serverToday);
  const { slug, name, lat, lon } = place;
  const [got, setGot] = useState<{ here: DayForecast[] | null; seoul: DayForecast[] | null } | null>(null);
  const [editing, setEditing] = useState(false);
  const [more, setMore] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [toast, setToast] = useToast();
  const trips = useTrips(today);
  const me: SavedTrip = { slug, name, ...trip };
  const saved = trips.some((x) => sameTrip(x, me));

  useEffect(() => {
    const ctrl = new AbortController();
    const days = (p: { lat: number; lon: number }) =>
      fetchForecast(p, ctrl.signal).then(
        (f) => f.days,
        () => null,
      );
    Promise.all([days({ lat, lon }), days(SEOUL)]).then(([here, seoul]) => {
      if (!ctrl.signal.aborted) setGot({ here, seoul });
    });
    return () => ctrl.abort();
  }, [lat, lon]);

  const dates = useMemo(() => tripDays(trip), [trip]);
  // 예보 마지막 날은 저녁까지 나온 뒤부터 쓴다 (순위·비교 화면의 하루 요약과 같게)
  const pick = (days: DayForecast[] | null | undefined) => (days ?? []).filter((d) => dates.includes(d.date) && d.tMax != null && d.tMin != null && spanWeather([d], d.date, PARTS[2]));
  const here = pick(got?.here);
  const seoul = pick(got?.seoul);
  const w = here.length === dates.length ? tripWeather(here.map(toDay)) : null;
  const seoulHi = w && seoul.length === dates.length ? tripWeather(seoul.map(toDay))!.hiAvg : null;
  const hi = seoulHi != null ? w!.hiAvg : normal?.hi;
  const seoulSame = seoulHi ?? seoulNormal;
  const seoulMorning = seoul.find((d) => d.date === trip.from)?.tMin;

  const frozen = normal != null && (normal.hi + normal.lo) / 2 <= 0;
  const usualLine = normal && `${normalMonths(trip)}에는 낮 ${normal.hi}°, 밤 ${normal.lo}° 안팎이고 ${frozen ? "눈" : "비"} 오는 날은 ${dates.length}일 중 ${normal.wet < 0.5 ? "거의 없어요" : `${usualWet(normal.wet)}이에요`}.`;
  const items = w
    ? tripPacking({ hi: w.hi[1], lo: w.lo[0], wet: w.wet, snow: w.snow, usual: false, seoulMorning: seoulMorning == null ? null : Math.round(seoulMorning), plug: place.plug })
    : got && normal
      ? tripPacking({ hi: normal.hi, lo: normal.lo, wet: Math.round(normal.wet), snow: frozen, usual: true, seoulMorning: null, plug: place.plug })
      : [];

  return (
    <>
      <section className="rd-hero hub-gap" data-cap={CAPS[0]}>
        <div className="rd-top">
          <span>✈️ 여행 날씨</span>
          <span>{trip.from < today ? "여행 중" : dayAway(trip.from, today)}</span>
        </div>
        <h1>{name}</h1>
        <p className="rd-tee">
          {tripLabel(trip)} {nightsText(trip)}
        </p>
        <p className="rd-do" aria-live="polite">
          {w ? tripHeadline(here.map(toDay)) : !got ? "예보 불러오는 중…" : (usualLine ?? "예보를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.")}
        </p>
        <div className="rd-pills">
          <span className="on">비행 {place.flight}</span>
          <button type="button" className="no-capture" aria-expanded={editing} onClick={() => setEditing((x) => !x)}>
            날짜 바꾸기
          </button>
          <button
            type="button"
            className="no-capture"
            aria-pressed={saved}
            onClick={() => {
              if (saved) removeTrip(me, today);
              else {
                addTrip(me, today);
                trackEvent("trip_save");
              }
              setToast(saved ? "내 여행에서 뺐어요" : "해외 탭 '내 여행'에 저장했어요");
            }}
          >
            {saved ? "★ 저장됨" : "☆ 저장"}
          </button>
        </div>
        {editing && (
          <div className="rd-edit no-capture">
            <TripDatePicker
              today={today}
              initial={trip}
              onSubmit={(t) => {
                // 저장해 둔 여행의 날짜를 바꾸면 옛 날짜는 지우고 새 날짜로 저장한다
                if (saved) {
                  removeTrip(me, today);
                  addTrip({ slug, name, ...t }, today);
                }
                setEditing(false);
                router.push(`/overseas/${slug}${tripQuery(t)}`);
              }}
            />
          </div>
        )}
      </section>

      {!got && <div className="skeleton trip-wait" />}

      {here.length > 0 && (
        <section className="card hub-gap" data-cap={CAPS[1]}>
          <h2 className="card-title">날마다 날씨</h2>
          <table className="trip-days">
            <thead>
              <tr>
                <td />
                {PARTS.map((p) => (
                  <th key={p.name} scope="col">
                    {p.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {here.map((d) => (
                <tr key={d.date}>
                  <th scope="row">
                    {Number(d.date.slice(5, 7))}/{Number(d.date.slice(8))}
                    <small>{weekdayName(d.date)}요일</small>
                  </th>
                  {PARTS.map((p) => (
                    <PartCell key={p.name} w={spanWeather([d], d.date, p)} night={p.from >= 1080} />
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {got && !w && normal && (
        <section className="card hub-gap" data-cap="평년 날씨">
          <h2 className="card-title">{normalMonths(trip)} 날씨</h2>
          <div className="nv-tiles">
            <div>
              🌡️ 낮 · 밤<b>{`${normal.hi}° · ${normal.lo}°`}</b>20년 평균 기온이에요.
            </div>
            <div>
              {frozen ? "🌨️ 눈" : "☔ 비"} 오는 날<b>{usualWet(normal.wet)}</b>
              {forecastOpens(trip) > today ? `예보는 ${shortDate(forecastOpens(trip))}부터 나와요.` : `${dates.length}일 여행 기준이에요.`}
            </div>
          </div>
        </section>
      )}

      {got && (
        <section className="card hub-gap" data-cap={CAPS[2]}>
          <h2 className="card-title">서울과 비교</h2>
          <div className="nv-tiles">
            {hi != null && (
              <div>
                🌡️ 낮 기온<b>{versusSeoul(hi, seoulSame)}</b>
                {seoulHi == null ? "평년에 " : ""}서울은 {Math.round(seoulSame)}°, 여기는 {Math.round(hi)}°예요.
              </div>
            )}
            {sunset && (
              <div>
                🌇 해 지는 때<b>{sunset}</b>현지 시각이에요. {place.timeDiff.replace("느림", "느려요").replace("빠름", "빨라요").replace("없음", "없어요")}.
              </div>
            )}
          </div>
        </section>
      )}

      {items.length > 0 && (
        <div className="hub-gap">
          <PackCard items={items} cap={CAPS[3]} />
        </div>
      )}
      <div className="hub-gap">
        <ShareCard title="같이 갈 사람에게 보내기" path={`/overseas/${slug}${tripQuery(trip)}`} kind="trip" onCapture={() => setCapturing(true)} />
      </div>
      {toast}

      <NoCrawlLink base={`/overseas/${slug}`} tail="/forecast" className="card hub-fold-btn hub-gap no-capture">
        <span>{name} 16일 예보</span>
        <span aria-hidden>›</span>
      </NoCrawlLink>
      <button type="button" className="card hub-fold-btn hub-gap no-capture" aria-expanded={more} onClick={() => setMore((o) => !o)}>
        <span>{name} 월별 날씨·여행 준비</span>
        <span aria-hidden>{more ? "▴" : "▾"}</span>
      </button>
      {more && children}
      {capturing && <CapturePicker first={CAPS} onClose={() => setCapturing(false)} />}
    </>
  );
}
