"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { CaptureSheet } from "./CaptureSheet";
import { Logo } from "./Logo";
import { useLocale, useT } from "./LocaleContext";
import { SLOGAN_C, SLOGAN_FOREIGN } from "@/lib/brand";

/**
 * 카드·섹션을 골라 캡처하기 (kosnas.com과 같은 방식, SK 2026-12-08).
 * 캡처 창 위에 페이지의 카드 이름 칩이 나오고, 누른 카드만 한 장으로 이어 붙여 찍는다.
 * 페이지 글·구조는 건드리지 않는다: 화면에 있는 카드(.card 등)를 그대로 찾아 복제한다.
 * 특정 카드를 빼려면 no-capture, 이름을 정하려면 data-cap="이름"을 붙인다.
 */

export interface CapSpecial {
  /** 칩 이름 (예: "16일 예보 표") */
  label: string;
  /** 화면 밖에 그린 전용 캡처 틀(.cf) */
  target: () => HTMLElement | null;
}

interface Item {
  id: string;
  label: string;
  /** 복제할 노드들 (긴 글은 소제목 단위로 나눈다) */
  nodes: HTMLElement[];
  /** 나눈 글 조각을 감쌀 원래 카드 */
  host?: HTMLElement;
}

const SPECIAL = "special";
const CANDIDATES = "[data-cap], .card, .verdict";
// 화면 조작용 카드(지도·기간·활동 고르기)와 화면 예보 표(전용 캡처 틀이 따로 있음)는 칩에 넣지 않는다
const EXCLUDE = ".cf-host, .sheet-bg, .ad-slot, .no-capture, .act-card, .map-card, .o-controls, .ft, .fab-bar, .site-foot, footer, nav";

function headingText(el: HTMLElement) {
  const h = el.querySelector<HTMLElement>("h1, h2, h3, .card-title");
  return (h?.innerText ?? "").replace(/\s+/g, " ").trim();
}

