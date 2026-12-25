"use client";

import dynamic from "next/dynamic";
import { useState } from "react";

const KakaoMap = dynamic(() => import("../KakaoMap").then((m) => m.KakaoMap), { ssr: false });

/** 접어 둔 지도: 누른 지점에서 가까운 곳을 찾는다 */
export function HubMap({ label, onPick }: { label: string; onPick: (at: { lat: number; lon: number }) => void }) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState({ lat: 37.4, lon: 127.2 });
  return (
    <div className={`card map-card no-capture${open ? " open" : ""}`}>
      <button type="button" className="map-toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span>🗺️ 지도에서 찾기</span>
        <span className="muted">{open ? "접기 ▴" : "펼치기 ▾"}</span>
      </button>
      {open && (
        <KakaoMap
          lat={at.lat}
          lon={at.lon}
          label={label}
          onPick={(lat, lon) => {
            setAt({ lat, lon });
            onPick({ lat, lon });
          }}
        />
      )}
    </div>
  );
}
