"use client";

import { useMemo } from "react";
import { addRound, removeRound, sameRound, type Round } from "@/lib/rounds";
import { headline, hm, packing, roundReport, teeParam, type HalfWeather, type Tee } from "@/lib/teeTime";
import { shortDate } from "@/lib/time";
import { trackEvent } from "@/lib/track";
import { codeIcon, windDir } from "@/lib/weather/codes";
import type { DayForecast } from "@/lib/weather/types";
import { PackCard } from "../PackCard";
import { ShareCard, useToast } from "../ShareCard";
import { TripCard, TripHead } from "../TripCard";
import { TeePicker } from "./TeePicker";
import { useRounds } from "./useRounds";

/** 캡처 창을 열 때 먼저 골라 둘 카드 이름 */
export const ROUND_CAPS = ["티타임 날씨"];

const range = (a: number | null, b: number | null) => (a == null || b == null ? "-" : a === b ? `${a}°` : `${a}~${b}°`);

function Half({ name, w, from, to }: { name: string; w: HalfWeather | null; from: number; to: number }) {
  return (
    <div className="rd-half">
      {w && (
        <span className="rd-ico" aria-hidden>
          {codeIcon(w.code, w.isDay)}
        </span>
      )}
      <b>{name}</b>
      <small>
        {hm(from)}~{hm(to)}
      </small>
      {w ? (
        <dl>
          <dt>기온</dt>
          <dd>{range(w.tMin, w.tMax)}</dd>
          <dt>체감</dt>
          <dd className={(w.feelsMin ?? 0) <= -5 ? "cold" : (w.feelsMax ?? 0) >= 31 ? "hot" : undefined}>{range(w.feelsMin, w.feelsMax)}</dd>
          <dt>{w.snow ? "눈" : "비"}</dt>
          <dd className={(w.prob ?? 0) >= 60 || w.rain >= 1 ? "cold" : undefined}>
            {w.rain}mm{w.prob == null ? "" : ` · ${Math.round(w.prob)}%`}
          </dd>
          <dt>돌풍</dt>
          <dd className={(w.gust ?? 0) >= 10 ? "hot" : undefined}>
            {w.gust == null ? "-" : `${w.gust}m/s`}
            {w.windDir == null ? "" : ` ${windDir(w.windDir)}`}
          </dd>
        </dl>
      ) : (
        <p className="muted">이 시간 예보가 없어요</p>
      )}
    </div>
  );
}

/** 골프장 페이지의 티타임 칸(?tee=): 티오프·종료 예상, 전반·후반 날씨, 챙길 것, 동반자에게 보내기. 같은 화면에서 펼친다 */
export function TeeCard({
  name,
  slug,
  days,
  tee,
  initialDate,
  today,
  onTee,
  onClose,
  onCapture,
}: {
  name: string;
  slug: string;
  days: DayForecast[];
  tee: Tee | null;
  initialDate: string;
  today: string;
  /** keep: "내 라운드"에 저장할지. 처음 넣을 때와, 저장해 둔 라운드의 시각을 바꿀 때 */
  onTee: (tee: string, keep: boolean) => void;
  onClose: () => void;
  onCapture: () => void;
}) {
  const rounds = useRounds(today);
  const me: Round | null = tee && { slug, name, tee: teeParam(tee) };
  const saved = me != null && rounds.some((x) => sameRound(x, me));
  return (
    <TripCard
      title="⛳ 티타임 날씨"
      cap={ROUND_CAPS[0]}
      onClose={onClose}
      picker={
        <TeePicker
          today={today}
          initial={tee}
          initialDate={initialDate}
          onSubmit={(t) => {
            // 저장해 둔 라운드의 시각을 바꾸면 옛 시각은 지운다
            if (me && saved) removeRound(me, today);
            onTee(t, me ? saved : true);
          }}
        />
      }
    >
      {tee && me && <RoundResult me={me} saved={saved} days={days} tee={tee} today={today} onCapture={onCapture} />}
    </TripCard>
  );
}

function RoundResult({ me, saved, days, tee, today, onCapture }: { me: Round; saved: boolean; days: DayForecast[]; tee: Tee; today: string; onCapture: () => void }) {
  const r = useMemo(() => roundReport(days, tee), [days, tee]);
  const items = useMemo(() => packing(r), [r]);
  const [toast, setToast] = useToast();

  // 시간 막대: 티오프 정시부터 끝난 뒤 정시까지, 곧 해가 지면 일몰까지
  const { front, back } = r.plan;
  const start = Math.floor(tee.min / 60) * 60;
  const late = r.sunset != null && r.sunset > r.finish && r.sunset <= r.finish + 90 ? r.sunset + 20 : r.finish + 15;
  const end = Math.ceil(late / 60) * 60;
  const pos = (m: number) => Math.min(100, Math.max(0, ((m - start) / (end - start)) * 100));
  const inBar = (m: number | null): m is number => m != null && m > start && m < end;
  const DAY = "#e3f1ff";
  const NIGHT = "#3a4468";
  const sky =
    r.sunset == null || r.sunrise == null
      ? DAY
      : inBar(r.sunrise)
        ? `linear-gradient(90deg, ${NIGHT} ${pos(r.sunrise - 30)}%, ${DAY} ${pos(r.sunrise + 10)}%)`
        : inBar(r.sunset)
          ? `linear-gradient(90deg, ${DAY} ${pos(r.sunset - 15)}%, ${NIGHT} ${pos(r.sunset + 15)}%)`
          : tee.min >= r.sunset
            ? NIGHT
            : DAY;
  const mark = inBar(r.sunset) ? { at: r.sunset, text: `🌇 일몰 ${hm(r.sunset)}` } : inBar(r.sunrise) ? { at: r.sunrise, text: `🌅 일출 ${hm(r.sunrise)}` } : null;
  const label = (m: number) => ({ left: `${Math.min(95, Math.max(5, pos(m)))}%` });

  return (
    <>
      <TripHead
        when={`${shortDate(tee.date)} ${hm(tee.min)} 티오프`}
        pill={`${hm(r.finish)}쯤 종료 예상`}
        line={headline(r)}
        saved={saved}
        onSave={() => {
          if (saved) removeRound(me, today);
          else {
            addRound(me, today);
            trackEvent("tee_save");
          }
          setToast(saved ? "내 라운드에서 뺐어요" : "골프 탭 '내 라운드'에 저장했어요");
        }}
      />
        <div className="rd-bar" style={{ background: sky }}>
          <i className="front" style={{ left: `${pos(tee.min)}%`, width: `${pos(front.to) - pos(tee.min)}%` }}>
            전반 9홀
          </i>
          <i style={{ left: `${pos(back.from)}%`, width: `${pos(r.finish) - pos(back.from)}%` }}>후반 9홀</i>
          <u style={label(tee.min)}>{hm(tee.min)}</u>
          <u style={label(back.from)}>{hm(back.from)}</u>
          <u style={label(r.finish)}>{hm(r.finish)}</u>
          {mark && <s style={{ left: `${Math.min(88, Math.max(12, pos(mark.at)))}%` }}>{mark.text}</s>}
        </div>
        <div className="rd-halves">
          <Half name="전반" w={r.front} from={tee.min} to={front.to} />
          <Half name="후반" w={r.back} from={back.from} to={back.to} />
        </div>
      <PackCard items={items} />
      <ShareCard title="동반자에게 보내기" path={`/weather/${me.slug}?tee=${me.tee}`} kind="tee" onCapture={onCapture} />
      {toast}
    </>
  );
}
