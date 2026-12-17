"use client";

import { useEffect, useState } from "react";

/**
 * 광고 자리 점검용 표시 (?addebug=1 일 때만). 휴대폰에서는 개발자 도구를 못 여니
 * 각 광고 자리의 크기·애드센스 처리 상태·채워짐 여부를 화면 위쪽에 글자로 보여 준다.
 */
export function AdDebug() {
  const [lines, setLines] = useState<string[] | null>(null);

  useEffect(() => {
    if (!new URLSearchParams(location.search).has("addebug")) return;
    const read = () =>
      setLines([
        `w=${innerWidth} ua=${navigator.userAgent.slice(0, 60)}`,
        ...[...document.querySelectorAll<HTMLElement>("ins.ad-slot, ins.adsbygoogle")].map((e) => {
          const f = e.querySelector("iframe");
          return [
            (e.dataset.adSlot ?? (e.dataset.anchorStatus ? "anchor" : e.dataset.vignetteLoaded ? "vignette" : "auto")).slice(-4),
            e.className.replace("ad-slot", "").replace("adsbygoogle", "ag").trim() || "-",
            `${e.offsetWidth}x${e.offsetHeight}`,
            `st=${e.dataset.adsbygoogleStatus ?? "-"}`,
            `ad=${e.dataset.adStatus ?? "-"}`,
            `if=${f ? `${f.offsetWidth}x${f.offsetHeight}` : "none"}`,
          ].join(" ");
        }),
      ]);
    read();
    const t = window.setInterval(read, 2000);
    return () => window.clearInterval(t);
  }, []);

  if (!lines) return null;
  return (
    <pre
      aria-hidden
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 2147483647,
        margin: 0,
        padding: 6,
        background: "rgba(0,0,0,.8)",
        color: "#0f0",
        font: "11px/1.4 monospace",
        whiteSpace: "pre-wrap",
        pointerEvents: "none",
      }}
    >
      {lines.join("\n")}
    </pre>
  );
}
