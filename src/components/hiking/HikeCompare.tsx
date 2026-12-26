"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { fetchForecast } from "@/lib/forecastClient";
import { bloom, hikeCompareLine, hikeDates, hikeReport, MAX_HIKE_COMPARE, mountainName, sightText, slotHours, type HikeReport } from "@/lib/hike";
import { isSnow } from "@/lib/hubRank";
import { dayAway } from "@/lib/teeTime";
import { shortDate } from "@/lib/time";
import { codeIcon } from "@/lib/weather/codes";
import type { DayForecast } from "@/lib/weather/types";
import { CapturePicker } from "../CapturePicker";
import { NoCrawlLink } from "../NoCrawlLink";
import { ShareCard } from "../ShareCard";
import { ChipSelect } from "../hub/ChipSelect";
import { useToday } from "../hub/useToday";
import { ChipRow } from "../hub/WeatherRank";
import { CityPick, type CityName } from "../overseas/CityPick";
import { hikeOptions } from "./HikeDatePicker";

export interface CompareMountain {
  slug: string;
  name: string;
  lat: number;
  lon: number;
  elevation?: number;
}

const CAPS = ["산 비교", "시간대별 정상", "한눈에 비교"];
const HOURS = [6, 9, 12, 15];
const BLOOM = { rime: "조건 맞음", snow: "눈꽃만" } as const;

/** 산마다 16일 예보. 아직이면 undefined, 못 받으면 null */
function useForecasts(mountains: CompareMountain[]) {
  const [got, setGot] = useState<Record<string, DayForecast[] | null>>({});
  useEffect(() => {
    const ctrl = new AbortController();
    for (const m of mountains)
      fetchForecast(m, ctrl.signal)
        .then((f) => f.days)
        .catch(() => null)
        .then((days) => !ctrl.signal.aborted && setGot((x) => ({ ...x, [m.slug]: days })));
    return () => ctrl.abort();
  }, [mountains]);
  return got;
}

