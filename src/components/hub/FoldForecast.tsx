"use client";

import dynamic from "next/dynamic";
import { useState, useSyncExternalStore } from "react";
import type { LeisureId } from "@/lib/leisure";
import type { AppPlace } from "../WeatherApp";

/** 예보 화면은 펼칠 때 받는다 (탭 홈 첫 화면을 가볍게) */
const WeatherApp = dynamic(() => import("../WeatherApp").then((m) => m.WeatherApp), { ssr: false, loading: () => <div className="skeleton" /> });

const never = () => () => {};
/** 예보 화면이 되살릴 마지막 장소 이름 (WeatherApp의 tripnal:last) */
function lastName(): string {
  try {
    return (JSON.parse(window.localStorage.getItem("tripnal:last") ?? "null") as { place?: { name?: string } } | null)?.place?.name || "서울";
  } catch {
    return "서울";
  }
}

/** 탭 홈 맨 아래: 예전에 맨 위에 있던 16일 예보표를 접어 둔다 (SK 2026-12-25) */
export function FoldForecast({ leisure, start }: { leisure: LeisureId; /** 마지막에 본 곳 대신 처음 보여 줄 장소 (물때 탭: 서울이면 물때가 없다) */ start?: AppPlace }) {
  const [open, setOpen] = useState(false);
  const last = useSyncExternalStore(never, lastName, () => "서울");
  const name = start?.name ?? last;
  return (
    <div className="hub-fold">
      <button type="button" className="card hub-fold-btn no-capture" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span>{open ? "16일 예보" : `${name} 16일 예보`}</span>
        <span aria-hidden>{open ? "▴" : "▾"}</span>
      </button>
      {open && <WeatherApp key={start?.slug} initialPlace={start ?? null} initialLeisure={leisure} tabMode lockLeisure ads={false} />}
    </div>
  );
}
