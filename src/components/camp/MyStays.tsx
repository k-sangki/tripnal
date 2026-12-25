"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { campBrief, campReport, parseNight } from "@/lib/campNight";
import { fetchForecast } from "@/lib/forecastClient";
import { matchScore } from "@/lib/fuzzy";
import { addStay } from "@/lib/stays";
import { dayAway } from "@/lib/teeTime";
import { shortDate } from "@/lib/time";
import { trackEvent } from "@/lib/track";
import type { CampRow } from "./CampingHome";
import { NightPicker } from "./NightPicker";
import { useStays } from "./useStays";

/** 예보까지 붙여 보여 줄 캠핑 수 */
const WITH_WEATHER = 3;

/** 캠핑홈 맨 위 "내 캠핑": 저장한 1박과 그 밤 날씨, 날짜 넣기 */
export function MyStays({ camps, today, firstNight }: { camps: CampRow[]; today: string; firstNight: string }) {
  const router = useRouter();
  const stays = useStays(today);
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");
  const [picked, setPicked] = useState<CampRow | null>(null);
  const [brief, setBrief] = useState<Record<string, string>>({});
  const bySlug = useMemo(() => new Map(camps.map((c) => [c.slug, c])), [camps]);
  const hits = useMemo(() => {
    if (picked || !text.trim()) return [];
    return camps
      .map((c) => ({ c, s: matchScore(text, [c.name, c.region, ...(c.aliases ?? [])]) }))
      .filter((x) => x.s != null)
      .sort((a, b) => a.s! - b.s!)
      .slice(0, 5)
      .map((x) => x.c);
  }, [picked, text, camps]);

  useEffect(() => {
    const ctrl = new AbortController();
    for (const s of stays.slice(0, WITH_WEATHER)) {
      const c = bySlug.get(s.slug);
      if (!c || !parseNight(s.night, today)) continue;
      fetchForecast(c, ctrl.signal)
        .then((f) => setBrief((m) => ({ ...m, [`${s.slug} ${s.night}`]: campBrief(campReport(f.days, s.night, c.lat, c.lon)) })))
        .catch(() => {});
    }
    return () => ctrl.abort();
  }, [stays, bySlug, today]);

  const open = (night: string) => {
    if (!picked) return;
    addStay({ slug: picked.slug, name: picked.name, night }, today);
    trackEvent("night_open", { from: "camping_home" });
    router.push(`/weather/${picked.slug}?night=${night}`);
  };

  return (
    <section className="card my-rounds">
      <div className="hub-head">
        <h2 className="card-title">내 캠핑</h2>
        <button type="button" className="no-capture" aria-expanded={adding} onClick={() => setAdding((x) => !x)}>
          {adding ? "닫기" : "+ 날짜 넣기"}
        </button>
      </div>
      {adding && (
        <div className="round-add no-capture">
          <input
            type="search"
            placeholder="캠핑장 이름"
            aria-label="갈 캠핑장"
            autoFocus
            value={picked ? picked.name : text}
            onChange={(e) => {
              setPicked(null);
              setText(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && hits[0]) setPicked(hits[0]);
            }}
          />
          {hits.length > 0 && (
            <ul>
              {hits.map((c) => (
                <li key={c.slug}>
                  <button type="button" onClick={() => setPicked(c)}>
                    <b>{c.name}</b> <small>{c.region}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <NightPicker today={today} initial={firstNight} disabled={!picked} onSubmit={open} />
        </div>
      )}
      {stays.length > 0 ? (
        <ul className="round-list">
          {stays.map((s) => (
            <li key={`${s.slug} ${s.night}`}>
              <Link href={`/weather/${s.slug}?night=${s.night}`} prefetch={false}>
                <span className="when">
                  {dayAway(s.night, today)}
                  <br />
                  1박
                </span>
                <span className="who">
                  <b>{s.name}</b>
                  <small>{[shortDate(s.night), brief[`${s.slug} ${s.night}`]].filter(Boolean).join(" · ")}</small>
                </span>
                <span aria-hidden>›</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        !adding && (
          <button type="button" className="round-empty no-capture" onClick={() => setAdding(true)}>
            🏕️ 캠핑 날짜를 넣고 설치·밤·철수 날씨 보기
          </button>
        )
      )}
    </section>
  );
}
