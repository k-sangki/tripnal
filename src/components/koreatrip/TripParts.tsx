"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { useToast } from "@/components/ShareCard";
import { NO_FULL_AD } from "@/lib/adSlots";
import { localePath, type ForeignLocale } from "@/lib/i18n";
import { addKoreaTrip, koreaTripQuery, removeKoreaTrip, toSaved, type KoreaTrip } from "@/lib/koreaTrip";
import type { TripDeal } from "@/lib/koreaTripServer";
import { trackEvent, trackShare } from "@/lib/track";
import { withUtm } from "@/lib/utm";
import { KT } from "./text";
import { TripSheet } from "./TripSheet";
import { useKoreaTrips } from "./useKoreaTrips";

/** 저장·일정 바꾸기 단추. trip이 없으면(주소가 비었거나 지난 여행) 일정 넣기만 */
export function TripActions({ trip, today, locale: l }: { trip: KoreaTrip | null; today: string; locale: ForeignLocale }) {
  const t = KT[l];
  const router = useRouter();
  const trips = useKoreaTrips(today);
  const [open, setOpen] = useState(false);
  const saved = !!trip && !!trips?.some((x) => koreaTripQuery(x) === koreaTripQuery(trip));
  const submit = (next: KoreaTrip) => {
    if (trip && saved) removeKoreaTrip(toSaved(trip), today);
    addKoreaTrip(toSaved(next), today);
    trackEvent("korea_trip_save", { kind: next.stays.map((s) => s.city).join("+") });
    setOpen(false);
    router.push(localePath(l, "/trip") + koreaTripQuery(next));
  };
  const toggle = () => {
    if (!trip) return;
    if (saved) return removeKoreaTrip(toSaved(trip), today);
    addKoreaTrip(toSaved(trip), today);
    trackEvent("korea_trip_save", { kind: trip.stays.map((s) => s.city).join("+") });
  };
  return (
    <div className="rd-pills no-capture">
      {trip && (
        <button type="button" className={saved ? "on" : undefined} aria-pressed={saved} onClick={toggle}>
          {saved ? t.saved : t.save}
        </button>
      )}
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog">
        {trip ? t.change : t.enter}
      </button>
      {open && <TripSheet today={today} locale={l} initial={trip && trip.from >= today ? trip : undefined} onClose={() => setOpen(false)} onSubmit={submit} />}
    </div>
  );
}

const FIRST = 3;

export function TripDealList({ title, deals, locale: l }: { title: string; deals: TripDeal[]; locale: ForeignLocale }) {
  const t = KT[l];
  const [open, setOpen] = useState(false);
  return (
    <section className="card kt-deals">
      <h2 className="card-title">{title}</h2>
      <ul>
        {deals.slice(0, open ? undefined : FIRST).map((d) => (
          <li key={d.id}>
            <Link href={`${localePath(l, "/deals")}#${d.id}`} prefetch={false} {...NO_FULL_AD} onClick={() => trackEvent("korea_trip_deal", { kind: d.id })}>
              {/* eslint-disable-next-line @next/next/no-img-element -- 정적 썸네일(public/deals) */}
              <img src={d.image} alt="" width={84} height={56} loading="lazy" decoding="async" />
              <span>
                <b>{d.title}</b>
                <small>{d.save}</small>
                <em className={d.tight ? undefined : "g"}>{d.tag}</em>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {deals.length > FIRST && (
        <button type="button" className="hub-more no-capture" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? t.fold : t.more(deals.length - FIRST)}
        </button>
      )}
    </section>
  );
}

const noop = () => () => {};

/** 같이 가는 사람에게: LINE(일·번체) 또는 기기 공유(영어), 링크 복사 */
export function TripSend({ path, text, locale: l }: { path: string; text: string; locale: ForeignLocale }) {
  const t = KT[l];
  const [toast, setToast] = useToast();
  const canShare = useSyncExternalStore(noop, () => typeof navigator.share === "function", () => false);
  const url = () => `${window.location.origin}${path}`;
  const line = () => {
    trackShare("line", "korea_trip");
    window.open(`https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(withUtm(url(), "line"))}&text=${encodeURIComponent(text)}`, "_blank", "noopener");
  };
  const share = () => {
    trackShare("link", "korea_trip");
    navigator.share({ title: text, url: url() }).catch(() => {});
  };
  const copy = async () => {
    trackShare("copy", "korea_trip");
    try {
      await navigator.clipboard.writeText(url());
      setToast(t.copied);
    } catch {
      setToast(t.copyFail);
    }
  };
  return (
    <section className="card no-capture">
      <h2 className="card-title">{t.send}</h2>
      <div className="rd-share">
        {l !== "en" && (
          <button type="button" className="line" onClick={line}>
            {t.line}
          </button>
        )}
        {l === "en" && canShare && (
          <button type="button" onClick={share}>
            {t.share}
          </button>
        )}
        <button type="button" onClick={copy}>
          {t.copy}
        </button>
      </div>
      {toast}
    </section>
  );
}
