"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type MouseEvent } from "react";
import { HEIGHTS, hikeDates, hikePicks, MAX_HIKE_COMPARE, mountainName, rankHikes, type HikePick, type HikeRow } from "@/lib/hike";
import { shortDate } from "@/lib/time";
import { trackEvent } from "@/lib/track";
import { ChipSelect } from "../hub/ChipSelect";
import { PickBar, PickButton } from "../hub/PickBar";
import { ChipRow } from "../hub/WeatherRank";
import { hikeOptions } from "./HikeDatePicker";

const FIRST = 7;
const MORE = 20;

interface Mountain {
  slug: string;
  name: string;
  region: string;
  elevation?: number;
}

/** 등산홈 "주말에 갈 산 비교": 날짜·바람·눈꽃·높이·지역으로 고른 산을 순서대로, 담아서 셋까지 비교 (SK 2026-12-26 시안) */
export function HikeRank<T extends Mountain>({
  mountains,
  regions,
  inRegion,
  today,
  first,
  state,
  rowOf,
}: {
  mountains: T[];
  regions: string[];
  inRegion: (x: T, region: string) => boolean;
  today: string;
  first: string;
  state: "loading" | "failed" | "ready";
  rowOf: (slug: string, date: string) => HikeRow | null;
}) {
  const router = useRouter();
  const dates = useMemo(() => hikeDates(today), [today]);
  const [chosen, setDate] = useState<string | null>(null);
  const date = chosen ?? first;
  const [wanted, setPick] = useState<HikePick>("calm");
  const choices = hikePicks(date);
  // 눈꽃을 켠 채 봄 날짜로 옮기면 전체로 돌아간다
  const pick = choices.some((c) => c.id === wanted) ? wanted : "all";
  const [heightId, setHeight] = useState("high");
  const height = HEIGHTS.find((h) => h.id === heightId)!;
  const [region, setRegion] = useState("");
  const [picks, setPicks] = useState<T[]>([]);
  const [open, setOpen] = useState(false);

  const list = useMemo(() => {
    const near = mountains.filter((m) => height.ok(m.elevation ?? 0) && (!region || inRegion(m, region)));
    return rankHikes(near, (slug) => rowOf(slug, date), pick);
  }, [mountains, height, region, inRegion, rowOf, date, pick]);

  const toggle = (m: T) => setPicks((xs) => (xs.some((x) => x.slug === m.slug) ? xs.filter((x) => x.slug !== m.slug) : [...xs, m].slice(-MAX_HIKE_COMPARE)));
  // 링크 주소는 산 페이지로 두고 누를 때만 날짜를 붙인다 (해외홈 TripRank와 같은 까닭: 날짜 주소를 검색 로봇이 따라가지 않게)
  const go = (e: MouseEvent<HTMLAnchorElement>, slug: string) => {
    trackEvent("rank_click", { kind: "hiking" });
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    router.push(`/weather/${slug}?hike=${date}`);
  };
  const listed = dates.some((d) => d.date === date);

  return (
    <section className="card hub-rank trip-rank hike-rank hub-gap">
      <h2 className="card-title">주말에 갈 산 비교</h2>
      <ChipRow label="날짜" chips={dates.map((d) => ({ id: d.date, label: d.label }))} value={date} onChange={setDate}>
        <ChipSelect label="날짜 고르기" text={listed ? "날짜 고르기" : shortDate(date)} on={!listed} options={hikeOptions(today)} value={date} onChange={setDate} />
      </ChipRow>
      <h3>어떤 산</h3>
      <ChipRow label="어떤 산" chips={choices} value={pick} onChange={setPick} />
      <h3>높이·지역</h3>
      <div className="hub-chips">
        <ChipSelect label="높이" text={height.label} on={heightId !== "all"} options={HEIGHTS} value={heightId} onChange={setHeight} />
        <ChipSelect label="지역" text={region || "전국"} on={!!region} options={[{ id: "", label: "전국" }, ...regions.map((r) => ({ id: r, label: r }))]} value={region} onChange={setRegion} />
      </div>
      {state !== "ready" || !list.length ? (
        <p className="hub-rank-empty" aria-live="polite">
          {state === "loading" ? "예보 불러오는 중…" : state === "failed" ? "예보를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요." : pick === "bloom" ? "이 날은 눈꽃·상고대 조건에 맞는 산이 없어요." : "조건에 맞는 산이 없어요."}
        </p>
      ) : (
        <ol>
          {list.slice(0, open ? MORE : FIRST).map(({ item: m, main, sub }, i) => (
            <li key={m.slug}>
              <Link href={`/weather/${m.slug}`} prefetch={false} onClick={(e) => go(e, m.slug)}>
                <span className="n">{i + 1}</span>
                <span className="who">
                  <b>{m.name}</b>
                  <small>
                    {m.region.split(/[ ·]/)[0]}
                    {m.elevation ? ` · ${m.elevation.toLocaleString()}m` : ""}
                  </small>
                </span>
                <span className="wx">
                  <b>{main}</b>
                  <small>{sub}</small>
                </span>
              </Link>
              <PickButton name={m.name} on={picks.some((x) => x.slug === m.slug)} onClick={() => toggle(m)} />
            </li>
          ))}
        </ol>
      )}
      {state === "ready" && list.length > FIRST && (
        <button type="button" className="hub-more" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? "접기 ▴" : "더 보기 ▾"}
        </button>
      )}
      {picks.length > 0 && (
        <PickBar
          names={picks.map((m) => mountainName(m.name)[0])}
          onCompare={() => {
            trackEvent("hike_compare");
            router.push(`/hiking/compare?d=${date}&c=${picks.map((m) => m.slug).join(",")}`);
          }}
        />
      )}
    </section>
  );
}
