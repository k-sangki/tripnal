"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { isSnow, rankSky, type RankItem } from "@/lib/hubRank";
import { trackEvent } from "@/lib/track";
import { codeIcon } from "@/lib/weather/codes";

const FIRST = 5;
const MORE = 20;

export interface Chip<T> {
  id: T;
  label: string;
}

export function ChipRow<T extends string | number | null>({ label, chips, value, onChange, children }: { label: string; chips: Chip<T>[]; value: T; onChange: (id: T) => void; children?: ReactNode }) {
  return (
    <nav className="hub-chips" aria-label={label}>
      {chips.map((c) => (
        <button key={String(c.id)} type="button" className={c.id === value ? "on" : undefined} aria-pressed={c.id === value} onClick={() => onChange(c.id)}>
          {c.label}
        </button>
      ))}
      {children}
    </nav>
  );
}

const range = (a: number | null, b: number | null) => (a == null || b == null ? "" : a === b ? `${Math.round(a)}°` : `${Math.round(a)}~${Math.round(b)}°`);

/** 순위·목록의 한 줄: 이름·지역·표시와 날씨. day가 비면(null) 날씨 칸을 비운다 */
export function RankLink({ n, item: x, kind, night, href, temp, tags }: { n?: number; item: Omit<RankItem, "day"> & { day: RankItem["day"] | null }; kind: string; night: boolean; href: string; temp: string; tags?: string[] }) {
  return (
    <Link href={href} prefetch={false} onClick={() => trackEvent("rank_click", { kind })}>
      {n != null && <span className="n">{n}</span>}
      <span className="who">
        <b>{x.name}</b>
        <small>{x.region}</small>
        {tags?.map((t) => (
          <i key={t}>{t}</i>
        ))}
      </span>
      <span className="wx">
        {x.day && (
          <>
            <b>
              {codeIcon(rankSky(x.day), !night)} {temp}
            </b>
            <small>
              {x.day.gust == null ? "" : `돌풍 ${Math.round(x.day.gust)} · `}
              {isSnow(x.day) ? "눈" : "비"} {Math.round(x.day.prob ?? 0)}%
            </small>
          </>
        )}
      </span>
    </Link>
  );
}

/** 날씨가 나은 순 목록: 5곳을 먼저 보여 주고 더 보기로 20곳까지. items는 이미 순서대로 */
export function WeatherRank({
  title,
  kind,
  regions,
  items,
  state,
  night = false,
  base = "/weather",
  all = "전국",
  inRegion = (x, r) => x.region.startsWith(r),
  href = (x) => `${base}/${x.slug}`,
  temp = (x) => range(x.day.tMin, x.day.tMax),
  tags,
  children,
}: {
  title: string;
  kind: string;
  /** 지역 칩 ("경기") */
  regions: string[];
  items: RankItem[];
  state: "loading" | "failed" | "ready";
  night?: boolean;
  /** 장소 페이지 주소 앞부분 */
  base?: "/weather" | "/overseas";
  /** 지역을 안 고른 칩 이름 */
  all?: string;
  inRegion?: (x: RankItem, region: string) => boolean;
  href?: (x: RankItem) => string;
  /** 하늘 그림 옆 기온 글 */
  temp?: (x: RankItem) => string;
  /** 지역 옆에 붙는 짧은 표시 ("✨ 별") */
  tags?: (x: RankItem) => string[];
  /** 제목 아래 날짜·시간대 칩 */
  children?: ReactNode;
}) {
  const [region, setRegion] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const list = region ? items.filter((x) => inRegion(x, region)) : items;
  const shown = list.slice(0, open ? MORE : FIRST);
  return (
    <section className="card hub-rank">
      <h2 className="card-title">{title}</h2>
      {children}
      <ChipRow label="지역" chips={[{ id: null, label: all }, ...regions.map((r) => ({ id: r, label: r }))]} value={region} onChange={(r) => setRegion(r as string | null)} />
      {state !== "ready" || !shown.length ? (
        <p className="hub-rank-empty" aria-live="polite">
          {state === "loading" ? "예보 불러오는 중…" : state === "failed" ? "예보를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요." : "이 시간대 예보가 없어요."}
        </p>
      ) : (
        <ol>
          {shown.map((x, i) => (
            <li key={x.slug}>
              <RankLink n={i + 1} item={x} kind={kind} night={night} href={href(x)} temp={temp(x)} tags={tags?.(x)} />
            </li>
          ))}
        </ol>
      )}
      {state === "ready" && list.length > FIRST && (
        <button type="button" className="hub-more" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? "접기 ▴" : "더 보기 ▾"}
        </button>
      )}
    </section>
  );
}
