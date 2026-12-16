"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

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
const FLIP_MS = 660;

function currentHub(pathname: string): PromoSlide["id"] | null {
  if (pathname === "/golf" || pathname.startsWith("/golf/")) return "golf";
  if (pathname === "/tide" || pathname.startsWith("/tide/")) return "tide";
  if (pathname === "/overseas" || pathname.startsWith("/overseas/")) return "overseas";
  if (pathname === "/hiking" || pathname.startsWith("/hiking/")) return "hiking";
  if (pathname === "/camping" || pathname.startsWith("/camping/")) return "camping";
  return null;
}

interface FlipState {
  from: PromoSlide;
  to: PromoSlide;
  toIndex: number;
  active: boolean;
}

function SlideFace({
  slide,
  slides,
  activeIndex,
  onSelect,
  interactive,
  className,
}: {
  slide: PromoSlide;
  slides: PromoSlide[];
  activeIndex: number;
  onSelect: (idx: number) => void;
  interactive: boolean;
  className: string;
}) {
  return (
    <div className={`ov-banner main promo-face ${slide.tone} ${className}`}>
      <Link href={slide.href} className="promo-link" tabIndex={interactive ? undefined : -1}>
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
      <div className="promo-dots" role={interactive ? "tablist" : undefined} aria-label={interactive ? "추천 날씨 배너 전환" : undefined}>
        {slides.map((s, i) => (
          <button
            key={s.id}
            type="button"
            role={interactive ? "tab" : undefined}
            aria-selected={interactive ? i === activeIndex : undefined}
            aria-label={interactive ? `${s.title} 보기` : undefined}
            tabIndex={interactive ? undefined : -1}
            className={`promo-dot${i === activeIndex ? " on" : ""}`}
            onClick={() => onSelect(i)}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * 상단 탭 5개(골프·등산·낚시·캠핑·해외)를 5초마다 한 조각 3D 빌보드 플립(rotateX)으로 순환 소개하는 자체 프로모션 배너.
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
  const [flip, setFlip] = useState<FlipState | null>(null);
  const [paused, setPaused] = useState(false);
  const finishTimer = useRef<number | null>(null);

  const safeIndex = index % slides.length;
  const current = slides[safeIndex];

  const clearTimer = useCallback(() => {
    if (finishTimer.current !== null) {
      window.clearTimeout(finishTimer.current);
      finishTimer.current = null;
    }
  }, []);

  const goTo = useCallback(
    (nextRaw: number) => {
      const targetIndex = ((nextRaw % slides.length) + slides.length) % slides.length;
      const baseIndex = flip ? flip.toIndex : safeIndex;
      if (targetIndex === baseIndex) return;

      const reduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced) {
        clearTimer();
        setFlip(null);
        setIndex(targetIndex);
        return;
      }

      clearTimer();
      const fromSlide = slides[baseIndex];
      const toSlide = slides[targetIndex];
      setFlip({ from: fromSlide, to: toSlide, toIndex: targetIndex, active: false });

      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          setFlip((prev) => (prev ? { ...prev, active: true } : null));
        });
      });

      finishTimer.current = window.setTimeout(() => {
        setIndex(targetIndex);
        setFlip(null);
        finishTimer.current = null;
      }, FLIP_MS);
    },
    [clearTimer, flip, safeIndex, slides],
  );

  useEffect(() => clearTimer, [clearTimer]);

  useEffect(() => {
    if (paused || slides.length <= 1) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      goTo((flip ? flip.toIndex : safeIndex) + 1);
    }, ROTATE_MS);
    return () => window.clearInterval(id);
  }, [flip, goTo, paused, safeIndex, slides.length]);

  const frontSlide = flip ? flip.from : current;
  const frontIndex = flip ? slides.findIndex((s) => s.id === flip.from.id) : safeIndex;

  return (
    <div
      className={`promo-stage${className ? ` ${className}` : ""}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <link rel="stylesheet" href={PROMO_FONT} precedence="default" />
      <div className={`promo-flipper${flip?.active ? " flipping" : ""}`}>
        <SlideFace
          slide={frontSlide}
          slides={slides}
          activeIndex={frontIndex >= 0 ? frontIndex : safeIndex}
          onSelect={goTo}
          interactive={!flip}
          className="promo-face-front"
        />
        {flip && (
          <SlideFace
            slide={flip.to}
            slides={slides}
            activeIndex={flip.toIndex}
            onSelect={goTo}
            interactive={false}
            className="promo-face-back"
          />
        )}
      </div>
    </div>
  );
}
