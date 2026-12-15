"use client";

import Link from "next/link";
import { useState } from "react";
import {
  DEALS,
  daysBetween,
  dealStatus,
  kstToday,
  resolveOfficialUrl,
  type Deal,
  type DealLocale,
  type DealStatus,
} from "@/data/korea-deals";
import { localePath } from "@/lib/i18n";

type Filter = "all" | "live" | "soon" | "seoul" | "busan";

const T: Record<
  DealLocale,
  {
    chips: Record<Filter, string>;
    soon: (d: number) => string;
    live: string;
    ended: (end: string) => string;
    region: Record<Deal["region"], string>;
    officialCta: string;
    weather: (place: string) => string;
    places: Record<string, string>;
    source: string;
    checked: string;
    endedTitle: string;
    count: (n: number) => string;
    empty: string;
  }
> = {
  ja: {
    chips: { all: "すべて", live: "開催中", soon: "まもなく", seoul: "ソウル", busan: "釜山" },
    soon: (d) => `まもなく・あと${d}日`,
    live: "開催中",
    ended: (e) => `終了 ${e}`,
    region: { all: "全国", seoul: "ソウル", busan: "釜山", gyeongju: "慶州", andong: "安東", jeju: "済州", gangwon: "江原" },
    officialCta: "公式ページを見る",
    weather: (p) => `☀️ ${p}の天気を見る →`,
    places: { seoul: "ソウル", busan: "釜山" },
    source: "出典",
    checked: "確認",
    endedTitle: "終了したお得情報",
    count: (n) => `${n}件のお得情報`,
    empty: "該当するお得情報はありません",
  },
  zh: {
    chips: { all: "全部", live: "進行中", soon: "即將開始", seoul: "首爾", busan: "釜山" },
    soon: (d) => `即將開始・倒數${d}天`,
    live: "進行中",
    ended: (e) => `已結束 ${e}`,
    region: { all: "全國", seoul: "首爾", busan: "釜山", gyeongju: "慶州", andong: "安東", jeju: "濟州", gangwon: "江原" },
    officialCta: "前往官方活動頁",
    weather: (p) => `☀️ 查看${p}天氣 →`,
    places: { seoul: "首爾", busan: "釜山" },
    source: "資料來源",
    checked: "確認",
    endedTitle: "已結束的優惠",
    count: (n) => `共 ${n} 項優惠`,
    empty: "沒有符合的優惠",
  },
};

const md = (s: string) => `${Number(s.slice(5, 7))}/${Number(s.slice(8, 10))}`;

function ExternalArrowIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M6 3h7v7" />
      <path d="M13 3L5.5 10.5" />
    </svg>
  );
}

function Card({ d, s, today, locale }: { d: Deal; s: DealStatus; today: string; locale: DealLocale }) {
  const t = T[locale];
  const x = d.text[locale]!;
  const tag = s === "soon" ? t.soon(daysBetween(today, d.start)) : s === "live" ? t.live : t.ended(md(d.end!));
  const officialUrl = resolveOfficialUrl(d, locale);
  const credit = d.imageCredit[locale] ?? d.imageCredit.ja ?? d.imageCredit.zh;
  const isAi = d.imageSourceType === "ai-fallback";

  return (
    <article id={d.id} className={`card deal deal-card tone-${d.tone}${s === "ended" ? " past" : ""}`}>
      <div className="deal-media">
        {/* eslint-disable-next-line @next/next/no-img-element -- 정적 3:2 썸네일(public/deals)을 Cloudflare Workers에서 직접 제공 */}
        <img src={d.image} alt={x.title} width={720} height={480} loading="lazy" decoding="async" />
        <div className="deal-badges">
          <span className={`deal-tag ${s}`} suppressHydrationWarning>
            {tag}
          </span>
          <span className="deal-region-pill">{t.region[d.region]}</span>
        </div>
        {credit && <span className={`deal-credit${isAi ? " ai" : ""}`}>{credit}</span>}
      </div>

      <div className="deal-body">
        <h2>{x.title}</h2>
        <p className="deal-save">{x.save}</p>
        {s !== "ended" && x.points.length > 0 && (
          <ul className="deal-points">
            {x.points.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}

        <div className="deal-footer">
          <div className="deal-actions">
            <a className="deal-official" href={officialUrl} target="_blank" rel="noopener noreferrer">
              <span>{t.officialCta}</span>
              <ExternalArrowIcon />
            </a>
            {s !== "ended" && d.weather && (
              <Link className="deal-weather" href={localePath(locale, `/weather/${d.weather}`)}>
                {t.weather(t.places[d.weather] ?? d.weather)}
              </Link>
            )}
          </div>
          <p className="deal-meta">
            <span>{t.source}：</span>
            <a href={d.source.url} target="_blank" rel="noopener noreferrer">
              {d.source.name}
              {d.source.date ? `（${d.source.date.replaceAll("-", "/")}）` : ""}
            </a>
            <span>・{t.checked} {md(d.checked)}</span>
          </p>
        </div>
      </div>
    </article>
  );
}

export function DealsList({ locale }: { locale: DealLocale }) {
  const [f, setF] = useState<Filter>("all");
  const today = kstToday();
  const t = T[locale];
  const rows = DEALS.filter((d) => d.text[locale]).map((d) => ({ d, s: dealStatus(d, today) }));
  const order: Record<DealStatus, number> = { soon: 0, live: 1, ended: 2 };
  const open = rows
    .filter(({ d, s }) => s !== "ended" && (f === "all" || f === s || f === d.region || (d.region === "all" && (f === "seoul" || f === "busan"))))
    .sort((a, b) => order[a.s] - order[b.s] || a.d.start.localeCompare(b.d.start));
  const ended = rows.filter((r) => r.s === "ended").sort((a, b) => (b.d.end ?? "").localeCompare(a.d.end ?? ""));
  return (
    <>
      <div className="deals-toolbar">
        <div className="deal-chips" role="tablist">
          {(Object.keys(t.chips) as Filter[]).map((k) => (
            <button key={k} type="button" role="tab" aria-selected={f === k} className={f === k ? "on" : ""} onClick={() => setF(k)}>
              {t.chips[k]}
            </button>
          ))}
        </div>
        <div className="deal-count">{t.count(open.length)}</div>
      </div>
      {open.length ? (
        <div className="deal-grid">
          {open.map(({ d, s }) => (
            <Card key={d.id} d={d} s={s} today={today} locale={locale} />
          ))}
        </div>
      ) : (
        <p className="deal-empty">{t.empty}</p>
      )}
      {f === "all" && ended.length > 0 && (
        <>
          <h2 className="deal-sec">{t.endedTitle}</h2>
          <div className="deal-grid">
            {ended.map(({ d, s }) => (
              <Card key={d.id} d={d} s={s} today={today} locale={locale} />
            ))}
          </div>
        </>
      )}
    </>
  );
}
