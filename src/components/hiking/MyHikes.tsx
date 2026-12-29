"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { hikeBrief, type HikeRow } from "@/lib/hike";
import { addHike } from "@/lib/hikes";
import { dayAway } from "@/lib/teeTime";
import { shortDate, weekdayName } from "@/lib/time";
import { NO_FULL_AD } from "@/lib/adSlots";
import { trackEvent } from "@/lib/track";
import { CityPick, type CityName } from "../overseas/CityPick";
import { HikeDatePicker } from "./HikeDatePicker";
import { useHikes } from "./useHikeDays";

/** 등산홈 맨 위 "내 산행": 저장한 산행과 그날 정상 날씨, 산행 넣기 */
export function MyHikes({ mountains, today, first, rowOf }: { /** country 자리에 지역을 넣은 산 목록 */ mountains: CityName[]; today: string; /** 처음 골라 둘 날짜 */ first: string; rowOf: (slug: string, date: string) => HikeRow | null }) {
  const router = useRouter();
  const hikes = useHikes(today);
  const [adding, setAdding] = useState(false);
  const [picked, setPicked] = useState<CityName | null>(null);

  const open = (date: string) => {
    if (!picked) return;
    addHike({ slug: picked.slug, name: picked.name, date }, today);
    trackEvent("hike_open", { from: "hiking_home" });
    router.push(`/weather/${picked.slug}?hike=${date}`);
  };

  return (
    <section className="card my-rounds hub-gap">
      <div className="hub-head">
        <h2 className="card-title">내 산행</h2>
        <button type="button" className="no-capture" aria-expanded={adding} onClick={() => setAdding((x) => !x)}>
          {adding ? "닫기" : "+ 산행 넣기"}
        </button>
      </div>
      {adding && (
        <div className="round-add no-capture">
          <CityPick label="산" cities={mountains} picked={picked} onPick={setPicked} />
          <HikeDatePicker today={today} initial={first} disabled={!picked} onSubmit={open} />
        </div>
      )}
      {hikes.length > 0 ? (
        <ul className="round-list">
          {hikes.map((h) => {
            const row = rowOf(h.slug, h.date);
            return (
              <li key={`${h.slug} ${h.date}`}>
                <Link href={`/weather/${h.slug}?hike=${h.date}`} prefetch={false} {...NO_FULL_AD}>
                  <span className="when">
                    {dayAway(h.date, today)}
                    <br />
                    {weekdayName(h.date)}
                  </span>
                  <span className="who">
                    <b>{h.name}</b>
                    <small>{[shortDate(h.date), row && hikeBrief(row)].filter(Boolean).join(" · ")}</small>
                  </span>
                  <span aria-hidden>›</span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        !adding && (
          <button type="button" className="round-empty no-capture" onClick={() => setAdding(true)}>
            ⛰️ 산과 날짜를 넣고 산행 날씨 보기
          </button>
        )
      )}
    </section>
  );
}
