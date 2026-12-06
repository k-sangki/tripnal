import Link from "next/link";
import { NoCrawlLink } from "./NoCrawlLink";
import { Logo } from "./Logo";
import { InstallButton } from "./InstallButton";
import { SLOGAN, SLOGAN_C } from "@/lib/brand";
import { AdSlot } from "./AdSlot";
import { AD_SLOTS } from "@/lib/adSlots";

const OV_FONT = `https://fonts.googleapis.com/css2?family=Black+Han+Sans&text=${encodeURIComponent("해외날씨·여행지")}&display=swap`;
/** 띠 아랫줄: 날씨(맑은 곳)와 돈(싼 곳) 두 가지 이득을 짧게, 수고는 적게(3초) */
const OV_SUB = "지금 맑은 곳·싼 곳, 3초 만에 골라보기";

/** "해외날씨 보러가기" 띠 카드 (머리글 아래 맨 위) */
export function OverseasBanner({ className }: { className?: string }) {
  return (
    <Link href="/overseas" className={`ov-banner main${className ? ` ${className}` : ""}`}>
      {/* 제목 글자만 담은 제목용 글꼴 (구글 폰트 text= 부분 로드라 몇 KB) */}
      <link rel="stylesheet" href={OV_FONT} precedence="default" />
      <span className="ov-banner-text">
        <b className="ov-banner-title">
          해외날씨·여행지
          <svg className="ov-plane" viewBox="0 0 24 24" aria-hidden>
            <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" />
          </svg>
        </b>
        <small>{OV_SUB}</small>
      </span>
      <span>보러가기 →</span>
    </Link>
  );
}

/**
 * overseasBanner: 맨 위 "해외날씨 보러가기" 띠 카드 (해외 날씨 페이지에서는 끈다).
 * topAd: 모바일 페이지 최상단(로고 위) 낮은 가로 배너. UI 사이에 끼면 화면이 잘려 보여 맨 위로 (SK 2026-12-06). PC는 사이드 광고가 있어 숨김.
 */
export function SiteHeader({
  overseasBanner = true,
  topAd = false,
}: {
  overseasBanner?: boolean;
  topAd?: boolean;
}) {
  return (
    <>
      {topAd && (
        // 높이 100px 고정 자리: 광고가 채워지면 광고가 위를 덮고, 안 채워지거나 차단되면 아래 "주말 좋은 곳" 띠가 보인다.
        // 자리가 접히지 않아 화면이 흔들리지 않는다(CLS 0).
        <div className="ad-top-wrap mobile-only">
          <Link href="/weekend" className="ad-top-house">
            <span className="ov-banner-text">
              <b>☀️ 이번 주말 날씨 좋은 곳</b>
              <small>집에만 있긴 아까운 캠핑장·산·바다</small>
            </span>
            <span>보러가기 →</span>
          </Link>
          <AdSlot slot={AD_SLOTS.top} format={null} className="ad-top" />
        </div>
      )}
      <header className="topbar">
        <Link href="/" aria-label="트립날씨 tripnalc 홈" className="brand">
          <Logo />
          <span className="slogan">{SLOGAN_C}</span>
        </Link>
        <nav className="top-nav">
          <span className="tagline">
            <Link href="/golf">전국 골프장</Link>·<Link href="/weather">장소별 날씨</Link>
          </span>
        </nav>
      </header>
      {overseasBanner && <OverseasBanner />}
    </>
  );
}

/** langPath: 영어·일본어판이 있는 페이지면 그 경로 (예: "/weather/seoul") → 바닥글에 언어 링크. 외국어판은 noindex라 로봇이 따라가지 않는 링크로 둔다 */
export function SiteFooter({ langPath }: { langPath?: string } = {}) {
  return (
    <footer className="foot">
      {langPath && (
        <nav className="foot-lang" aria-label="Language">
          <span aria-hidden>🌐</span>
          <NoCrawlLink base="/en" tail={langPath} lang="en">
            English
          </NoCrawlLink>
          <span aria-hidden>·</span>
          <NoCrawlLink base="/ja" tail={langPath} lang="ja">
            日本語
          </NoCrawlLink>
          <span aria-hidden>·</span>
          <NoCrawlLink base="/zh" tail={langPath} lang="zh-Hant">
            繁體中文
          </NoCrawlLink>
        </nav>
      )}
      <p>
        트립날씨(tripnalc)는 캠핑날씨·여행날씨·등산·낚시 물때표처럼 대한민국
        레저 활동을 위한 이번주·주말 16일 날씨 서비스입니다. 예보는 수치예보모델
        자료를 3시간 단위로 정리한 것으로 실제 날씨와 다를 수 있습니다.
        산행·출항 전에는 기상청 특보를 꼭 확인하세요.
      </p>
      <nav className="foot-links">
        <Link href="/about">소개</Link>
        <Link href="/weather">장소별 날씨</Link>
        <Link href="/overseas">해외 날씨</Link>
        <Link href="/guide">날씨 가이드</Link>
        <Link href="/privacy">개인정보처리방침</Link>
        <Link href="/contact">문의</Link>
      </nav>
      <InstallButton />
      <p className="foot-slogan">{SLOGAN}</p>
      <p>© 트립날씨 tripnalc.com</p>
    </footer>
  );
}

/** "해외날씨 보러가기"와 같은 모양의 띠 카드. 제목 글자만 담은 제목용 글꼴을 따로 불러온다 */
export function StripBanner({ href, title, cta = "보러가기 →", icon }: { href: string; title: string; cta?: string; icon?: string }) {
  const font = `https://fonts.googleapis.com/css2?family=Black+Han+Sans&text=${encodeURIComponent([...new Set(title)].join(""))}&display=swap`;
  return (
    <Link href={href} className={`ov-banner${title.length > 8 ? " long" : ""}`}>
      <link rel="stylesheet" href={font} precedence="default" />
      <b className="ov-banner-title">
        {icon && <i aria-hidden>{icon}</i>}
        {title}
      </b>
      <span>{cta}</span>
    </Link>
  );
}