/** 산 비교(/hiking/compare): 같은 날의 산 셋까지 나란히 (SK 2026-12-26 시안) */
export function HikeCompare({ mountains, date, all, serverToday }: { mountains: CompareMountain[]; date: string; /** 산을 더 넣을 때 고를 목록 */ all: CityName[]; serverToday: string }) {
  const router = useRouter();
  const today = useToday(serverToday);
  const got = useForecasts(mountains);
  const [editing, setEditing] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const dates = useMemo(() => hikeDates(today), [today]);

  const loading = mountains.some((m) => got[m.slug] === undefined);
  const cols = mountains.map((m) => {
    const [head, peak] = mountainName(m.name);
    const days = got[m.slug];
    return { ...m, head, peak, r: days ? hikeReport(days, date) : null };
  });
  const ready = cols.filter((c): c is (typeof cols)[number] & { r: HikeReport } => c.r != null);
  const slugs = mountains.map((m) => m.slug);
  const path = (d: string, list: string[]) => `/hiking/compare?d=${d}&c=${list.join(",")}`;
  const go = (d: string, list: string[]) => router.replace(path(d, list), { scroll: false });
  const listed = dates.some((d) => d.date === date);

  const row = (label: string, cell: (r: HikeReport) => ReactNode) => (
    <tr>
      <th scope="row">{label}</th>
      {cols.map((c) => (
        <td key={c.slug}>{c.r ? cell(c.r) : "-"}</td>
      ))}
    </tr>
  );
  const calmest = Math.min(...ready.map((c) => c.r.gust?.[1] ?? 99));
  const tied = ready.every((c) => c.r.gust?.[1] === calmest);
  const cold = ready.some((c) => isSnow({ code: c.r.row[0], tMax: c.r.row[5], tMin: null, rain: 0, prob: null, gust: null, wave: null }));
  const white = ready.some((c) => c.r.row[7] >= 0.5 || c.r.row[8] >= 2);

  return (
    <>
      <section className="rd-hero hub-gap" data-cap={CAPS[0]}>
        <div className="rd-top">
          <span>⛰️ 산 비교</span>
          <span>{dayAway(date, today)}</span>
        </div>
        <h1>{shortDate(date)}</h1>
        <p className="rd-tee">{cols.map((c) => c.head).join(" · ")}</p>
        <p className="rd-do" aria-live="polite">
          {loading ? "예보 불러오는 중…" : ready.length < cols.length ? "예보를 불러오지 못한 산이 있어요. 잠시 뒤 다시 열어 주세요." : hikeCompareLine(ready.map((c) => ({ name: c.head, r: c.r })))}
        </p>
        <div className="rd-pills">
          <button type="button" className="no-capture" aria-expanded={editing} onClick={() => setEditing((x) => !x)}>
            산 바꾸기
          </button>
        </div>
      </section>

      <div className="hk-dates hub-gap no-capture">
        <ChipRow label="날짜" chips={dates.map((d) => ({ id: d.date, label: d.label }))} value={date} onChange={(d) => go(d, slugs)}>
          <ChipSelect label="날짜 고르기" text={listed ? "날짜 고르기" : shortDate(date)} on={!listed} options={hikeOptions(today)} value={date} onChange={(d) => go(d, slugs)} />
        </ChipRow>
      </div>

      {editing && (
        <section className="card hub-gap no-capture">
          <div className="hub-chips">
            {cols.map((c) => (
              <button key={c.slug} type="button" disabled={cols.length < 2} aria-label={`${c.name} 빼기`} onClick={() => go(date, slugs.filter((s) => s !== c.slug))}>
                {c.head}
                {cols.length > 1 && " ✕"}
              </button>
            ))}
          </div>
          {cols.length < MAX_HIKE_COMPARE && (
            <div className="round-add">
              <CityPick
                label="산"
                cities={all.filter((c) => !slugs.includes(c.slug))}
                picked={null}
                onPick={(c) => {
                  if (!c) return;
                  setEditing(false);
                  go(date, [...slugs, c.slug]);
                }}
              />
            </div>
          )}
        </section>
      )}

      {loading ? (
        <div className="skeleton trip-wait" />
      ) : (
        ready.length > 0 && (
          <>
            <section className="card hub-gap" data-cap={CAPS[1]}>
              <h2 className="card-title">시간대별 정상</h2>
              <table className="trip-days cmp">
                <thead>
                  <tr>
                    <td />
                    {cols.map((c) => (
                      <th key={c.slug} scope="col">
                        <NoCrawlLink base={`/weather/${c.slug}`} tail={`?hike=${date}`}>
                          {c.head}
                          <small>
                            {c.peak} {c.elevation ? `${c.elevation.toLocaleString()}m` : ""}
                          </small>
                        </NoCrawlLink>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {HOURS.map((h) => (
                    <tr key={h}>
                      <th scope="row">{slotHours(h)}</th>
                      {cols.map((c) => {
                        const s = c.r?.walk.find((x) => x.hour === h);
                        return (
                          <td key={c.slug}>
                            {s ? (
                              <>
                                <span aria-hidden>{codeIcon(s.code)}</span>
                                <b>{s.feels == null ? "-" : `체감 ${Math.round(s.feels)}°`}</b>
                                <small>{s.gust == null ? "" : `돌풍 ${Math.round(s.gust)}m/s`}</small>
                              </>
                            ) : (
                              "-"
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="card hub-gap" data-cap={CAPS[2]}>
              <h2 className="card-title">한눈에 비교</h2>
              <table className="trip-days cmp hk-sum">
                <thead>
                  <tr>
                    <td />
                    {cols.map((c) => (
                      <th key={c.slug} scope="col">
                        {c.head}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {row("가장 센 돌풍", (r) => (
                    <b className={!tied && r.gust?.[1] === calmest ? "calm" : undefined}>{r.gust ? `${r.gust[1]}m/s` : "-"}</b>
                  ))}
                  {row("바람 약한 때", (r) => (
                    <b>{r.calm == null ? "종일 비슷" : slotHours(r.calm)}</b>
                  ))}
                  {row(`${cold ? "눈" : "비"} 올 확률`, (r) => (
                    <b>{r.row[2] ?? 0}%</b>
                  ))}
                  {white &&
                    row(ready[0].r.sinceYesterday ? "전날부터 눈" : "새벽부터 눈", (r) => (
                      <b>{Math.round(r.row[7])}cm</b>
                    ))}
                  {white &&
                    row("눈꽃· 상고대", (r) => {
                      const b = bloom(r.row);
                      return <b>{b ? BLOOM[b] : "조건 안 됨"}</b>;
                    })}
                  {row("정상 시야", (r) => (
                    <b>{sightText(r.visibility)}</b>
                  ))}
                  {row("해 지는 때", (r) => (
                    <b>{r.sunset ?? "-"}</b>
                  ))}
                  {row("하산 끝", (r) => (
                    <b>{r.down ?? "-"}</b>
                  ))}
                </tbody>
              </table>
            </section>
          </>
        )
      )}

      <div className="hub-gap">
        <ShareCard title="같이 갈 사람에게 보내기" path={path(date, slugs)} kind="hike_compare" onCapture={() => setCapturing(true)} />
      </div>
      {capturing && <CapturePicker first={CAPS} onClose={() => setCapturing(false)} />}
    </>
  );
}
