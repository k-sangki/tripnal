"use client";

import Link from "next/link";
import { dealsSummary, kstToday, type DealLocale } from "@/data/korea-deals";
import { localePath } from "@/lib/i18n";

const T: Record<DealLocale, { title: (n: number) => string; soon: (name: string, d: number) => string; more: string }> = {
  ja: { title: (n) => `🎁 韓国旅行のお得情報 ${n}件`, soon: (name, d) => `${name} あと${d}日`, more: "見る →" },
  zh: { title: (n) => `🎁 韓國旅遊優惠 ${n}則`, soon: (name, d) => `${name} 倒數${d}天`, more: "查看 →" },
};
const SHORT: Record<string, Record<DealLocale, string>> = {
  "korea-grand-sale-2027": { ja: "グランドセール", zh: "購物觀光節" },
};

/** 일본어·번체 메인 검색창 위 한 줄 띠 → /{lang}/deals (SK 승인 2026-12-07) */
export function DealsBanner({ locale }: { locale: DealLocale }) {
  // 날짜는 브라우저에서 다시 계산 (정적 HTML이 남아 있어도 D-day가 맞게)
  const { active, next } = dealsSummary(kstToday(), locale);
  if (!active) return null;
  const t = T[locale];
  return (
    <Link href={localePath(locale, "/deals")} className="deals-banner">
      <b suppressHydrationWarning>{t.title(active)}</b>
      {next && next.days > 0 ? (
        <span className="deals-badge" suppressHydrationWarning>
          {t.soon(SHORT[next.deal.id]?.[locale] ?? next.deal.text[locale]?.title, next.days)}
        </span>
      ) : (
        <span className="deals-more">{t.more}</span>
      )}
    </Link>
  );
}
