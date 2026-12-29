"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { fetchForecast } from "@/lib/forecastClient";
import { matchScore } from "@/lib/fuzzy";
import { weekendDays } from "@/lib/hubRank";
import { addRound } from "@/lib/rounds";
import { dayAway, parseTee, roundBrief, roundReport } from "@/lib/teeTime";
import { shortDate } from "@/lib/time";
import { NO_FULL_AD } from "@/lib/adSlots";
import { trackEvent } from "@/lib/track";
import type { GolfRow } from "../GolfFinder";
import { TeePicker } from "./TeePicker";
import { useRounds } from "./useRounds";

/** 예보까지 붙여 보여 줄 라운드 수 */
const WITH_WEATHER = 3;

/** 골프홈 맨 위 "내 라운드": 저장한 티타임과 그 시각 날씨, 티타임 넣기 */
export function MyRounds({ courses, today }: { courses: GolfRow[]; today: string }) {
  const router = useRouter();
  const rounds = useRounds(today);
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");
  const [picked, setPicked] = useState<GolfRow | null>(null);
  const [brief, setBrief] = useState<Record<string, string>>({});
  const bySlug = useMemo(() => new Map(courses.map((c) => [c.slug, c])), [courses]);
  const hits = useMemo(() => {
    if (picked || !text.trim()) return [];
    return courses
      .map((c) => ({ c, s: matchScore(text, [c.name, c.region, ...(c.aliases ?? [])]) }))
      .filter((x) => x.s != null)
      .sort((a, b) => a.s! - b.s!)
      .slice(0, 5)
      .map((x) => x.c);
  }, [picked, text, courses]);

  useEffect(() => {
    const ctrl = new AbortController();
    for (const r of rounds.slice(0, WITH_WEATHER)) {
      const c = bySlug.get(r.slug);
      const tee = parseTee(r.tee, today);
      if (!c || !tee) continue;
      fetchForecast(c, ctrl.signal)
        .then((f) => setBrief((m) => ({ ...m, [`${r.slug} ${r.tee}`]: roundBrief(roundReport(f.days, tee)) })))
        .catch(() => {});
    }
    return () => ctrl.abort();
  }, [rounds, bySlug, today]);

  const open = (tee: string) => {
    if (!picked) return;
    addRound({ slug: picked.slug, name: picked.name, tee }, today);
    trackEvent("tee_open", { from: "golf_home" });
    router.push(`/weather/${picked.slug}?tee=${tee}`);
  };

  return (
    <section className="card my-rounds">
      <div className="hub-head">
        <h2 className="card-title">내 라운드</h2>
        <button type="button" className="no-capture" aria-expanded={adding} onClick={() => setAdding((x) => !x)}>
          {adding ? "닫기" : "+ 티타임 넣기"}
        </button>
      </div>
      {adding && (
        <div className="round-add no-capture">
          <input
            type="search"
            placeholder="골프장 이름"
            aria-label="라운드할 골프장"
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
          <TeePicker today={today} initialDate={weekendDays(today)[0]} disabled={!picked} onSubmit={open} />
        </div>
      )}
      {rounds.length > 0 ? (
        <ul className="round-list">
          {rounds.map((r) => (
            <li key={`${r.slug} ${r.tee}`}>
              <Link href={`/weather/${r.slug}?tee=${r.tee}`} prefetch={false} {...NO_FULL_AD}>
                <span className="when">
                  {dayAway(r.tee.slice(0, 10), today)}
                  <br />
                  {r.tee.slice(11)}
                </span>
                <span className="who">
                  <b>{r.name}</b>
                  <small>{[shortDate(r.tee.slice(0, 10)), brief[`${r.slug} ${r.tee}`]].filter(Boolean).join(" · ")}</small>
                </span>
                <span aria-hidden>›</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        !adding && (
          <button type="button" className="round-empty no-capture" onClick={() => setAdding(true)}>
            ⛳ 티오프 시각을 넣고 전반·후반 날씨 보기
          </button>
        )
      )}
    </section>
  );
}
