"use client";

import { useEffect, useMemo, useState } from "react";
import { loadKakaoShare, sendKakao } from "@/lib/kakaoShare";
import { addRound, removeRound, sameRound, type Round } from "@/lib/rounds";
import { dayAway, headline, hm, packing, roundReport, teeParam, type HalfWeather, type Tee } from "@/lib/teeTime";
import { shortDate } from "@/lib/time";
import { trackEvent, trackShare } from "@/lib/track";
import { withUtm } from "@/lib/utm";
import { codeIcon, windDir } from "@/lib/weather/codes";
import type { DayForecast } from "@/lib/weather/types";
import { TeePicker } from "./TeePicker";
import { useRounds } from "./useRounds";

/** 캡처 창을 열 때 먼저 골라 둘 카드 이름 */
export const ROUND_CAPS = ["라운드 날씨", "전반·후반 날씨", "챙길 것"];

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

/** 골프장 페이지의 티타임 화면(?tee=): 티오프·종료 예상, 전반·후반 날씨, 챙길 것, 동반자에게 보내기 (SK 2026-12-25 시안) */
export function RoundView({
  name,
  slug,
  days,
  tee,
  today,
  onTee,
  onCapture,
}: {
  name: string;
  slug: string;
  days: DayForecast[];
  tee: Tee;
  today: string;
  /** keep: 저장해 둔 라운드의 시각을 바꾸는 것이면 새 시각도 저장한다 */
  onTee: (tee: string, keep: boolean) => void;
  onCapture: () => void;
}) {
  const r = useMemo(() => roundReport(days, tee), [days, tee]);
  const items = useMemo(() => packing(r), [r]);
  const rounds = useRounds(today);
  const me: Round = { slug, name, tee: teeParam(tee) };
  const saved = rounds.some((x) => sameRound(x, me));
  const [editing, setEditing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [kakao, setKakao] = useState<Awaited<ReturnType<typeof loadKakaoShare>> | null>(null);

  // 카톡 공유 도구는 미리 받아 둔다 (누른 뒤에 받으면 카톡이 안 열리는 폰이 있다)
  useEffect(() => {
    let off = false;
    loadKakaoShare()
      .then((k) => !off && setKakao(k))
      .catch(() => {});
    return () => {
      off = true;
    };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2000);
    return () => clearTimeout(t);
  }, [toast]);

  const url = () => `${window.location.origin}/weather/${slug}?tee=${teeParam(tee)}`;
  const copy = async () => {
    trackShare("link", "tee");
    try {
      await navigator.clipboard.writeText(url());
      setToast("링크가 복사되었습니다");
    } catch {
      setToast("복사하지 못했어요. 주소창의 주소를 복사해 주세요");
    }
  };
  const talk = () => {
    if (!kakao) return;
    trackShare("kakao", "tee");
    try {
      sendKakao(kakao, withUtm(url(), "kakao"));
    } catch {
      setToast("카카오톡을 열지 못했어요");
    }
  };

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
      <section className="rd-hero" data-cap={ROUND_CAPS[0]}>
        <div className="rd-top">
          <span>⛳ 라운드 날씨</span>
          <span>{dayAway(tee.date, today)}</span>
        </div>
        <h1>{name}</h1>
        <p className="rd-tee">
          {shortDate(tee.date)} {hm(tee.min)} 티오프
        </p>
        <p className="rd-do">{headline(r)}</p>
        <div className="rd-pills">
          <span className="on">{hm(r.finish)}쯤 종료 예상</span>
          <button type="button" className="no-capture" aria-expanded={editing} onClick={() => setEditing((x) => !x)}>
            티타임 바꾸기
          </button>
          <button
            type="button"
            className="no-capture"
            aria-pressed={saved}
            onClick={() => {
              if (saved) removeRound(me, today);
              else {
                addRound(me, today);
                trackEvent("tee_save");
              }
              setToast(saved ? "내 라운드에서 뺐어요" : "골프 탭 '내 라운드'에 저장했어요");
            }}
          >
            {saved ? "★ 저장됨" : "☆ 저장"}
          </button>
        </div>
        {editing && (
          <div className="rd-edit no-capture">
            <TeePicker
              today={today}
              initial={tee}
              onSubmit={(t) => {
                // 저장해 둔 라운드의 시각을 바꾸면 옛 시각은 지운다
                if (saved) removeRound(me, today);
                setEditing(false);
                onTee(t, saved);
              }}
            />
          </div>
        )}
      </section>

      <section className="card" data-cap={ROUND_CAPS[1]}>
        <h2 className="card-title">전반·후반 날씨</h2>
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
      </section>

      {items.length > 0 && (
        <section className="card" data-cap={ROUND_CAPS[2]}>
          <h2 className="card-title">챙길 것</h2>
          <ul className="rd-pack">
            {items.map((x) => (
              <li key={x.title}>
                <span aria-hidden>{x.icon}</span>
                <div>
                  <b>{x.title}</b>
                  <br />
                  {x.why}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card no-capture">
        <h2 className="card-title">동반자에게 보내기</h2>
        <div className="rd-share">
          {kakao && (
            <button type="button" className="talk" onClick={talk}>
              카카오톡
            </button>
          )}
          <button type="button" onClick={copy}>
            링크 복사
          </button>
          <button type="button" onClick={onCapture}>
            📸 캡처
          </button>
        </div>
      </section>
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
}
