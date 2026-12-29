"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { AD_SLOTS } from "@/lib/adSlots";
import { matchScore } from "@/lib/fuzzy";
import { weekendDays } from "@/lib/hubRank";
import { addDays } from "@/lib/time";
import { MySeas } from "../sea/MySeas";
import { SeaRank, type Port } from "../sea/SeaRank";
import { useSeas } from "../sea/useSeas";
import { useSeaDays } from "../sea/useSeaDays";
import { TideBoard, type TideSea, type TideWeekDay } from "../TideBoard";
import { TopAd } from "../TopAd";
import { FoldForecast } from "./FoldForecast";
import { HubMap } from "./HubMap";
import { HubSearch } from "./HubSearch";
import { useNearby } from "./useNearby";
import { useHourPast, useToday } from "./useToday";

function PortCards({ list, note }: { list: Port[]; note?: (slug: string) => string }) {
  return (
    <nav className="ov-grid">
      {list.map((p) => (
        <Link key={p.slug} href={`/weather/${p.slug}`} className="ov-card" title={`${p.name} 물때·날씨`}>
          <span className="ov-name">
            <b>{p.name}</b>
          </span>
          <span className="ov-country">{p.region}</span>
          {note && <span className="golf-match">{note(p.slug)}</span>}
        </Link>
      ))}
    </nav>
  );
}

/** 물때 탭 홈(/tide, SK 2026-12-29 시안): 검색 → 내 바다 → 오늘 물때 → 날짜로 바다 비교 → 지도 → 바다별 물때표 → 접어 둔 16일 예보 */
export function SeaHome({ ports, seas, week, dateText, serverToday, title }: { ports: Port[]; seas: TideSea[]; week: TideWeekDay[]; dateText: string; serverToday: string; title: string }) {
  const router = useRouter();
  const today = useToday(serverToday);
  const [text, setText] = useState("");
  const { near, locating, error, pick, locate, clear } = useNearby(ports);
  const { state, rowOf } = useSeaDays();
  // 다가오는 주말. 주말 오후 3시가 지났으면 다음 날
  const late = useHourPast(15);
  const first = useMemo(() => {
    const [d] = weekendDays(today);
    return d === today && late ? addDays(today, 1) : d;
  }, [today, late]);
  const names = useMemo(() => ports.map(({ slug, name, region, aliases }) => ({ slug, name, country: region, aliases })), [ports]);
  const seasSaved = useSeas(today);
  /** 16일 예보에 먼저 보일 바다: 저장한 곳 → 보령 대천항 */
  const start = ports.find((p) => p.slug === seasSaved[0]?.slug) ?? ports.find((p) => p.slug === "boryeong");
  const found = useMemo(() => {
    if (!text.trim()) return null;
    return ports
      .map((c) => ({ c, s: matchScore(text, [c.name, c.region, ...(c.aliases ?? [])]) }))
      .filter((x) => x.s != null)
      .sort((a, b) => a.s! - b.s!)
      .map((x) => x.c);
  }, [text, ports]);

  return (
    <>
      <HubSearch
        placeholder="항구·섬·해변 검색"
        label="항구 검색"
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
            <PortCards list={found} />
          ) : (
            <p className="muted" style={{ margin: 0 }}>
              찾는 항구가 없어요. 다른 이름으로 찾거나 <Link href="/">메인에서 주소로 검색</Link>해 보세요.
            </p>
          )}
        </section>
      )}
      {near && !found && (
        <section className="card hub-gap">
          <div className="hub-head">
            <h2 className="card-title">가까운 바다</h2>
            <button type="button" className="no-capture" onClick={clear}>
              닫기
            </button>
          </div>
          <PortCards list={near.map((n) => n.place)} note={(s) => `${Math.round(near.find((n) => n.place.slug === s)!.km)}km`} />
        </section>
      )}
      <div hidden={!!found}>
        <MySeas ports={names} today={today} rowOf={rowOf} />
        <section className="card hub-gap">
          <h2 className="card-title">
            오늘은 <span className={`tide-mul ${week[0].tone ?? ""}`}>{week[0].name}</span>
          </h2>
          <ol className="tide-week">
            {week.map((d, i) => (
              <li key={d.date} className={[d.tone, i === 0 ? "now" : ""].filter(Boolean).join(" ")}>
                <small>{i === 0 ? "오늘" : d.label}</small>
                <b>{d.name}</b>
              </li>
            ))}
          </ol>
        </section>
        <SeaRank ports={ports} seas={seas.map(({ id, label }) => ({ id, label }))} today={today} first={first} state={state} rowOf={rowOf} />
        <TopAd slot={AD_SLOTS.mid} fixed={{ width: 320, height: 100 }} />
        <div className="hub-gap">
          <HubMap
            label="이 근처 바다 보기"
            onPick={(at) => {
              pick(at);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        </div>
        <h1 className="hub-h1">🌊 {title}</h1>
        <p className="sub" style={{ margin: "4px 0 0" }}>
          {ports.length}곳
        </p>
        <TideBoard seas={seas} week={week} dateText={dateText} />
      </div>
      <FoldForecast leisure="fishing" start={start && { slug: start.slug, name: start.name, lat: start.lat, lon: start.lon, address: start.region }} />
    </>
  );
}
