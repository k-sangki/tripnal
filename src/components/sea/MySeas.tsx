"use client";

import Link from "next/link";
import { useState } from "react";
import { NO_FULL_AD } from "@/lib/adSlots";
import { muldae } from "@/lib/muldae";
import { seaParts, type SeaRow } from "@/lib/seaDays";
import { addSea, removeSea } from "@/lib/seas";
import { shortDate } from "@/lib/time";
import { trackEvent } from "@/lib/track";
import { CityPick, type CityName } from "../overseas/CityPick";
import { Parts, SeaTimes } from "./SeaTimes";
import { useSeas } from "./useSeas";

/** 물때 탭 "내 바다": 저장한 항구의 오늘(항구 화면에서 날짜를 골라 저장했으면 그날) 물때와 파도 */
export function MySeas({ ports, today, rowOf }: { /** country 자리에 지역을 넣은 항구 목록 */ ports: CityName[]; today: string; rowOf: (slug: string, date: string) => SeaRow | null }) {
  const seas = useSeas(today);
  const [adding, setAdding] = useState(false);

  return (
    <section className="card hub-rank my-seas hub-gap">
      <div className="hub-head">
        <h2 className="card-title">내 바다</h2>
        <button type="button" className="no-capture" aria-expanded={adding} onClick={() => setAdding((x) => !x)}>
          {adding ? "닫기" : "+ 바다 넣기"}
        </button>
      </div>
      {adding && (
        <div className="round-add no-capture">
          <CityPick
            label="항구·해변"
            cities={ports}
            picked={null}
            onPick={(p) => {
              if (!p) return;
              addSea({ slug: p.slug, name: p.name }, today);
              trackEvent("sea_save", { from: "tide_home" });
              setAdding(false);
            }}
          />
        </div>
      )}
      {seas.length > 0 ? (
        <ul>
          {seas.map((s) => {
            const date = s.date ?? today;
            const row = rowOf(s.slug, date);
            return (
              <li key={s.slug}>
                <Link href={`/weather/${s.slug}?from=${date}&to=${date}`} prefetch={false} {...NO_FULL_AD}>
                  <span className="who">
                    <b>{s.name}</b>
                    <small>
                      <Parts items={[`${date === today ? "오늘" : shortDate(date)} ${muldae(date)}`, ...(row ? seaParts(row) : [])]} />
                    </small>
                  </span>
                  {row && <SeaTimes low={row[2]} high={row[3]} />}
                </Link>
                {adding && (
                  <button type="button" className="sea-off no-capture" aria-label={`${s.name} 빼기`} onClick={() => removeSea(s, today)}>
                    빼기
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        !adding && (
          <button type="button" className="round-empty no-capture" onClick={() => setAdding(true)}>
            🎣 항구를 넣고 오늘 만조·간조 보기
          </button>
        )
      )}
    </section>
  );
}
