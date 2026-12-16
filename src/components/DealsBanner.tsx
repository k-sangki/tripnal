"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DEALS, daysBetween, dealStatus, kstToday, type DealLocale, type DealTone } from "@/data/korea-deals";
import { localePath, type ForeignLocale } from "@/lib/i18n";

interface ForeignSlide {
  id: string;
  href: string;
  emoji: string;
  title: string;
  sub: string;
  cta: string;
  toneClass: string;
}

const ROTATE_MS = 5000;
const FLIP_MS = 660;

const EN_HIGHLIGHTS: ForeignSlide[] = [
  {
    id: "en-seoul",
    href: "/en/weather/seoul",
    emoji: "🏙️",
    title: "Seoul 16-Day Weather",
    sub: "3-hourly rain, wind & feels-like in Korea time",
    cta: "View →",
    toneClass: "deal-flip-tone tone-mint",
  },
  {
    id: "en-busan",
    href: "/en/weather/busan",
    emoji: "🌊",
    title: "Busan Coastal Forecast",
    sub: "Haeundae & Nampo sea wind, rain & daily temps",
    cta: "View →",
    toneClass: "deal-flip-tone tone-sky",
  },
  {
    id: "en-jeju",
    href: "/en/weather/jeju",
    emoji: "🏝️",
    title: "Jeju Island 16-Day Weather",
    sub: "Check wind gusts & showers before your flight",
    cta: "View →",
    toneClass: "deal-flip-tone tone-peach",
  },
  {
    id: "en-monthly",
    href: "/en#months",
    emoji: "🧥",
    title: "Korea Weather by Month",
    sub: "Average highs, lows & what to wear each month",
    cta: "Guide →",
    toneClass: "deal-flip-tone tone-lavender",
  },
  {
    id: "en-seoraksan",
    href: "/en/weather/seoraksan-daecheongbong",
    emoji: "⛰️",
    title: "Korea Mountain Forecasts",
    sub: "Elevation-adjusted summit feels-like & wind",
    cta: "View →",
    toneClass: "deal-flip-tone tone-sage",
  },
];

function dealSlides(locale: DealLocale, today: string): ForeignSlide[] {
  const out: ForeignSlide[] = [];
  for (const d of DEALS) {
    const text = d.text[locale];
    if (!text) continue;
    const status = dealStatus(d, today);
    if (status === "ended") continue;
    const days = status === "soon" ? daysBetween(today, d.start) : 0;
    const cta =
      status === "soon" && days > 0
        ? locale === "ja"
          ? `あと${days}日 →`
          : `倒數${days}天 →`
        : locale === "ja"
          ? "お得情報 →"
          : "查看優惠 →";
    const tone: DealTone = d.tone;
    out.push({
      id: d.id,
      href: `${localePath(locale, "/deals")}#${d.id}`,
      emoji: "🎁",
      title: text.title,
      sub: text.save,
      cta,
      toneClass: `deal-flip-tone tone-${tone}`,
    });
  }
  return out;
}

/** 현재 인덱스와 다른 무작위 다음 인덱스를 고른다 */
export function pickRandomNext(current: number, length: number, rand = Math.random): number {
  if (length <= 1) return 0;
  const step = 1 + Math.floor(rand() * (length - 1));
  return (current + step) % length;
}

interface FlipState {
  from: ForeignSlide;
  to: ForeignSlide;
  toIndex: number;
  active: boolean;
}

function SlideFace({
  slide,
  interactive,
  className,
}: {
  slide: ForeignSlide;
  interactive: boolean;
  className: string;
}) {
  return (
    <Link
      href={slide.href}
      className={`ov-banner main promo-face promo-face-foreign ${slide.toneClass} ${className}`}
      tabIndex={interactive ? undefined : -1}
      aria-hidden={interactive ? undefined : true}
    >
      <span className="ov-banner-text">
        <b className="ov-banner-title promo-foreign-title">
          <i className="promo-emo" aria-hidden>
            {slide.emoji}
          </i>
          <span className="promo-ellipsis">{slide.title}</span>
        </b>
        <small className="promo-ellipsis">{slide.sub}</small>
      </span>
      <span className="promo-cta" suppressHydrationWarning>
        {slide.cta}
      </span>
    </Link>
  );
}

/**
 * 외국어 페이지(en/ja/zh)용 5초 랜덤 1조각 3D 빌보드 플립 배너.
 * - ja/zh: 진행 중·예정인 한국 여행 혜택(DEALS) 중 5초마다 무작위로 다른 딜을 3D 상하 회전으로 보여주고 /{lang}/deals#{id}로 연결.
 * - en: 한국 주요 여행지·월별 날씨 하이라이트를 5초마다 무작위 3D 회전으로 소개.
 * 한국어판 HubPromoBanner와 똑같은 고정 높이·상하 정중앙 피벗(UI 밀림 0px) 구조를 쓴다.
 */
export function DealsBanner({ locale }: { locale: ForeignLocale }) {
  const slides = useMemo(() => {
    if (locale === "en") return EN_HIGHLIGHTS;
    return dealSlides(locale, kstToday());
  }, [locale]);

  const [index, setIndex] = useState(0);
  const [flip, setFlip] = useState<FlipState | null>(null);
  const [paused, setPaused] = useState(false);
  const finishTimer = useRef<number | null>(null);

  const safeIndex = slides.length ? index % slides.length : 0;

  const clearTimer = useCallback(() => {
    if (finishTimer.current !== null) {
      window.clearTimeout(finishTimer.current);
      finishTimer.current = null;
    }
  }, []);

  const flipRandom = useCallback(() => {
    if (slides.length <= 1) return;
    const baseIndex = flip ? flip.toIndex : safeIndex;
    const targetIndex = pickRandomNext(baseIndex, slides.length);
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
  }, [clearTimer, flip, safeIndex, slides]);

  useEffect(() => clearTimer, [clearTimer]);

  useEffect(() => {
    if (paused || slides.length <= 1) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(flipRandom, ROTATE_MS);
    return () => window.clearInterval(id);
  }, [flipRandom, paused, slides.length]);

  if (!slides.length) return null;
  const frontSlide = flip ? flip.from : slides[safeIndex];

  return (
    <div
      className="promo-stage"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className={`promo-flipper${flip?.active ? " flipping" : ""}`}>
        <SlideFace slide={frontSlide} interactive={!flip} className="promo-face-front" />
        {flip && <SlideFace slide={flip.to} interactive={false} className="promo-face-back" />}
      </div>
    </div>
  );
}
