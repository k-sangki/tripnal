"use client";

import { useMemo, type ReactNode } from "react";
import { hikeHeadline, hikePacking, hikeReport, isKnps, KNPS_CONTROL_URL, sightText, type HikeReport } from "@/lib/hike";
import { addHike, removeHike, sameHike, type Hike } from "@/lib/hikes";
import { shortDate } from "@/lib/time";
import { trackEvent } from "@/lib/track";
import { codeIcon } from "@/lib/weather/codes";
import type { DayForecast, Slot } from "@/lib/weather/types";
import { PackCard } from "../PackCard";
import { ShareCard, useToast } from "../ShareCard";
import { TripCard, TripHead } from "../TripCard";
import { HikeDatePicker } from "./HikeDatePicker";
import { useHikes } from "./useHikeDays";

/** 캡처 창을 열 때 먼저 골라 둘 카드 이름 */
export const HIKE_CAPS = ["산행 날씨"];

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

/** 산 페이지의 산행 칸(?hike=): 시간대별 정상 날씨, 눈꽃·상고대, 하산, 챙길 것, 보내기. 같은 화면에서 펼친다 */
export function HikeCard({
  place,
  days,
  date,
  initial,
  today,
  onDate,
  onClose,
  onCapture,
}: {
  place: { slug: string; name: string; elevation?: number };
  days: DayForecast[];
  date: string | null;
  initial: string;
  today: string;
  /** keep: "내 산행"에 저장할지. 처음 넣을 때와, 저장해 둔 산행의 날짜를 바꿀 때 */
  onDate: (date: string, keep: boolean) => void;
  onClose: () => void;
  onCapture: () => void;
}) {
  const hikes = useHikes(today);
  const me: Hike | null = date ? { slug: place.slug, name: place.name, date } : null;
  const saved = me != null && hikes.some((x) => sameHike(x, me));
  return (
    <TripCard
      title="⛰️ 산행 날씨"
      cap={HIKE_CAPS[0]}
      onClose={onClose}
      picker={
        <HikeDatePicker
          today={today}
          initial={date ?? initial}
          onSubmit={(d) => {
            // 저장해 둔 산행의 날짜를 바꾸면 옛 날짜는 지운다
            if (me && saved) removeHike(me, today);
            onDate(d, me ? saved : true);
          }}
        />
      }
    >
      {me && <HikeResult me={me} saved={saved} elevation={place.elevation} days={days} today={today} onCapture={onCapture} />}
    </TripCard>
  );
}

function HikeResult({ me, saved, elevation, days, today, onCapture }: { me: Hike; saved: boolean; elevation?: number; days: DayForecast[]; today: string; onCapture: () => void }) {
  const { slug, date } = me;
  const r = useMemo(() => hikeReport(days, date), [days, date]);
  const items = useMemo(() => (r ? hikePacking(r) : []), [r]);
  const [toast, setToast] = useToast();
  const fall = r?.row[7] ?? 0;
  const rime = r?.row[8] ?? 0;

  return (
    <>
      <TripHead
        when={shortDate(date)}
        pill={elevation ? `정상 ${elevation.toLocaleString()}m` : undefined}
        line={r ? hikeHeadline(r) : "이 날 산행 시간 예보가 아직 없어요."}
        saved={saved}
        onSave={() => {
          if (saved) removeHike(me, today);
          else {
            addHike(me, today);
            trackEvent("hike_save");
          }
          setToast(saved ? "내 산행에서 뺐어요" : "등산 탭 '내 산행'에 저장했어요");
        }}
      />

      {r && (
        <section className="card">
          <h2 className="card-title">시간대별 정상</h2>
          <Hours r={r} />
        </section>
      )}

      {r && (rime >= 2 || fall >= 1) && (
        <section className="card">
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
        <section className="card">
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

      <PackCard items={items} />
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
