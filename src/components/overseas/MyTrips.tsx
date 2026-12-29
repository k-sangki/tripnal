"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { dayAway } from "@/lib/teeTime";
import { NO_FULL_AD } from "@/lib/adSlots";
import { trackEvent } from "@/lib/track";
import { degrees, nightsText, tripLabel, tripNormal, tripQuery, tripWeather, usualWet, type MonthRow, type TripDates } from "@/lib/trip";
import { addTrip } from "@/lib/trips";
import type { VerdictDay } from "@/lib/verdict";
import { CityPick, type CityName } from "./CityPick";
import { TripDatePicker } from "./TripDatePicker";
import { useTrips } from "./useTrips";

/** 해외홈 맨 위 "내 여행": 저장한 여행과 그 날짜의 날씨, 여행 넣기 */
export function MyTrips({
  cities,
  months,
  today,
  first,
  daysOf,
}: {
  cities: CityName[];
  months: Record<string, MonthRow[]>;
  today: string;
  /** 처음 골라 둘 날짜 */
  first: TripDates;
  daysOf: (slug: string, t: TripDates) => VerdictDay[] | null;
}) {
  const router = useRouter();
  const trips = useTrips(today);
  const [adding, setAdding] = useState(false);
  const [picked, setPicked] = useState<CityName | null>(null);

  const brief = (slug: string, t: TripDates) => {
    const days = daysOf(slug, t);
    const w = days && tripWeather(days);
    if (w) return `낮 ${degrees(...w.hi)} · ${w.snow ? "눈" : "비"} ${w.wet}일`;
    const n = months[slug] && tripNormal(months[slug], t);
    return n ? `평년 낮 ${n.hi}° · 비 오는 날 ${usualWet(n.wet)}` : "";
  };
  const open = (t: TripDates) => {
    if (!picked) return;
    addTrip({ slug: picked.slug, name: picked.name, ...t }, today);
    trackEvent("trip_open", { from: "overseas_home" });
    router.push(`/overseas/${picked.slug}${tripQuery(t)}`);
  };

  return (
    <section className="card my-rounds hub-gap">
      <div className="hub-head">
        <h2 className="card-title">내 여행</h2>
        <button type="button" className="no-capture" aria-expanded={adding} onClick={() => setAdding((x) => !x)}>
          {adding ? "닫기" : "+ 여행 넣기"}
        </button>
      </div>
      {adding && (
        <div className="round-add no-capture">
          <CityPick cities={cities} picked={picked} onPick={setPicked} />
          <TripDatePicker today={today} initial={first} disabled={!picked} onSubmit={open} />
        </div>
      )}
      {trips.length > 0 ? (
        <ul className="round-list">
          {trips.map((t) => (
            <li key={`${t.slug} ${t.from}`}>
              <Link href={`/overseas/${t.slug}${tripQuery(t)}`} prefetch={false} {...NO_FULL_AD}>
                <span className="when">
                  {t.from < today ? "여행 중" : dayAway(t.from, today)}
                  <br />
                  {nightsText(t).split(" ")[0]}
                </span>
                <span className="who">
                  <b>{t.name}</b>
                  <small>{[tripLabel(t), brief(t.slug, t)].filter(Boolean).join(" · ")}</small>
                </span>
                <span aria-hidden>›</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        !adding && (
          <button type="button" className="round-empty no-capture" onClick={() => setAdding(true)}>
            ✈️ 여행지와 날짜를 넣고 여행 날씨 보기
          </button>
        )
      )}
    </section>
  );
}
