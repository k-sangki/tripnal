"use client";

import { useMemo, useState, type ReactNode } from "react";
import { hikeHeadline, hikePacking, hikeReport, isKnps, KNPS_CONTROL_URL, sightText, type HikeReport } from "@/lib/hike";
import { addHike, removeHike, sameHike, type Hike } from "@/lib/hikes";
import { dayAway } from "@/lib/teeTime";
import { shortDate } from "@/lib/time";
import { trackEvent } from "@/lib/track";
import { codeIcon } from "@/lib/weather/codes";
import type { DayForecast, Slot } from "@/lib/weather/types";
import { PackCard } from "../PackCard";
import { ShareCard, useToast } from "../ShareCard";
import { HikeDatePicker } from "./HikeDatePicker";
import { useHikes } from "./useHikeDays";

/** 캡처 창을 열 때 먼저 골라 둘 카드 이름 */
export const HIKE_CAPS = ["산행 날씨", "시간대별 정상", "눈꽃·상고대", "해와 하산", "챙길 것"];

const deg = (x: number | null) => (x == null ? "-" : `${Math.round(x)}°`);

/** 06~18시 정상 날씨를 3시간씩 네 칸으로. 바람이 뚜렷하게 약한 칸은 초록으로 */
function Hours({ r }: { r: HikeReport }) {
  const wet = r.walk.some((s) => (s.precip ?? 0) >= 0.1 || (s.snow ?? 0) >= 0.1);
  const snow = r.walk.some((s) => (s.snow ?? 0) >= 0.1);
  const top = Math.max(20, ...r.walk.map((s) => s.gust ?? 0));
  const row = (label: ReactNode, cell: (s: Slot) => ReactNode) => (
    <tr>
      <th scope="row">{label}</th>
      {r.walk.map((s) => (
        <td key={s.hour} className={s.hour === r.calm ? "calm" : undefined}>
          {cell(s)}
        </td>
      ))}
    </tr>
  );
  return (
    <table className="hk-hours">
      <thead>
        <tr>
          <td />
          {r.walk.map((s) => (
            <th key={s.hour} scope="col" className={s.hour === r.calm ? "calm" : undefined}>
              {String(s.hour).padStart(2, "0")}~{String(s.hour + 3).padStart(2, "0")}
              {s.hour === r.calm && <small>바람 약함</small>}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {row("하늘", (s) => (
          <span className="sky">{codeIcon(s.code)}</span>
        ))}
        {row("기온", (s) => deg(s.temp))}
        {row("체감", (s) => (
          <b>{deg(s.feels)}</b>
        ))}
        {row(
          <>
            돌풍
            <br />
            m/s
          </>,
          (s) => (
            <span className="gust">
              <b>{s.gust == null ? "-" : s.gust.toFixed(1)}</b>
              <i style={{ height: Math.round(((s.gust ?? 0) / top) * 48) }} />
            </span>
          ),
        )}
        {row(r.walk.some((s) => (s.temp ?? 9) <= 1) ? "눈" : "비", (s) => `${Math.round(s.precipProb ?? 0)}%`)}
        {wet && row(snow ? "눈 양" : "비 양", (s) => (snow ? `${s.snow ?? 0}cm` : `${s.precip ?? 0}mm`))}
        {row("시야", (s) => (s.visibility != null && s.visibility > 20 ? "20km↑" : sightText(s.visibility)))}
      </tbody>
    </table>
  );
}

/** 산 페이지의 산행 화면(?hike=): 시간대별 정상 날씨, 눈꽃·상고대, 하산, 챙길 것, 보내기 (SK 2026-12-26 시안) */
export function HikeView({
  place,
  days,
  date,
  today,
  onDate,
  onCapture,
}: {
  place: { slug: string; name: string; elevation?: number };
  days: DayForecast[];
  date: string;
  today: string;
  /** keep: 저장해 둔 산행의 날짜를 바꾸는 것이면 새 날짜도 저장한다 */
  onDate: (date: string, keep: boolean) => void;
  onCapture: () => void;
}) {
  const { slug, name, elevation } = place;
  const r = useMemo(() => hikeReport(days, date), [days, date]);
  const items = useMemo(() => (r ? hikePacking(r) : []), [r]);
  const hikes = useHikes(today);
  const me: Hike = { slug, name, date };
  const saved = hikes.some((x) => sameHike(x, me));
  const [editing, setEditing] = useState(false);
  const [toast, setToast] = useToast();
  const fall = r?.row[7] ?? 0;
  const rime = r?.row[8] ?? 0;

  return (
    <>
      <section className="rd-hero" data-cap={HIKE_CAPS[0]}>
        <div className="rd-top">
          <span>⛰️ 산행 날씨</span>
          <span>{dayAway(date, today)}</span>
        </div>
        <h1>{name}</h1>
        <p className="rd-tee">
          {shortDate(date)}
          {elevation ? ` · 정상 ${elevation.toLocaleString()}m` : ""}
        </p>
        <p className="rd-do">{r ? hikeHeadline(r) : "이 날 산행 시간 예보가 아직 없어요."}</p>
        <div className="rd-pills">
          <button type="button" className="no-capture" aria-expanded={editing} onClick={() => setEditing((x) => !x)}>
            날짜 바꾸기
          </button>
          <button
            type="button"
            className="no-capture"
            aria-pressed={saved}
            onClick={() => {
              if (saved) removeHike(me, today);
              else {
                addHike(me, today);
                trackEvent("hike_save");
              }
              setToast(saved ? "내 산행에서 뺐어요" : "등산 탭 '내 산행'에 저장했어요");
            }}
          >
            {saved ? "★ 저장됨" : "☆ 저장"}
          </button>
        </div>
        {editing && (
          <div className="rd-edit no-capture">
            <HikeDatePicker
              today={today}
              initial={date}
              onSubmit={(d) => {
                // 저장해 둔 산행의 날짜를 바꾸면 옛 날짜는 지운다
                if (saved) removeHike(me, today);
                setEditing(false);
                onDate(d, saved);
              }}
            />
          </div>
        )}
      </section>

      {r && (
        <section className="card" data-cap={HIKE_CAPS[1]}>
          <h2 className="card-title">시간대별 정상</h2>
          <Hours r={r} />
        </section>
      )}

      {r && (rime >= 2 || fall >= 1) && (
        <section className="card" data-cap={HIKE_CAPS[2]}>
          <h2 className="card-title">눈꽃·상고대</h2>
          <div className="hk-bloom">
            <div>
              <b>{deg(r.morning)}</b>
              아침 정상 기온
            </div>
            <div>
              <b>{r.dawnVisibility != null && r.dawnVisibility <= 1 ? "구름 속" : "구름 밖"}</b>
              새벽 시야 {sightText(r.dawnVisibility)}
            </div>
            <div>
              <b>{Math.round(fall)}cm</b>
              {r.sinceYesterday ? "전날부터" : "새벽부터"} 온 눈
            </div>
          </div>
        </section>
      )}

      {r?.down && (
        <section className="card" data-cap={HIKE_CAPS[3]}>
          <h2 className="card-title">해와 하산</h2>
          <div className="nv-tiles hk-sun">
            <div>
              🌅 해 뜨는 때
              <b>{r.sunrise ?? "-"}</b>
            </div>
            <div>
              🌇 해 지는 때
              <b>{r.sunset}</b>
            </div>
            <div>
              🥾 하산 끝
              <b>{r.down}까지</b>해 지기 1시간 전
            </div>
          </div>
        </section>
      )}

      <PackCard items={items} cap={HIKE_CAPS[4]} />
      <ShareCard title="같이 갈 사람에게 보내기" path={`/weather/${slug}?hike=${date}`} kind="hike" onCapture={onCapture}>
        {isKnps(slug) && (
          <a className="rd-control" href={KNPS_CONTROL_URL} target="_blank" rel="noopener noreferrer">
            탐방로 통제 확인 (국립공원공단) ↗
          </a>
        )}
      </ShareCard>
      {toast}
    </>
  );
}
