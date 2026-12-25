"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useHubTab } from "./useHubTab";

export type HubTabId = "home" | "golf" | "hiking" | "tide" | "camping" | "overseas";

interface HubTab {
  id: HubTabId;
  href: string;
  emoji: string;
  label: string;
  /** 520px 미만 모바일에서 1줄 6칸에 딱 맞게 줄인 짧은 이름 */
  shortLabel?: string;
}

/**
 * 한국어 페이지 최상단 단일 탭 메뉴 (메인 · 골프 · 등산 · 물때·낚시 · 캠핑 · 해외여행).
 * 물때·캠핑 탭은 메인과 같은 예보 화면을 그 활동 기준으로 보여 준다 (SK 2026-12-17). 골프·등산·해외 탭은 탭 홈 (SK 2026-12-25).
 */
const TABS: HubTab[] = [
  { id: "home", href: "/", emoji: "🏠", label: "메인" },
  { id: "golf", href: "/golf", emoji: "⛳", label: "골프" },
  { id: "hiking", href: "/hiking", emoji: "⛰️", label: "등산" },
  { id: "tide", href: "/tide", emoji: "🎣", label: "물때·낚시", shortLabel: "낚시" },
  { id: "camping", href: "/camping", emoji: "🏕️", label: "캠핑" },
  { id: "overseas", href: "/overseas", emoji: "✈️", label: "해외여행", shortLabel: "해외" },
];

export function activeTabId(pathname: string, hash = ""): HubTabId {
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

/** tab: 주소로 알 수 없는 페이지(/weather/{골프장})가 속한 탭 */
export function TopHubNav({ tab }: { tab?: HubTabId }) {
  const pathname = usePathname() ?? "/";
  const { activeId, onTabClick } = useHubTab<HubTabId>("ko", pathname, tab ? () => tab : activeTabId);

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
            onClick={(e) => onTabClick(tab.id, tab.href, e)}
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
