"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { NO_FULL_AD } from "@/lib/adSlots";
import { localePath, type ForeignLocale } from "@/lib/i18n";
import { addKoreaTrip, koreaTripQuery, rangeLabel, staysLabel, toSaved, tripEnd, type KoreaTrip } from "@/lib/koreaTrip";
import { diffDays, weekdayName } from "@/lib/time";
import { trackEvent } from "@/lib/track";
import { KT } from "./text";
import { TripSheet } from "./TripSheet";
import { useKoreaTrips } from "./useKoreaTrips";

const FIRST = 3;

/** 외국어 메인 검색창 아래 "내 한국 여행". 저장 전에는 한 줄, 저장 뒤에는 날짜·기온·혜택 수 */
export function KoreaTripCard({ today, locale: l }: { today: string; locale: ForeignLocale }) {
  const t = KT[l];
  const router = useRouter();
  const trips = useKoreaTrips(today);
  const [open, setOpen] = useState(false);
  const submit = (trip: KoreaTrip) => {
    addKoreaTrip(toSaved(trip), today);
    trackEvent("korea_trip_save", { kind: trip.stays.map((s) => s.city).join("+") });
    router.push(localePath(l, "/trip") + koreaTripQuery(trip));
  };
  return (
    <section className="card plans o-plan kt-home no-capture">
      {trips?.length ? (
        <>
          <h2 className="card-title">{t.name}</h2>
          <ul>
            {trips.slice(0, FIRST).map((x) => (
              <Row key={koreaTripQuery(x)} trip={x} today={today} l={l} />
            ))}
          </ul>
        </>
      ) : (
        <div className="kt-top">
          <h2 className="card-title">✈️ {t.name}</h2>
          <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog">
            {t.enter}
          </button>
        </div>
      )}
      {open && <TripSheet today={today} locale={l} onClose={() => setOpen(false)} onSubmit={submit} />}
    </section>
  );
}

function Row({ trip, today, l }: { trip: KoreaTrip; today: string; l: ForeignLocale }) {
  const t = KT[l];
  const q = koreaTripQuery(trip);
  const [sum, setSum] = useState<{ lo: number | null; hi: number | null; deals: number } | null>(null);
  useEffect(() => {
    const ctrl = new AbortController();
    fetch(`/api/korea-trip${q}&lang=${l}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((x) => x && !ctrl.signal.aborted && setSum(x as typeof sum))
      .catch(() => {});
    return () => ctrl.abort();
  }, [q, l]);
  const left = diffDays(today, trip.from);
  const parts = [rangeLabel(trip.from, tripEnd(trip), l)];
  if (sum?.hi != null && sum.lo != null) parts.push(`${t.day} ${sum.lo === sum.hi ? "" : `${sum.lo}${l === "en" ? "–" : "〜"}`}${sum.hi}${l === "en" ? "°C" : "°"}`);
  if (sum?.deals) parts.push(t.dealsN(sum.deals));
  return (
    <li>
      <Link href={localePath(l, "/trip") + q} prefetch={false} {...NO_FULL_AD} onClick={() => trackEvent("korea_trip_open")}>
        <span className="when">
          {left > 0 ? `D-${left}` : left === 0 ? "D-DAY" : `D+${-left}`}
          <small>{weekdayName(trip.from, l)}</small>
        </span>
        <span className="who">
          <b>✈️ {staysLabel(trip, l)}</b>
          <small>
            {parts.map((x, i) => (
              <span key={i}>
                {i > 0 && " · "}
                <span className="nb">{x}</span>
              </span>
            ))}
          </small>
        </span>
        <i aria-hidden>›</i>
      </Link>
    </li>
  );
}
