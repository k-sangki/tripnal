"use client";

import Link from "next/link";
import { useState } from "react";
import { DEALS, daysBetween, dealStatus, kstToday, type Deal, type DealLocale, type DealStatus } from "@/data/korea-deals";
import { localePath } from "@/lib/i18n";

type Filter = "all" | "live" | "soon" | "seoul" | "busan";

const T: Record<DealLocale, {
  chips: Record<Filter, string>;
  soon: (d: number) => string;
  live: string;
  ended: (end: string) => string;
  region: Record<Deal["region"], string>;
  weather: (place: string) => string;
  places: Record<string, string>;
  source: string;
  checked: string;
  endedTitle: string;
  empty: string;
}> = {
  ja: {
    chips: { all: "すべて", live: "開催中", soon: "まもなく", seoul: "ソウル", busan: "釜山" },
    soon: (d) => `まもなく・あと${d}日`,
    live: "開催中",
    ended: (e) => `終了 ${e}`,
    region: { all: "全国", seoul: "ソウル", busan: "釜山" },
    weather: (p) => `☀️ ${p}の天気を見る →`,
    places: { seoul: "ソウル", busan: "釜山" },
    source: "出典",
    checked: "確認",
    endedTitle: "終了したお得情報",
    empty: "該当するお得情報はありません",
  },
  zh: {
    chips: { all: "全部", live: "進行中", soon: "即將開始", seoul: "首爾", busan: "釜山" },
    soon: (d) => `即將開始・倒數${d}天`,
    live: "進行中",
    ended: (e) => `已結束 ${e}`,
    region: { all: "全國", seoul: "首爾", busan: "釜山" },
    weather: (p) => `☀️ 查看${p}天氣 →`,
    places: { seoul: "首爾", busan: "釜山" },
    source: "資料來源",
    checked: "確認",
    endedTitle: "已結束的優惠",
    empty: "沒有符合的優惠",
  },
};

const md = (s: string) => `${Number(s.slice(5, 7))}/${Number(s.slice(8, 10))}`;

function Card({ d, s, today, locale }: { d: Deal; s: DealStatus; today: string; locale: DealLocale }) {
  const t = T[locale];
  const x = d.text[locale]!;
  const tag = s === "soon" ? t.soon(daysBetween(today, d.start)) : s === "live" ? t.live : t.ended(md(d.end!));
  return (
    <article id={d.id} className={`card deal${s === "ended" ? " past" : ""}`}>
      <div className="deal-top">
        <span className={`deal-tag ${s}`} suppressHydrationWarning>
          {tag}
        </span>
        <span className="deal-region">{t.region[d.region]}</span>
      </div>
      <h2>{x.title}</h2>
      <p className="deal-save">{x.save}</p>
      {s !== "ended" && x.points.length > 0 && (
        <ul>
          {x.points.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}
      {s !== "ended" && d.weather && (
        <Link className="deal-weather" href={localePath(locale, `/weather/${d.weather}`)}>
          {t.weather(t.places[d.weather] ?? d.weather)}
        </Link>
      )}
      {s !== "ended" && (
        <p className="deal-meta">
          {t.source}：
          <a href={d.source.url} target="_blank" rel="noopener noreferrer">
            {d.source.name}
            {d.source.date ? `（${d.source.date.replaceAll("-", "/")}）` : ""}
          </a>
          ・{t.checked} {md(d.checked)}
        </p>
      )}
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
      <div className="deal-chips" role="tablist">
        {(Object.keys(t.chips) as Filter[]).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={f === k} className={f === k ? "on" : ""} onClick={() => setF(k)}>
            {t.chips[k]}
          </button>
        ))}
      </div>
      {open.length ? open.map(({ d, s }) => <Card key={d.id} d={d} s={s} today={today} locale={locale} />) : <p className="deal-empty">{t.empty}</p>}
      {f === "all" && ended.length > 0 && (
        <>
          <h2 className="deal-sec">{t.endedTitle}</h2>
          {ended.map(({ d, s }) => (
            <Card key={d.id} d={d} s={s} today={today} locale={locale} />
          ))}
        </>
      )}
    </>
  );
}
