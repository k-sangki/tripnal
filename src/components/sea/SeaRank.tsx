"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type MouseEvent } from "react";
import { rankSeas, SEA_PICKS, seaDates, seaParts, type SeaPick, type SeaRow } from "@/lib/seaDays";
import { shortDate } from "@/lib/time";
import { trackEvent } from "@/lib/track";
import { hikeOptions } from "../hiking/HikeDatePicker";
import { ChipSelect } from "../hub/ChipSelect";
import { useNearby } from "../hub/useNearby";
import { ChipRow } from "../hub/WeatherRank";
import { Parts, SeaTimes } from "./SeaTimes";

const FIRST = 5;
const MORE = 20;
/** 내 근처로 볼 곳 수 */
const NEAR = 12;

export interface Port {
  slug: string;
  name: string;
  region: string;
  aliases?: string[];
  lat: number;
  lon: number;
  sea: string;
}

/** 물때 탭 "날짜로 바다 비교": 날짜·바다·순서로 고른 항구와 그날 간조·만조 (SK 2026-12-29 시안) */
export function SeaRank({ ports, seas, today, first, state, rowOf }: { ports: Port[]; seas: { id: string; label: string }[]; today: string; /** 처음 골라 둘 날짜 */ first: string; state: "loading" | "failed" | "ready"; rowOf: (slug: string, date: string) => SeaRow | null }) {
  const router = useRouter();
  const dates = useMemo(() => seaDates(today), [today]);
  const [chosen, setDate] = useState<string | null>(null);
  const date = chosen ?? first;
  const [sea, setSea] = useState("west");
  const [pick, setPick] = useState<SeaPick>("wave");
  const [open, setOpen] = useState(false);
  const { near, locating, error, locate } = useNearby(ports, NEAR);

  const list = useMemo(() => {
    const spots = sea === "near" ? (near ?? []).map((n) => n.place) : ports.filter((p) => p.sea === sea);
    return rankSeas(spots, (slug) => rowOf(slug, date), pick);
  }, [sea, near, ports, rowOf, date, pick]);

  // 링크 주소는 항구 페이지로 두고 누를 때만 날짜를 붙인다 (날짜 주소를 검색 로봇이 따라가지 않게)
  const go = (e: MouseEvent<HTMLAnchorElement>, slug: string) => {
    trackEvent("rank_click", { kind: "sea" });
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    router.push(`/weather/${slug}?from=${date}&to=${date}`);
  };
  const listed = dates.some((d) => d.date === date);
  const locatingNear = sea === "near" && !near;

  return (
    <section className="card hub-rank trip-rank sea-rank hub-gap">
      <h2 className="card-title">날짜로 바다 비교</h2>
      <ChipRow label="날짜" chips={dates.map((d) => ({ id: d.date, label: d.label }))} value={date} onChange={setDate}>
        <ChipSelect label="날짜 고르기" text={listed ? "날짜 고르기" : shortDate(date)} on={!listed} options={hikeOptions(today)} value={date} onChange={setDate} />
      </ChipRow>
      <h3>바다</h3>
      <ChipRow
        label="바다"
        chips={[{ id: "near", label: "내 근처" }, ...seas]}
        value={sea}
        onChange={(id) => {
          setSea(id);
          if (id === "near" && !near) locate();
        }}
      />
      <h3>순서</h3>
      <ChipRow label="순서" chips={SEA_PICKS} value={pick} onChange={setPick} />
      {state !== "ready" || !list.length ? (
        <p className="hub-rank-empty" aria-live="polite">
          {locatingNear
            ? locating
              ? "가까운 바다 찾는 중…"
              : (error ?? "가까운 바다를 찾지 못했어요.")
            : state === "loading"
              ? "예보 불러오는 중…"
              : state === "failed"
                ? "예보를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요."
                : pick === "low"
                  ? "이 날은 해가 떠 있는 동안 물이 빠지는 곳이 없어요."
                  : "이 날 예보가 없어요."}
        </p>
      ) : (
        <ol>
          {list.slice(0, open ? MORE : FIRST).map(({ item: p, row }, i) => (
            <li key={p.slug}>
              <Link href={`/weather/${p.slug}`} prefetch={false} onClick={(e) => go(e, p.slug)}>
                <span className="n">{i + 1}</span>
                <span className="who">
                  <b>{p.name}</b>
                  <small>{p.region}</small>
                  <small>
                    <Parts items={seaParts(row, pick)} />
                  </small>
                </span>
                <SeaTimes low={row[2]} high={row[3]} />
              </Link>
            </li>
          ))}
        </ol>
      )}
      {state === "ready" && list.length > FIRST && (
        <button type="button" className="hub-more" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? "접기 ▴" : "더 보기 ▾"}
        </button>
      )}
    </section>
  );
}
