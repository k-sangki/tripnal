"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, type CSSProperties } from "react";
import { localePath, type ForeignLocale } from "@/lib/i18n";
import { useHubTab } from "./useHubTab";

export type ForeignTabId = "home" | "deals" | "months" | "places" | "about";

interface ForeignTab {
  id: ForeignTabId;
  href: string;
  emoji: string;
  label: string;
  shortLabel?: string;
}

const TABS: Record<ForeignLocale, ForeignTab[]> = {
  en: [
    { id: "home", href: "/en", emoji: "🏠", label: "Home" },
    { id: "months", href: "/en#months", emoji: "🗓️", label: "Monthly" },
    { id: "places", href: "/en#places", emoji: "📍", label: "Places" },
    { id: "about", href: "/en/about", emoji: "ℹ️", label: "About" },
  ],
  ja: [
    { id: "home", href: "/ja", emoji: "🏠", label: "ホーム" },
    { id: "deals", href: "/ja/deals", emoji: "🎁", label: "お得情報", shortLabel: "お得" },
    { id: "months", href: "/ja#months", emoji: "🗓️", label: "月別天気", shortLabel: "月別" },
    { id: "places", href: "/ja#places", emoji: "📍", label: "場所一覧", shortLabel: "場所" },
  ],
  zh: [
    { id: "home", href: "/zh", emoji: "🏠", label: "首頁" },
    { id: "deals", href: "/zh/deals", emoji: "🎁", label: "旅遊優惠", shortLabel: "優惠" },
    { id: "months", href: "/zh#months", emoji: "🗓️", label: "每月天氣", shortLabel: "每月" },
    { id: "places", href: "/zh#places", emoji: "📍", label: "熱門地點", shortLabel: "地點" },
  ],
};

export function foreignActiveTabId(locale: ForeignLocale, pathname: string, hash = ""): ForeignTabId {
  const base = localePath(locale, "/");
  const deals = localePath(locale, "/deals");
  const korea = localePath(locale, "/korea/");
  const about = localePath(locale, "/about");

  if (locale !== "en" && (pathname === deals || pathname.startsWith(`${deals}/`))) return "deals";
  if (pathname.startsWith(korea) || (pathname === base && hash === "#months")) return "months";
  if (pathname === base && hash === "#places") return "places";
  if (locale === "en" && pathname === about) return "about";
  return "home";
}

export function ForeignHubNav({ locale }: { locale: ForeignLocale }) {
  const pathname = usePathname() ?? localePath(locale, "/");
  const tabs = TABS[locale];
  const resolve = useCallback((p: string, h: string) => foreignActiveTabId(locale, p, h), [locale]);
  const { activeId, onTabClick } = useHubTab(locale, pathname, resolve);

  return (
    <nav
      className="site-bar-tabs"
      style={{ "--tab-cols": tabs.length } as CSSProperties}
      aria-label={locale === "ja" ? "メインメニュー" : locale === "zh" ? "主選單" : "Main navigation"}
    >
      {tabs.map((tab) => {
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