function short(s: string, n = 18) {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

/** 페이지에 보이는 카드·섹션 목록 */
export function scanCapItems(): Item[] {
  const all = Array.from(document.querySelectorAll<HTMLElement>(CANDIDATES)).filter(
    (el) => !el.closest(EXCLUDE) && el.offsetHeight > 0 && (el.innerText ?? "").trim().length > 0,
  );
  // 다른 카드 안에 든 카드는 바깥 카드에 포함된다
  const top = all.filter((el) => !all.some((o) => o !== el && o.contains(el)));
  const items: Item[] = [];
  top.forEach((el, i) => {
    const named = el.dataset.cap;
    // 긴 글 카드(가이드·소개 등)는 소제목(h2)마다 나눠 고를 수 있게 한다
    const kids = Array.from(el.children) as HTMLElement[];
    const h2s = kids.filter((k) => k.tagName === "H2");
    if (!named && h2s.length >= 3) {
      let cur: HTMLElement[] = [];
      let label = headingText(el) || document.querySelector("h1")?.textContent?.trim() || "";
      const flush = (k: number) => {
        if (cur.some((n) => (n.innerText ?? "").trim())) items.push({ id: `c${i}-${k}`, label: short(label), nodes: cur, host: el });
      };
      let k = 0;
      for (const kid of kids) {
        if (kid.tagName === "H2") {
          flush(k++);
          cur = [];
          label = kid.innerText.replace(/\s+/g, " ").trim();
        }
        if (!kid.closest(EXCLUDE) && !kid.matches(EXCLUDE)) cur.push(kid);
      }
      flush(k);
      return;
    }
    // 제목이 없는 카드는 첫 줄 글로 부른다
    const firstLine = (el.innerText ?? "").split("\n").map((x) => x.trim()).find(Boolean) ?? "";
    const label = named || headingText(el) || firstLine || `카드 ${i + 1}`;
    items.push({ id: `c${i}`, label: short(label), nodes: [el] });
  });
  return items;
}

/** 지금 화면에 가장 많이 보이는 카드들 (처음 열 때 골라 둔다) */
function visibleIds(items: Item[]) {
  const vh = window.innerHeight;
  const seen = items
    .map((it) => {
      const r = it.nodes[0].getBoundingClientRect();
      const last = it.nodes[it.nodes.length - 1].getBoundingClientRect();
      const top = Math.max(0, r.top);
      const bottom = Math.min(vh, last.bottom);
      const h = last.bottom - r.top;
      const shown = Math.max(0, bottom - top);
      return { id: it.id, ok: shown > Math.min(h, vh) * 0.5 };
    })
    .filter((x) => x.ok)
    .map((x) => x.id);
  return seen.length ? seen.slice(0, 3) : items.slice(0, 1).map((x) => x.id);
}

const toDataUrl = (b: Blob) =>
  new Promise<string>((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(fr.result as string);
    fr.onerror = rej;
    fr.readAsDataURL(b);
  });

/** 복제본을 이미지 안에서도 화면과 같게: 그림·캔버스를 데이터로 바꾸고 화면 전용 것은 뺀다 */
async function prepareClone(orig: HTMLElement, clone: HTMLElement) {
  clone.querySelectorAll(".ad-slot, .no-capture").forEach((n) => n.remove());
  const oc = orig.querySelectorAll("canvas");
  clone.querySelectorAll("canvas").forEach((c, i) => {
    try {
      const img = document.createElement("img");
      img.src = oc[i].toDataURL();
      img.style.cssText = `width:${oc[i].offsetWidth}px;height:${oc[i].offsetHeight}px`;
      c.replaceWith(img);
    } catch {
      c.remove();
    }
  });
  // SVG 안 이미지는 바깥 주소를 못 불러오므로 같은 사이트 그림은 데이터로 넣고, 다른 사이트 그림은 뺀다
  await Promise.all(
    Array.from(clone.querySelectorAll("img")).map(async (img) => {
      const src = img.currentSrc || img.src;
      if (!src || src.startsWith("data:")) return;
      try {
        const u = new URL(src, location.href);
        if (u.origin !== location.origin) throw new Error("cross");
        img.removeAttribute("srcset");
        img.src = await toDataUrl(await (await fetch(u)).blob());
      } catch {
        img.remove();
      }
    }),
  );
}

function cloneItem(it: Item): HTMLElement {
  const body = getComputedStyle(document.body);
  let el: HTMLElement;
  if (it.host) {
    el = it.host.cloneNode(false) as HTMLElement;
    for (const n of it.nodes) el.appendChild(n.cloneNode(true));
  } else {
    el = it.nodes[0].cloneNode(true) as HTMLElement;
  }
  const src = it.host ?? it.nodes[0];
  el.removeAttribute("id");
  el.classList.add("capturing", "capx-item");
  el.style.margin = "0";
  el.style.width = `${src.offsetWidth}px`;
  el.style.maxWidth = "100%";
  // 캡처 틀(.cf)은 흰 글자라, 카드 글자 색·크기는 페이지 것을 그대로 쓴다
  el.style.color = getComputedStyle(src).color || body.color;
  el.style.fontSize = body.fontSize;
  el.style.textAlign = "left";
  return el;
}

export function CapturePicker({
  special,
  fileName,
  shareUrl,
  first,
  onClose,
}: {
  special?: CapSpecial;
  fileName?: string;
  shareUrl?: string;
  /** 처음 열 때 골라 둘 카드 이름 (없으면 전용 틀이나 지금 보이는 카드) */
  first?: string[];
  onClose: () => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  const [items] = useState<Item[]>(() => scanCapItems());
  const [picked, setPicked] = useState<string[]>(() => {
    const want = first ? items.filter((x) => first.includes(x.label)).map((x) => x.id) : [];
    return want.length ? want : special ? [SPECIAL] : visibleIds(items);
  });
  const hostRef = useRef<HTMLDivElement>(null);
  const tplRef = useRef<HTMLDivElement>(null);

  const chips = useMemo(() => [...(special ? [{ id: SPECIAL, label: special.label }] : []), ...items.map((x) => ({ id: x.id, label: x.label }))], [special, items]);

  const toggle = (id: string) =>
    setPicked((p) => {
      if (p.includes(id)) return p.length > 1 ? p.filter((x) => x !== id) : p;
      // 페이지 순서대로 쌓는다
      return chips.map((c) => c.id).filter((x) => x === id || p.includes(x));
    });

  const target = useCallback(async () => {
    const host = hostRef.current;
    const tpl = tplRef.current;
    if (!host || !tpl) return null;
    host.replaceChildren();
    const sp = picked.includes(SPECIAL) ? special?.target() : null;
    const rest = items.filter((x) => picked.includes(x.id));
    // 전용 캡처 틀 하나만 고르면 예전과 똑같이 그 틀을 찍는다
    if (sp && !rest.length) return sp;

    let frame: HTMLElement;
    let body: HTMLElement;
    if (sp) {
      // 전용 틀(예보 표) 아래에 고른 카드를 이어 붙인다
      frame = sp.cloneNode(true) as HTMLElement;
      frame.style.height = "";
      const ob = sp.querySelector<HTMLElement>(".cf-body");
      const cb = frame.querySelector<HTMLElement>(".cf-body");
      if (ob && cb) {
        cb.style.height = `${ob.clientHeight}px`;
        cb.style.flex = "none";
      }
      body = document.createElement("div");
      body.className = "capx-body";
      const foot = frame.querySelector(".cf-foot");
      frame.insertBefore(body, foot);
    } else {
      frame = tpl.firstElementChild!.cloneNode(true) as HTMLElement;
      body = frame.querySelector<HTMLElement>(".capx-body")!;
      // 첫 카드 제목이 페이지 제목과 같으면 머리에 두 번 쓰지 않는다
      const tt = frame.querySelector(".cf-title");
      if (tt && rest[0] && rest[0].label === short((tt.textContent ?? "").trim())) tt.remove();
    }
    const clones = rest.map((it) => ({ it, el: cloneItem(it) }));
    clones.forEach(({ el }) => body.appendChild(el));
    // 틀 폭: 전용 틀이면 그 폭, 아니면 가장 넓은 카드 + 여백
    if (!sp) {
      const w = Math.max(320, ...rest.map((it) => (it.host ?? it.nodes[0]).offsetWidth));
      const narrow = w < 600;
      frame.classList.toggle("narrow", narrow);
      frame.style.width = `${w + (narrow ? 28 : 64)}px`;
    }
    host.appendChild(frame);
    await Promise.all(clones.map(({ it, el }) => prepareClone(it.host ?? it.nodes[0], el)));
    return frame;
  }, [picked, items, special]);

  const title = (document.querySelector("h1")?.textContent ?? document.title).replace(/\s+/g, " ").trim();
  const name =
    fileName ??
    `tripnalc_${short(title, 24)}_${new Date().toISOString().slice(0, 10)}.png`.replace(/[\s/\\:*?"<>|]+/g, "_");

  return (
    <>
      <div className="cf-host" aria-hidden>
        {/* 고른 카드를 붙일 틀 견본 (머리: 로고·페이지 제목, 바닥: 사이트 주소) */}
        <div ref={tplRef} style={{ display: "none" }}>
          <div className="cf capx">
            <header className="cf-head">
              <Logo dark size={22} />
              <div className="cf-title">
                <b>{title}</b>
              </div>
            </header>
            <div className="capx-body" />
            <footer className="cf-foot">
              <span />
              <span className="cap-brand">
                <span className="cap-slogan">{locale === "ko" ? SLOGAN_C : SLOGAN_FOREIGN[locale]}</span>
                <span className="cap-url">tripnalc.com</span>
              </span>
            </footer>
          </div>
        </div>
        <div ref={hostRef} />
      </div>
      <CaptureSheet
        target={target}
        fileName={name}
        shareUrl={shareUrl ?? window.location.href}
        onClose={onClose}
        top={
          chips.length > 1 && (
            <div className="capx-chips" role="group" aria-label={t("캡처할 카드 고르기")}>
              {chips.map((c) => (
                <button key={c.id} type="button" aria-pressed={picked.includes(c.id)} onClick={() => toggle(c.id)}>
                  {c.label}
                </button>
              ))}
            </div>
          )
        }
      />
    </>
  );
}
