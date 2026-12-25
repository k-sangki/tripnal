"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState, type MouseEvent, type ReactNode } from "react";
import { trackShare } from "@/lib/track";
import { stripUtm } from "@/lib/utm";
import {
  FLIGHTS,
  PRESETS,
  applyPreset,
  presetActive,
  SEASON_LABEL,
  SORT_LABEL,
  TEMP_LABEL,
  defaultQuery,
  finderTitle,
  monthsLabel,
  runFinder,
  toSearch,
  type FinderQuery,
  type FinderResult,
  type SortBy,
  type TempPref,
} from "@/lib/finder";
import { matchScore } from "@/lib/fuzzy";
import type { FinderRow, SeasonKind } from "@/lib/season";

const PAGE = 40;
/** 해외홈에서 지역 없이 조건만 골랐을 때 먼저 보일 수 */
const HOME_PAGE = 10;

/** 해외 여행지 찾기: 달(여러 개)·시즌·지역·비행시간·기온·시차로 고르고, 조건은 주소에 남긴다 */
export function TripFinder({
  rows,
  groups,
  month,
  initial,
  seoulHi,
  top,
}: {
  rows: FinderRow[];
  groups: string[];
  /** 처음 골라 둘 달 (/overseas는 이번 달, /overseas/month/{month}는 그 달) */
  month: number;
  initial: FinderQuery;
  seoulHi: number[];
  /** 해외홈(/overseas): 검색창 바로 아래에 둘 카드. 있으면 검색 → 카드 → 여행지 찾기 순서이고,
   *  목록은 지역이나 조건을 고르기 전까지 접어 둔다 (골프홈·등산홈과 같은 방식, SK 2026-12-25) */
  top?: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [q, setQ] = useState(initial);
  const [more, setMore] = useState(Boolean(initial.flight || initial.temp || initial.nearTz || initial.sort !== "weather"));
  const pageSize = (x: FinderQuery) => (top && !x.groups.length ? HOME_PAGE : PAGE);
  const [shown, setShown] = useState(() => pageSize(initial));
  const [copied, setCopied] = useState(false);
  const [text, setText] = useState("");
  const results = useMemo(() => runFinder(rows, q), [rows, q]);
  /** 지역 칩에 적을 수: 지역만 빼고 지금 조건에 맞는 여행지 */
  const byGroup = useMemo(() => {
    const n: Record<string, number> = {};
    for (const x of runFinder(rows, { ...q, groups: [] })) n[x.row.group] = (n[x.row.group] ?? 0) + 1;
    return n;
  }, [rows, q]);
  /** 해외홈 첫 화면은 목록을 숨긴다. 링크는 문서에 남긴다 */
  const folded = top != null && toSearch(q, month) === "";
  // 검색어가 있으면 필터와 상관없이 234곳 전체에서 이름으로 찾는다
  const found = useMemo(() => {
    if (!text.trim()) return null;
    return rows
      .map((r) => ({ r, s: matchScore(text, [r.name, r.en, r.country, ...(r.aliases ?? [])]) }))
      .filter((x) => x.s != null)
      .sort((a, b) => a.s! - b.s!)
      .map((x) => x.r);
  }, [text, rows]);

  const update = (next: FinderQuery) => {
    setQ(next);
    setShown(pageSize(next));
    router.replace(`${pathname}${toSearch(next, month)}`, { scroll: false });
  };
  const toggle = <T,>(arr: T[], v: T, keepOne = false) => {
    if (arr.includes(v)) return keepOne && arr.length === 1 ? arr : arr.filter((x) => x !== v);
    return [...arr, v];
  };

  const share = async () => {
    const url = stripUtm(window.location.href);
    trackShare("share" in navigator ? "link" : "copy", "trip_finder");
    try {
      if (navigator.share) await navigator.share({ title: finderTitle(q, results.length), url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // 공유 창을 닫은 경우 등
    }
  };

  const head = (
    <>
      <h1 className={top ? "hub-h1" : undefined} style={{ fontSize: 24, letterSpacing: "-0.03em" }}>{finderTitle(q, results.length)}</h1>
      <p className="muted" style={{ margin: "4px 0 12px" }}>
        {top
          ? "지역을 누르면 여행지가 나와요"
          : `해외 ${rows.length}곳의 월별 날씨와 실시간 16일 날씨를 볼 수 있어요. 여러 달을 고르면 더 많은 달이 맞는 곳이 위로 오고, 간절기·비수기는 날씨는 조금 아쉬워도 보통 항공권·숙소가 저렴한 시기예요.`}
      </p>
    </>
  );
  const search = (
    <>
      <input
        className="search-input ov-search"
        type="search"
        inputMode="search"
        placeholder="도시·나라 검색 (예: 호치민, 푸켓, 파리)"
        aria-label="해외 여행지 검색"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && found?.[0]) router.push(`/overseas/${found[0].slug}`);
        }}
      />
      {found && (
        <section className="card" style={{ marginTop: 12 }}>
          <h2 className="card-title">검색 결과 {found.length}곳</h2>
          {found.length ? (
            <nav className="ov-grid">
              {found.map((r) => (
                <Link key={r.slug} href={`/overseas/${r.slug}`} className="ov-card" title={`${r.name} 날씨`}>
                  <span className="ov-name">
                    <b>{r.name}</b>
                    <i>{r.en}</i>
                  </span>
                  <span className="ov-country">{r.country}</span>
                </Link>
              ))}
            </nav>
          ) : (
            <p className="muted" style={{ margin: 0 }}>
              찾는 여행지가 없어요. 다른 이름으로 검색해 보세요.
            </p>
          )}
        </section>
      )}
    </>
  );

  return (
    <>
      {top ? (
        <>
          {search}
          {top}
          {head}
        </>
      ) : (
        <>
          {head}
          {search}
        </>
      )}

      <nav className="tf-presets" aria-label="빠른 선택" style={{ marginTop: 12 }}>
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className={presetActive(p, q, month) ? "on" : undefined}
            aria-pressed={presetActive(p, q, month)}
            onClick={() => {
              const next = applyPreset(p, q, month);
              // 빠른 선택이 접힌 필터(비행시간·기온·시차)를 바꾸면 펼쳐서 보여 준다
              if (next.flight || next.temp || next.nearTz) setMore(true);
              update(next);
            }}
          >
            {p.label}
          </button>
        ))}
      </nav>

      <section className="card tf-filters" style={{ marginTop: 12 }}>
        {top && (
          <div className="tf-row">
            <h3>지역</h3>
            <nav className="tf-chips golf-regions wide" aria-label="지역">
              {groups.map((g) => {
                const on = q.groups.includes(g);
                return (
                  <button key={g} type="button" className={on ? "on" : undefined} aria-expanded={on} aria-controls="trips" onClick={() => update({ ...q, groups: on ? [] : [g] })}>
                    {g} <small>{byGroup[g] ?? 0}</small>
                  </button>
                );
              })}
            </nav>
          </div>
        )}
        <div className="tf-row">
          <h3>언제</h3>
          <div className="month-chips">
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <button
                key={m}
                type="button"
                className={q.months.includes(m) ? "on" : undefined}
                aria-pressed={q.months.includes(m)}
                onClick={() => update({ ...q, months: toggle(q.months, m, true).sort((a, b) => a - b) })}
              >
                {m}월
              </button>
            ))}
          </div>
        </div>
        <div className="tf-row">
          <h3>시즌</h3>
          <div className="tf-chips">
            {(Object.keys(SEASON_LABEL) as SeasonKind[]).map((s) => (
              <button
                key={s}
                type="button"
                className={`tf-season ${s}${q.seasons.includes(s) ? " on" : ""}`}
                aria-pressed={q.seasons.includes(s)}
                onClick={() => update({ ...q, seasons: toggle(q.seasons, s, true) })}
              >
                {SEASON_LABEL[s]}
              </button>
            ))}
          </div>
        </div>
        {!top && (
          <div className="tf-row">
            <h3>어디</h3>
            <div className="tf-chips">
              <button type="button" className={q.groups.length ? undefined : "on"} onClick={() => update({ ...q, groups: [] })}>
                전체
              </button>
              {groups.map((g) => (
                <button
                  key={g}
                  type="button"
                  className={q.groups.includes(g) ? "on" : undefined}
                  aria-pressed={q.groups.includes(g)}
                  onClick={() => update({ ...q, groups: toggle(q.groups, g) })}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
        )}

        {more && (
          <>
            <div className="tf-row">
              <h3>비행시간</h3>
              <div className="tf-chips">
                <button type="button" className={q.flight ? undefined : "on"} onClick={() => update({ ...q, flight: null })}>
                  상관없음
                </button>
                {FLIGHTS.map((f) => (
                  <button key={f} type="button" className={q.flight === f ? "on" : undefined} onClick={() => update({ ...q, flight: f })}>
                    {f}시간 이내
                  </button>
                ))}
              </div>
            </div>
            <div className="tf-row">
              <h3>기온</h3>
              <div className="tf-chips">
                <button type="button" className={q.temp ? undefined : "on"} onClick={() => update({ ...q, temp: null })}>
                  상관없음
                </button>
                {(Object.keys(TEMP_LABEL) as TempPref[]).map((t) => (
                  <button key={t} type="button" className={q.temp === t ? "on" : undefined} onClick={() => update({ ...q, temp: t })}>
                    {TEMP_LABEL[t]}
                  </button>
                ))}
              </div>
            </div>
            <div className="tf-row">
              <h3>시차</h3>
              <div className="tf-chips">
                <button type="button" className={q.nearTz ? undefined : "on"} onClick={() => update({ ...q, nearTz: false })}>
                  상관없음
                </button>
                <button type="button" className={q.nearTz ? "on" : undefined} onClick={() => update({ ...q, nearTz: true })}>
                  2시간 이내만
                </button>
              </div>
            </div>
            <div className="tf-row">
              <h3>정렬</h3>
              <div className="tf-chips">
                {(Object.keys(SORT_LABEL) as SortBy[]).map((s) => (
                  <button key={s} type="button" className={q.sort === s ? "on" : undefined} onClick={() => update({ ...q, sort: s })}>
                    {SORT_LABEL[s]}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
        <div className="tf-foot">
          <button type="button" className="tf-more" onClick={() => setMore(!more)}>
            {more ? "필터 접기 ▴" : "비행시간·기온·시차·정렬 ▾"}
          </button>
          <button type="button" className="tf-reset" onClick={() => update(defaultQuery(month))}>
            초기화
          </button>
        </div>
      </section>

      <div className="tf-head" hidden={folded}>
        <b>{results.length}곳</b>
        <button type="button" onClick={share}>
          {copied ? "주소를 복사했어요" : "🔗 이 조건 공유"}
        </button>
      </div>

      {results.length ? (
        <>
          <nav id="trips" className="tf-grid" hidden={folded}>
            {results.slice(0, folded ? PAGE : shown).map((r) => (
              <ResultCard key={r.row.slug} r={r} total={q.months.length} seoulHi={seoulHi} />
            ))}
          </nav>
          {!folded && results.length > shown && (
            <button type="button" className="tf-showmore" onClick={() => setShown(shown + PAGE)}>
              {results.length - shown}곳 더 보기
            </button>
          )}
        </>
      ) : (
        <section className="card" style={{ marginTop: 8 }}>
          <p style={{ margin: 0 }}>조건에 맞는 여행지가 없어요. 달을 더 고르거나 시즌·지역·비행시간 조건을 하나씩 풀어 보세요.</p>
        </section>
      )}
    </>
  );
}

function ResultCard({ r, total, seoulHi }: { r: FinderResult; total: number; seoulHi: number[] }) {
  const { row, matched } = r;
  const first = matched[0];
  const his = matched.map((x) => x.m.hi);
  const los = matched.map((x) => x.m.lo);
  const hi = matched.length === 1 ? `${first.m.hi}°` : `${Math.min(...his)}~${Math.max(...his)}°`;
  const lo = matched.length === 1 ? `${first.m.lo}°` : `${Math.min(...los)}~${Math.max(...los)}°`;
  const kinds = [...new Set(matched.map((x) => x.m.kind))];
  const storm = matched.find((x) => x.m.storm)?.m.storm;
  const reason = matched.find((x) => x.m.kind !== "peak" && x.m.reason)?.m.reason ?? first.m.reason;
  // 같은 달 서울 낮 기온과 비교
  const diff = Math.round(matched.reduce((a, x) => a + x.m.hi - seoulHi[x.month - 1], 0) / matched.length);
  const router = useRouter();
  // 한 달만 맞으면 그 달 페이지로 간다. 월별 페이지는 noindex라 링크 주소(href)는 도시 페이지로 두고
  // 누를 때만 달 페이지로 보낸다 (검색 로봇은 도시 페이지만 따라감, src/components/QueryLink.tsx와 같은 방식)
  const month = matched.length === 1 ? first.month : null;
  const go = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!month || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    router.push(`/overseas/${row.slug}/${month}`);
  };
  return (
    <Link href={`/overseas/${row.slug}`} className="tf-card" onClick={go}>
      <span className="tf-name">
        <b>{row.name}</b>
        <small>{row.country}</small>
      </span>
      <span className="tf-badges">
        {kinds.map((k) => (
          <i key={k} className={`tf-badge ${k}`}>
            {SEASON_LABEL[k]}
          </i>
        ))}
        {total > 1 && <i className="tf-badge cnt">{matched.length === total ? `${total}개월 모두` : `${monthsLabel(matched.map((x) => x.month))}`}</i>}
      </span>
      <span className="tf-wx">
        <span className="t-hi">{hi}</span> / <span className="t-lo">{lo}</span> · 💧{Math.round(r.avgRain)}mm
      </span>
      {reason && <span className="tf-reason">{reason}</span>}
      <span className="tf-meta">
        ✈️ {Number.isInteger(row.flight) ? row.flight : `${Math.floor(row.flight)}.5`}시간
        {Math.abs(diff) >= 3 && ` · 서울보다 ${Math.abs(diff)}° ${diff > 0 ? "따뜻" : "쌀쌀"}`}
      </span>
      {storm && <span className="tf-storm">⚠️ {storm} 시기</span>}
    </Link>
  );
}
