"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { SLOGAN } from "@/lib/brand";
import type { Leisure } from "@/lib/leisure";
import { weekday, weekdayKo } from "@/lib/time";
import { fetchForecast } from "@/lib/forecastClient";
import { trackEvent, trackShare } from "@/lib/track";
import { dayVerdict, golfParts, luckTitle, verdictDay, type VerdictLevel } from "@/lib/verdict";
import { codeIcon, codeInfo } from "@/lib/weather/codes";
import type { DayForecast } from "@/lib/weather/types";
import { captureElement } from "./CaptureSheet";
import { QueryLink } from "@/components/QueryLink";

/** 같은 레저의 가까운 장소 (서버에서 거리순으로 넘긴다) */
export interface NearbyPlace {
  slug: string;
  name: string;
  lat: number;
  lon: number;
  elevation?: number;
  km: number;
}

const RANK: Record<VerdictLevel, number> = { go: 0, meh: 1, stop: 2 };
const DOT: Record<VerdictLevel, string> = { go: "🟢", meh: "🟡", stop: "🔴" };

interface Props {
  nearby?: NearbyPlace[];
  days: DayForecast[];
  leisure: Leisure;
  placeName: string;
  today: string;
  /** 공유 링크로 들어왔을 때 고를 날짜 (?vd=) */
  initialDate: string | null;
  /** 날짜를 직접 골랐을 때 (주소에 담아 공유 링크의 미리보기가 그날 판정이 되게) */
  onPick?: (date: string) => void;
  /** 예보가 아직 흔들리는 날: 날씨 변화 알림 켜기 */
  onAlert?: () => void;
}

const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;

/** 처음 고를 날: 공유받은 날 → 다가오는 토요일 → 오늘 이후 첫날 */
function pickDefault(days: DayForecast[], today: string, initial: string | null): string | null {
  if (initial && days.some((d) => d.date === initial)) return initial;
  const ahead = days.filter((d) => d.date >= today);
  return (ahead.find((d) => weekday(d.date) === 6) ?? ahead[0] ?? days[0])?.date ?? null;
}

