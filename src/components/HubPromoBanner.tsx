"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

interface PromoSlide {
  id: "golf" | "hiking" | "tide" | "camping" | "overseas";
  href: string;
  title: string;
  emoji: string;
  sub: string;
  tone: string;
}

const SLIDES: PromoSlide[] = [
  {
    id: "golf",
    href: "/golf",
    title: "전국 골프장 날씨",
    emoji: "⛳",
    sub: "469곳 CC 티오프 비·돌풍·안개, 라운드 전 3초 확인",
    tone: "promo-golf",
  },
  {
    id: "hiking",
    href: "/weather#hiking",
    title: "전국 101대 명산 날씨",
    emoji: "⛰️",
    sub: "평지 말고 정상 고도 보정! 체감온도·돌풍·산행 길잡이",
    tone: "promo-hiking",
  },
  {
    id: "tide",
    href: "/tide",
    title: "물때표·바다낚시",
    emoji: "🎣",
    sub: "오늘 몇 물? 서해·남해·동해 만조·간조와 파고·돌풍",
    tone: "promo-tide",
  },
  {
    id: "camping",
    href: "/weather#camping",
    title: "전국 캠핑장 날씨",
    emoji: "🏕️",
    sub: "밤 최저기온·일교차·타프 돌풍, 1박2일 준비 한눈에",
    tone: "promo-camping",
  },
  {
    id: "overseas",
    href: "/overseas",
    title: "해외날씨·여행지",
    emoji: "✈️",
    sub: "지금 맑은 곳·싼 곳, 3초 만에 골라보기",
    tone: "promo-overseas",
  },
];

const PROMO_CHARS = [...new Set(SLIDES.map((s) => s.title).join(""))].join("");
const PROMO_FONT = `https://fonts.googleapis.com/css2?family=Black+Han+Sans&text=${encodeURIComponent(PROMO_CHARS)}&display=swap`;
const ROTATE_MS = 5000;

function currentHub(pathname: string): PromoSlide["id"] | null {
  if (pathname === "/golf" || pathname.startsWith("/golf/")) return "golf";
  if (pathname === "/tide" || pathname.startsWith("/tide/")) return "tide";
  if (pathname === "/overseas" || pathname.startsWith("/overseas/")) return "overseas";
  if (pathname === "/hiking" || pathname.startsWith("/hiking/")) return "hiking";
  if (pathname === "/camping" || pathname.startsWith("/camping/")) return "camping";
  return null;
}

/**
 * 상단 탭 5개(골프·등산·낚시·캠핑·해외)를 5초마다 순환 소개하는 자체 프로모션 배너.
 * 현재 보고 있는 허브 페이지는 제외하고 나머지 탭의 핵심 가치를 알려 클릭을 유도한다.
 */
export function HubPromoBanner({ className }: { className?: string }) {
  const pathname = usePathname() ?? "/";
  const activeHub = currentHub(pathname);
  const slides = useMemo(
    () => (activeHub ? SLIDES.filter((s) => s.id !== activeHub) : SLIDES),
    [activeHub],
  );
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const safeIndex = index % slides.length;
  const slide = slides[safeIndex];

  useEffect(() => {
    if (paused || slides.length <= 1) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      setIndex((n) => (n + 1) % slides.length);
    }, ROTATE_MS);
    return () => window.clearInterval(id);
  }, [paused, slides.length]);

  return (
    <div
      className={`ov-banner main promo-banner ${slide.tone}${className ? ` ${className}` : ""}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <link rel="stylesheet" href={PROMO_FONT} precedence="default" />
      <Link key={slide.id} href={slide.href} className="promo-link">
        <span className="ov-banner-text">
          <b className="ov-banner-title">
            {slide.title}
            <i className="promo-emo" aria-hidden>
              {slide.emoji}
            </i>
          </b>
          <small>{slide.sub}</small>
        </span>
        <span className="promo-cta">보러가기 →</span>
      </Link>
      <div className="promo-dots" role="tablist" aria-label="추천 날씨 배너 전환">
        {slides.map((s, i) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={i === safeIndex}
            aria-label={`${s.title} 보기`}
            className={`promo-dot${i === safeIndex ? " on" : ""}`}
            onClick={() => setIndex(i)}
          />
        ))}
      </div>
    </div>
  );
}
