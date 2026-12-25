"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { AD_SLOTS } from "@/lib/adSlots";
import { matchScore } from "@/lib/fuzzy";
import { dayChip, rankByWeather, weekendDays, type RankItem } from "@/lib/hubRank";
import { GolfCards, GolfFinder, useGolfDays, type GolfRegionRow } from "../GolfFinder";
import { ChipRow, WeatherRank } from "../hub/WeatherRank";
import { FoldForecast } from "../hub/FoldForecast";
import { HubMap } from "../hub/HubMap";
import { HubSearch } from "../hub/HubSearch";
import { useToday } from "../hub/useToday";
import { useNearby } from "../hub/useNearby";
import { TopAd } from "../TopAd";
import { MyRounds } from "./MyRounds";

const PARTS = [
  { id: 0, label: "1부" },
  { id: 1, label: "2부" },
  { id: 2, label: "3부" },
];

/** 골프 탭 홈(/golf, SK 2026-12-25 시안): 검색 → 내 라운드 → 주말 날씨 순위 → 지도 → 전국 골프장 보기 → 접어 둔 16일 예보 */
export function GolfHome({ regions, serverToday }: { regions: GolfRegionRow[]; serverToday: string }) {
  const router = useRouter();
  const today = useToday(serverToday);
  const all = useMemo(() => regions.flatMap((r) => r.courses), [regions]);
  const [text, setText] = useState("");
  const { near, locating, error, pick, locate, clear } = useNearby(all);
  const found = useMemo(() => {
    if (!text.trim()) return null;
    return all
      .map((c) => ({ c, s: matchScore(text, [c.name, c.region, ...(c.aliases ?? [])]) }))
      .filter((x) => x.s != null)
      .sort((a, b) => a.s! - b.s!)
      .map((x) => x.c);
  }, [text, all]);

  const days = useMemo(() => weekendDays(today), [today]);
  const [chosen, setDate] = useState<string | null>(null);
  const date = chosen ?? days[0];
  const [part, setPart] = useState(1);
  const golfDays = useGolfDays({ from: days[0], to: days[days.length - 1] }, true);
  const ranked = useMemo(() => {
    const d = golfDays?.data;
    const i = d ? d.dates.indexOf(date) : -1;
    if (!d || i < 0) return [];
    const items: RankItem[] = [];
    for (const c of all) {
      const row = d.courses[c.slug]?.[i]?.[part];
      if (!row) continue;
      const [code, rain, prob, gust, tMin, tMax] = row;
      items.push({ slug: c.slug, name: c.name, region: c.region, day: { code, rain, prob, gust, tMin, tMax, wave: null } });
    }
    return rankByWeather(items, "golf", "golf");
  }, [golfDays, all, date, part]);

  return (
    <>
      <HubSearch
        placeholder="골프장·지역 검색 (예: 남서울, 용인)"
        label="골프장 검색"
        value={text}
        onChange={setText}
        onEnter={() => found?.[0] && router.push(`/weather/${found[0].slug}`)}
        onLocate={locate}
        locating={locating}
        error={error}
      />
      {found && (
        <section className="card hub-gap">
          <h2 className="card-title">검색 결과 {found.length}곳</h2>
          {found.length ? (
            <GolfCards courses={found} />
          ) : (
            <p className="muted" style={{ margin: 0 }}>
              찾는 골프장이 없어요. 다른 이름이나 지역으로 검색해 보세요.
            </p>
          )}
        </section>
      )}
      {near && !found && (
        <section className="card hub-gap" id="near">
          <div className="hub-head">
            <h2 className="card-title">가까운 골프장</h2>
            <button type="button" className="no-capture" onClick={clear}>
              닫기
            </button>
          </div>
          <GolfCards courses={near.map((n) => n.place)} km={Object.fromEntries(near.map((n) => [n.place.slug, n.km]))} />
        </section>
      )}
      {/* 검색 중에는 결과만 보이게 아래를 숨긴다 (목록 링크는 문서에 그대로 있다) */}
      <div hidden={!!found}>
        <div className="hub-top">
          <div className="hub-a">
            <MyRounds courses={all} today={today} />
          </div>
          <div className="hub-b">
            <WeatherRank
              title="주말 골프장 날씨 순위"
              kind="golf"
              regions={regions.map((r) => r.short)}
              items={ranked}
              state={!golfDays ? "loading" : golfDays.failed ? "failed" : "ready"}
              night={part === 2}
            >
              <div className="hub-chip-line">
                <ChipRow label="날짜" chips={days.map((d) => ({ id: d, label: dayChip(d, today) }))} value={date} onChange={setDate} />
                <ChipRow label="시간대" chips={PARTS} value={part} onChange={setPart} />
              </div>
            </WeatherRank>
            <TopAd className="hub-ad" slot={AD_SLOTS.mid} fixed={{ width: 320, height: 100 }} />
          </div>
          <div className="hub-c">
            <HubMap
              label="이 근처 골프장 보기"
              onPick={(at) => {
                pick(at);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          </div>
        </div>
        <h1 className="hub-h1">⛳ 전국 골프장 보기</h1>
        <p className="sub" style={{ margin: "4px 0 12px" }}>
          {all.length}곳 · 지역·날씨로 골라 보고, 누르면 3시간 간격 예보를 볼 수 있어요
        </p>
        <GolfFinder regions={regions} today={today} />
      </div>
      <FoldForecast leisure="golf" />
    </>
  );
}
