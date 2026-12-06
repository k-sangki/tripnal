"use client";

import { useEffect, useRef } from "react";
import type React from "react";

const CLIENT = process.env.NEXT_PUBLIC_ADSENSE_CLIENT?.trim();
/**
 * 광고 자리 표시 여부. Open-Meteo 무료 API는 광고 사이트에서 쓸 수 없어서 꺼 두었다가,
 * 예보를 ECMWF·GFS·ICON 직접 수집으로 바꾼 뒤 켰다 (2026-10-20 SK 결정).
 */
export const ADS_ENABLED = true;

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

/**
 * 애드센스 수동 광고 슬롯. 캡처 이미지에는 포함되지 않는다(.ad-slot 은 캡처 시 숨김).
 * slot 값은 애드센스에서 만든 광고 단위 ID. 클라이언트 ID가 없으면 개발 중에만 자리 표시를 보여준다.
 */
export function AdSlot({
  slot,
  format = "auto",
  className,
  style,
}: {
  slot?: string;
  /** 비우면(null) 자리 크기(style)에 맞는 광고 */
  format?: string | null;
  className?: string;
  style?: React.CSSProperties;
}) {
  const ref = useRef<HTMLModElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!ADS_ENABLED || !CLIENT || !slot || !el || el.dataset.loaded) return;
    const load = () => {
      // 숨겨진 자리(모바일의 PC 전용 사이드 광고 등)는 폭이 0이라 애드센스가 오류를 낸다 → 보일 때만 채운다
      if (el.dataset.loaded || el.offsetWidth === 0) return false;
      el.dataset.loaded = "1";
      // 애드센스는 push() 때 "아직 처리 안 된 첫 ins.adsbygoogle"을 채운다. 숨은 자리에 이 클래스가 있으면
      // 그 자리가 대신 잡혀 보이는 광고가 안 뜨므로, 채울 차례가 된 자리에만 클래스를 붙인다.
      el.classList.add("adsbygoogle");
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch {
        // 광고 차단기 등으로 실패해도 화면에는 영향 없음
      }
      return true;
    };
    if (load()) return;
    // 창 크기가 바뀌어 자리가 보이게 되면 그때 채운다
    const ro = new ResizeObserver(() => {
      if (load()) ro.disconnect();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [slot]);

  if (!ADS_ENABLED || !CLIENT || !slot) {
    if (process.env.NODE_ENV === "development") return <div className="ad-slot dev">광고 영역</div>;
    return null;
  }
  return (
    <ins
      ref={ref}
      className={className ? `ad-slot ${className}` : "ad-slot"}
      style={style}
      data-ad-client={CLIENT}
      data-ad-slot={slot}
      data-ad-format={format ?? undefined}
      data-full-width-responsive={format ? "true" : undefined}
    />
  );
}
