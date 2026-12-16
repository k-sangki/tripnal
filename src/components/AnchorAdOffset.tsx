"use client";

import { useEffect } from "react";

/**
 * 애드센스 자동 광고의 아래 앵커가 보일 때 그 높이를 CSS 변수 --anchor-ad-h로 알려
 * 캡처·앱 설치 버튼(.fab-bar)과 토스트가 광고에 가려지지 않게 위로 올린다.
 * 앵커는 ins.adsbygoogle[data-anchor-status]로 body에 붙고, 닫히거나 접히면 높이가 바뀐다.
 */
export function AnchorAdOffset() {
  useEffect(() => {
    const root = document.documentElement;
    let last = -1;
    let raf = 0;
    const measure = () => {
      raf = 0;
      let h = 0;
      document.querySelectorAll<HTMLElement>("ins.adsbygoogle[data-anchor-status]").forEach((el) => {
        if (el.getAttribute("data-anchor-status") === "dismissed") return;
        const st = getComputedStyle(el);
        if (st.position !== "fixed" || st.display === "none" || st.visibility === "hidden") return;
        const r = el.getBoundingClientRect();
        // 화면 아래에 붙은 것만 (위쪽 앵커는 data-overlays="bottom"이라 원래 안 나온다)
        if (r.height > 0 && r.bottom >= window.innerHeight - 2 && r.top > window.innerHeight / 2) {
          h = Math.max(h, Math.round(window.innerHeight - r.top));
        }
      });
      if (h !== last) {
        last = h;
        if (h > 0) root.style.setProperty("--anchor-ad-h", `${h}px`);
        else root.style.removeProperty("--anchor-ad-h");
      }
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    // 앵커 ins는 body 바로 아래에 붙는다: body 자식 변화만 보고, 찾은 앵커는 속성 변화(접힘·닫힘)를 따로 본다
    const watched = new WeakSet<Element>();
    const attrMo = new MutationObserver(schedule);
    const watchAnchors = () => {
      document.querySelectorAll("ins.adsbygoogle[data-anchor-status]").forEach((el) => {
        if (watched.has(el)) return;
        watched.add(el);
        attrMo.observe(el, { attributes: true, attributeFilter: ["style", "data-anchor-status"] });
      });
      schedule();
    };
    const mo = new MutationObserver(watchAnchors);
    mo.observe(document.body, { childList: true });
    window.addEventListener("resize", schedule);
    watchAnchors();
    // data-anchor-status는 ins가 붙은 뒤에 달려서 처음 몇 초는 다시 찾아본다
    const timers = [1500, 4000, 10000].map((ms) => window.setTimeout(watchAnchors, ms));
    return () => {
      mo.disconnect();
      attrMo.disconnect();
      timers.forEach((t) => window.clearTimeout(t));
      window.removeEventListener("resize", schedule);
      if (raf) cancelAnimationFrame(raf);
      root.style.removeProperty("--anchor-ad-h");
    };
  }, []);
  return null;
}