/** "가도 될까?" 판정 카드 (예보표 위). 근거 숫자를 칩으로 같이 보여준다 */
export function VerdictCard({ days, leisure, placeName, today, initialDate, nearby, onPick, onAlert }: Props) {
  const [date, setDate] = useState(() => pickDefault(days, today, initialDate));
  const [toast, setToast] = useState<string | null>(null);
  /** 가까운 곳 예보 (날짜별 하루 요약). 판정이 나쁜 날을 처음 볼 때 한 번만 받는다 */
  const [alts, setAlts] = useState<Record<string, DayForecast[]> | null>(null);
  const [wantAlts, setWantAlts] = useState(false);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 1800);
    return () => clearTimeout(t);
  }, [toast]);

  // 기간을 바꿔 고른 날이 빠지면 다시 고른다
  const day = days.find((d) => d.date === date) ?? days.find((d) => d.date === pickDefault(days, today, null));
  const v = useMemo(() => (day ? dayVerdict(verdictDay(day), leisure.id, leisure.group) : null), [day, leisure]);
  const parts = useMemo(() => (day && leisure.id === "golf" ? golfParts(day, leisure.id, leisure.group) : null), [day, leisure]);
  const needAlts = !!v && v.level !== "go" && !!nearby?.length;
  // 렌더 중 바로 받지 않고, 나쁜 날을 한 번이라도 보면 그때부터 받는다
  if (needAlts && !wantAlts) setWantAlts(true);

  useEffect(() => {
    if (!wantAlts || !nearby?.length) return;
    const ctrl = new AbortController();
    Promise.all(nearby.map((p) => fetchForecast(p, ctrl.signal).then((f) => [p.slug, f.days] as const).catch(() => null))).then((rows) => {
      if (!ctrl.signal.aborted) setAlts(Object.fromEntries(rows.filter((r) => r != null)));
    });
    return () => ctrl.abort();
  }, [wantAlts, nearby]);

  // 같은 날, 여기보다 판정이 좋은 가까운 곳 (좋은 순 → 가까운 순, 3곳)
  const better = useMemo(() => {
    if (!v || v.level === "go" || !alts || !nearby || !day) return null;
    return nearby
      .map((p) => {
        const d = alts[p.slug]?.find((x) => x.date === day.date);
        return d ? { p, level: dayVerdict(verdictDay(d), leisure.id, leisure.group).level } : null;
      })
      .filter((x): x is { p: NearbyPlace; level: VerdictLevel } => !!x && RANK[x.level] < RANK[v.level])
      .sort((a, b) => RANK[a.level] - RANK[b.level] || a.p.km - b.p.km)
      .slice(0, 3);
  }, [v, alts, nearby, day, leisure]);

  if (!day || !v) return null;
  const luck = luckTitle(v, `${placeName}|${day.date}|${leisure.id}`);

  // 판정 카드만 그림으로 떠서 클립보드에 넣는다 (카톡·블로그에 바로 붙여넣기)
  const capture = async () => {
    const el = ref.current;
    if (!el) return;
    trackShare("image_copy", "verdict");
    try {
      // 그림을 만드는 동안에도 "누른 직후"로 인정받게 Promise째 넘긴다 (사파리)
      await navigator.clipboard.write([new ClipboardItem({ "image/png": captureElement(el) })]);
      setToast("캡처가 복사되었습니다");
    } catch {
      setToast("복사하지 못했어요. 캡처해서 공유를 써 주세요");
    }
  };

  return (
    <section className="card verdict" ref={ref}>
      <div className="verdict-head">
        <h2>
          {leisure.emoji} {leisure.label} 가도 될까?
        </h2>
        <button className="verdict-share" onClick={capture}>
          📸 캡처
        </button>
        {/* 캡처 그림에만 보인다 */}
        <span className="verdict-cap">
          {placeName} · {md(day.date)}({weekdayKo(day.date)})
        </span>
      </div>
      <div className={`verdict-stamp ${v.level}`}>
        <div className="verdict-emoji" aria-hidden>
          {v.emoji}
        </div>
        <div>
          <b>{v.title}</b>
          <small>{v.sub}</small>
        </div>
      </div>
      <div className="verdict-days" role="tablist" aria-label="날짜 고르기">
        {days.map((d) => {
          const w = weekday(d.date);
          return (
            <button
              key={d.date}
              role="tab"
              aria-selected={d.date === day?.date}
              className={`verdict-day${d.date === day?.date ? " on" : ""}${w === 6 ? " sat" : w === 0 ? " sun" : ""}`}
              onClick={() => {
                setDate(d.date);
                onPick?.(d.date);
              }}
            >
              {md(d.date)}
              <i>{weekdayKo(d.date)}</i>
              <em className={`verdict-dot ${dayVerdict(verdictDay(d), leisure.id, leisure.group).level}`} aria-hidden />
            </button>
          );
        })}
      </div>
      <div className="verdict-chips">
        {v.chips.map((c) => (
          <span key={c.text} className={c.bad ? "bad" : undefined}>
            {c.text}
          </span>
        ))}
      </div>
      {parts && (
        <div className="golf-parts" aria-label="1·2·3부 날씨">
          {parts.map((p) => {
            const v = p.day;
            const r0 = (x: number | null) => (x == null ? "-" : Math.round(x));
            return (
              <div key={p.label} className={`golf-part${v ? "" : " off"}`}>
                <div className="golf-part-h">
                  <b>{p.label}</b>
                  {p.level && <em className={`verdict-dot ${p.level}`} aria-hidden />}
                </div>
                <div className="golf-part-time">
                  {String(p.from).padStart(2, "0")}~{p.to}시 · {p.when}
                </div>
                {v ? (
                  <>
                    <div className="golf-part-sky">
                      <span aria-hidden>{codeIcon(v.code, p.from < 18)}</span>
                      <small>{codeInfo(v.code).label}</small>
                    </div>
                    <div className="golf-part-t">
                      {r0(v.tMin)}°~{r0(v.tMax)}°
                    </div>
                    <div className={`golf-part-v${v.rain >= 1 ? " bad" : v.rain === 0 ? " dim" : ""}`}>
                      ☔ {v.rain}mm{v.prob != null && <small> {v.prob}%</small>}
                    </div>
                    <div className={`golf-part-v${Math.round(v.gust ?? 0) >= 10 ? " bad" : ""}`}>💨 {r0(v.gust)}m/s</div>
                  </>
                ) : (
                  <div className="golf-part-none">지난 시간</div>
                )}
              </div>
            );
          })}
          <p className="golf-parts-note">라운딩 4~5시간을 묶어 봤어요. 3부는 야간 조명 있는 골프장만, 티타임은 골프장·계절마다 달라요</p>
        </div>
      )}
      {day.predictability != null && (
        <div className={`verdict-pd ${day.predictability >= 80 ? "hi" : day.predictability >= 60 ? "mid" : "lo"}`}>
          <span>
            예측 가능성 <b>{day.predictability}%</b>
          </span>
          <span className="verdict-pd-t">{day.predictability >= 80 ? "거의 굳은 예보예요" : day.predictability >= 60 ? "조금 바뀔 수 있어요" : "아직 뒤집힐 수 있어요"}</span>
          {day.predictability < 80 && onAlert && (
            <button className="verdict-pd-alert" onClick={onAlert}>
              🔔 바뀌면 알림
            </button>
          )}
        </div>
      )}
      <p className="verdict-luck">
        이 날 잡은 사람: <b>{luck}</b>
        <span className="verdict-note"> · 숫자도 꼭 같이 보세요</span>
      </p>
      {better && (
        <div className="verdict-alt">
          {better.length ? (
            <>
              <b>
                {md(day.date)}({weekdayKo(day.date)}) 가까운 곳은 이래요
              </b>
              <div className="verdict-alt-row">
                {better.map(({ p, level }) => (
                  <QueryLink
                    key={p.slug}
                    href={`/weather/${p.slug}`}
                    query={`act=${leisure.id}&vd=${day.date}`}
                    onClick={() => trackEvent("alt_place_click", { to: p.slug })}
                  >
                    {DOT[level]} {p.name} <small>{p.km}km</small>
                  </QueryLink>
                ))}
              </div>
            </>
          ) : (
            <small>가까운 곳도 이 날은 비슷해요. 다른 날짜를 골라 보세요.</small>
          )}
        </div>
      )}
      <div className="verdict-cap verdict-mark">
        <span>{SLOGAN}</span>
        <b>tripnalc.com</b>
      </div>
      {toast && <div className="toast">{toast}</div>}
    </section>
  );
}
