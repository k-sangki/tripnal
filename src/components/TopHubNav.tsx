"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

interface HubTab {
  id: "home" | "golf" | "hiking" | "tide" | "camping" | "overseas";
  href: string;
  emoji: string;
  label: string;
  /** 520px 미만 모바일에서 1줄 6칸에 딱 맞게 줄인 짧은 이름 */
  shortLabel?: string;
}

/**
 * 한국어 페이지 최상단 단일 탭 메뉴 (메인 · 골프 · 등산 · 물때·낚시 · 캠핑 · 해외여행).
 * 등산·캠핑 전용 페이지가 개설되기 전에는 /weather#hiking, /weather#camping 으로 연결해
 * 404 없이 101대 명산·캠핑장 목록으로 바로 이동한다.
 */
const TABS: HubTab[] = [
  { id: "home", href: "/", emoji: "🏠", label: "메인" },
  { id: "golf", href: "/golf", emoji: "⛳", label: "골프" },
  { id: "hiking", href: "/weather#hiking", emoji: "⛰️", label: "등산" },
  { id: "tide", href: "/tide", emoji: "🎣", label: "물때·낚시", shortLabel: "낚시" },
  { id: "camping", href: "/weather#camping", emoji: "🏕️", label: "캠핑" },
  { id: "overseas", href: "/overseas", emoji: "✈️", label: "해외여행", shortLabel: "해외" },
];

export function activeTabId(pathname: string, hash = ""): HubTab["id"] {
  if (pathname === "/golf" || pathname.startsWith("/golf/")) return "golf";
  if (pathname === "/tide" || pathname.startsWith("/tide/")) return "tide";
  if (pathname === "/overseas" || pathname.startsWith("/overseas/")) return "overseas";
  if (pathname === "/hiking" || pathname.startsWith("/hiking/") || (pathname === "/weather" && hash === "#hiking")) {
    return "hiking";
  }
  if (pathname === "/camping" || pathname.startsWith("/camping/") || (pathname === "/weather" && hash === "#camping")) {
    return "camping";
  }
  return "home";
}

export function TopHubNav() {
  const pathname = usePathname() ?? "/";
  const [hash, setHash] = useState("");

  useEffect(() => {
    const sync = () => setHash(window.location.hash);
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [pathname]);

  const activeId = activeTabId(pathname, hash);

  return (
    <nav className="site-bar-tabs" aria-label="주요 메뉴">
      {TABS.map((tab) => {
        const active = tab.id === activeId;
        return (
          <Link
            key={tab.id}
            href={tab.href}
            className={`site-bar-tab${active ? " active" : ""}`}
            aria-current={active ? "page" : undefined}
            aria-label={tab.label}
            onClick={() => {
              const i = tab.href.indexOf("#");
              setHash(i >= 0 ? tab.href.slice(i) : "");
            }}
          >
            <span className="site-bar-ico" aria-hidden>
              {tab.emoji}
            </span>
            {tab.shortLabel ? (
              <>
                <span className="site-bar-lbl-long">{tab.label}</span>
                <span className="site-bar-lbl-short" aria-hidden>
                  {tab.shortLabel}
                </span>
              </>
            ) : (
              <span>{tab.label}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
