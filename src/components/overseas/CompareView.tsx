"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { isSnow } from "@/lib/hubRank";
import { dayAway } from "@/lib/teeTime";
import { shortDate, weekdayName } from "@/lib/time";
import { compareLine, forecastOpens, isWetDay, MAX_COMPARE, nightsText, normalMonths, tripDays, tripLabel, tripQuery, tripSky, tripWeather, usualWet, type TripDates, type TripNormal } from "@/lib/trip";
import type { VerdictDay } from "@/lib/verdict";
import { CapturePicker } from "../CapturePicker";
import { NoCrawlLink } from "../NoCrawlLink";
import { ShareCard } from "../ShareCard";
import { useToday } from "../hub/useToday";
import { CityPick, type CityName } from "./CityPick";
import { TripDatePicker } from "./TripDatePicker";
import { useTripDays } from "./useTripDays";

export interface CompareCity {
  slug: string;
  name: string;
  country: string;
  normal: TripNormal;
  /** 가는 날 현지 해 지는 시각 */
  sunset: string | null;
  /** "4시간 반" */
  flight: string;
  /** "-2시간" / "없음" */
  timeDiff: string;
}

const CAPS = ["여행지 비교", "날마다 날씨", "평년 날씨"];

function DayCell({ d }: { d: VerdictDay }) {
  const wet = isWetDay(d);
  return (
    <td className={wet ? "wetbg" : undefined}>
      <span aria-hidden>{tripSky(d)}</span>
      <b>
        {Math.round(d.tMin!)}~{Math.round(d.tMax!)}°
      </b>
      <small className={wet ? "wet" : undefined}>
        {isSnow(d) ? "눈" : "비"} {Math.round(d.prob ?? 0)}%
      </small>
    </td>
  );
}

