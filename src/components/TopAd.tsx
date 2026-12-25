import Link from "next/link";
import { AdSlot } from "./AdSlot";
import { AD_SLOTS } from "@/lib/adSlots";

export type TopAdHouse = { href: string; title: string; sub: string; more: string };

/** 기본 띠: 이번 주말 날씨 좋은 곳 */
export const HOUSE_WEEKEND: TopAdHouse = {
  href: "/weekend",
  title: "☀️ 이번 주말 날씨 좋은 곳",
  sub: "집에만 있긴 아까운 캠핑장·산·바다",
  more: "보러가기 →",
};

/**
 * 모바일 페이지 최상단(로고 위) 낮은 가로 배너 (SK 2026-12-06·07: 모든 모바일 페이지).
 * 높이 100px 고정 자리: 광고가 채워지면 광고가 위를 덮고, 안 채워지거나 차단되면 아래 띠(house)가 보인다.
 * 자리가 접히지 않아 화면이 흔들리지 않는다(CLS 0). PC(1024px 이상)는 숨김.
 */
export function TopAd({ house = HOUSE_WEEKEND, className, slot = AD_SLOTS.top, fixed }: { house?: TopAdHouse; className?: string; slot?: string; /** 고정 크기 광고 단위 (예: 320×100) */ fixed?: { width: number; height: number } }) {
  return (
    <div className={`ad-top-wrap mobile-only${className ? ` ${className}` : ""}`}>
      <Link href={house.href} className="ad-top-house">
        <span className="ov-banner-text">
          <b>{house.title}</b>
          <small>{house.sub}</small>
        </span>
        <span>{house.more}</span>
      </Link>
      <AdSlot slot={slot} format={null} className={fixed ? "ad-top ad-fixed" : "ad-top"} style={fixed} />
    </div>
  );
}