/** 여행지 비교(/overseas/compare): 같은 날짜의 여행지 셋까지 나란히 (SK 2026-12-26 시안) */
export function CompareView({ cities, trip, all, serverToday }: { cities: CompareCity[]; trip: TripDates; /** 여행지를 더 넣을 때 고를 목록 */ all: CityName[]; serverToday: string }) {
  const router = useRouter();
  const today = useToday(serverToday);
  const { state, covers, daysOf } = useTripDays(today);
  const [panel, setPanel] = useState<"dates" | "cities" | null>(null);
  const [capturing, setCapturing] = useState(false);
  const dates = useMemo(() => tripDays(trip), [trip]);

  const cols = cities.map((c) => {
    const days = daysOf(c.slug, trip);
    return { ...c, days, w: days && tripWeather(days), frozen: (c.normal.hi + c.normal.lo) / 2 <= 0 };
  });
  const loading = state === "loading" && covers(trip);
  /** 한 곳이라도 예보가 비면 모두 평년으로 견준다 (예보와 평년을 섞지 않게) */
  const usual = !loading && cols.some((c) => !c.w);

  const snowy = (c: (typeof cols)[number]) => (usual || !c.w ? c.frozen : c.w.snow && c.w.wet > 0);
  const wetLabel = cols.some(snowy) ? "비·눈 오는 날" : "비 오는 날";

  const path = (t: TripDates, slugs: string[]) => `/overseas/compare${tripQuery(t)}&c=${slugs.join(",")}`;
  const go = (t: TripDates, slugs: string[]) => {
    setPanel(null);
    router.replace(path(t, slugs), { scroll: false });
  };
  const slugs = cities.map((c) => c.slug);
  const row = (label: string, cell: (c: (typeof cols)[number]) => string, wet?: (c: (typeof cols)[number]) => boolean) => (
    <tr>
      <th scope="row">{label}</th>
      {cols.map((c) => (
        <td key={c.slug}>
          <b className={wet?.(c) ? "wet" : undefined}>{cell(c)}</b>
        </td>
      ))}
    </tr>
  );

  return (
    <>
      <section className="rd-hero hub-gap" data-cap={CAPS[0]}>
        <div className="rd-top">
          <span>✈️ 여행지 비교</span>
          <span>{trip.from < today ? "여행 중" : dayAway(trip.from, today)}</span>
        </div>
        <h1>{tripLabel(trip)}</h1>
        <p className="rd-tee">{cities.map((c) => c.name).join(" · ")}</p>
        <p className="rd-do" aria-live="polite">
          {loading
            ? "예보 불러오는 중…"
            : compareLine(
                cols.map((c) => ({ name: c.name, wet: usual ? c.normal.wet : c.w!.wet, hi: usual ? c.normal.hi : c.w!.hi[1], snow: snowy(c) })),
                dates.length,
                usual,
              )}
        </p>
        <div className="rd-pills">
          <span className="on">{nightsText(trip)}</span>
          <button type="button" className="no-capture" aria-expanded={panel === "dates"} onClick={() => setPanel((p) => (p === "dates" ? null : "dates"))}>
            날짜 바꾸기
          </button>
          <button type="button" className="no-capture" aria-expanded={panel === "cities"} onClick={() => setPanel((p) => (p === "cities" ? null : "cities"))}>
            여행지 바꾸기
          </button>
        </div>
        {panel === "dates" && (
          <div className="rd-edit no-capture">
            <TripDatePicker today={today} initial={trip} onSubmit={(t) => go(t, slugs)} />
          </div>
        )}
      </section>

      {panel === "cities" && (
        <section className="card hub-gap no-capture">
          <div className="hub-chips">
            {cities.map((c) => (
              <button key={c.slug} type="button" disabled={cities.length < 2} aria-label={`${c.name} 빼기`} onClick={() => go(trip, slugs.filter((s) => s !== c.slug))}>
                {c.name}
                {cities.length > 1 && " ✕"}
              </button>
            ))}
          </div>
          {cities.length < MAX_COMPARE && (
            <div className="round-add">
              <CityPick cities={all.filter((c) => !slugs.includes(c.slug))} picked={null} onPick={(c) => c && go(trip, [...slugs, c.slug])} />
            </div>
          )}
        </section>
      )}

      {loading ? (
        <div className="skeleton trip-wait" />
      ) : (
        <section className="card hub-gap" data-cap={usual ? CAPS[2] : CAPS[1]}>
          <h2 className="card-title">{usual ? `${normalMonths(trip)} 날씨` : "날마다 날씨"}</h2>
          {usual && state !== "failed" && forecastOpens(trip) > today && <p className="trip-usual">예보는 {shortDate(forecastOpens(trip))}부터 나와요</p>}
          <table className="trip-days cmp">
            <thead>
              <tr>
                <td />
                {cols.map((c) => (
                  <th key={c.slug} scope="col">
                    <NoCrawlLink base={`/overseas/${c.slug}`} tail={tripQuery(trip)}>
                      {c.name}
                      <small>{c.country}</small>
                    </NoCrawlLink>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {!usual &&
                dates.map((date, i) => (
                  <tr key={date}>
                    <th scope="row">
                      {Number(date.slice(5, 7))}/{Number(date.slice(8))}
                      <small>({weekdayName(date)})</small>
                    </th>
                    {cols.map((c) => (
                      <DayCell key={c.slug} d={c.days![i]} />
                    ))}
                  </tr>
                ))}
              {usual && row("낮 기온", (c) => `${c.normal.hi}°`)}
              {usual && row("밤 기온", (c) => `${c.normal.lo}°`)}
              {usual ? row(wetLabel, (c) => usualWet(c.normal.wet), (c) => c.normal.wet >= 0.5) : row(wetLabel, (c) => `${c.w!.wet}일`, (c) => c.w!.wet > 0)}
              {!usual && row(cols.some(snowy) ? "비·눈 양" : "비 양", (c) => `${c.w!.rain}mm`)}
              {!usual && row("돌풍", (c) => (c.w!.gust == null ? "-" : `${c.w!.gust}m/s`))}
              {row("해 지는 때", (c) => c.sunset ?? "-")}
              {row("비행", (c) => c.flight)}
              {row("시차", (c) => c.timeDiff)}
            </tbody>
          </table>
        </section>
      )}

      <div className="hub-gap">
        <ShareCard title="같이 갈 사람에게 보내기" path={path(trip, slugs)} kind="trip_compare" onCapture={() => setCapturing(true)} />
      </div>
      {capturing && <CapturePicker first={CAPS} onClose={() => setCapturing(false)} />}
    </>
  );
}
