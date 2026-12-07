"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DONE_KEY = "tripnal-installed";

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as { standalone?: boolean }).standalone === true
  );
}

function isAndroid() {
  return /Android/i.test(navigator.userAgent);
}

/** 카카오톡·네이버·인스타 같은 앱 안 브라우저: 여기선 홈 화면 추가가 안 돼 기본 브라우저로 먼저 열어야 한다 */
function isInApp() {
  return /KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\/|DaumApps|everytimeApp/i.test(navigator.userAgent);
}

function isIos() {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

function remembered() {
  try {
    return localStorage.getItem(DONE_KEY) === "1";
  } catch {
    return false;
  }
}

function remember() {
  try {
    localStorage.setItem(DONE_KEY, "1");
  } catch {}
}

/** 설치 아이콘: 아래 화살표 + 받침 (선 아이콘) */
function InstallIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="install-ico"
    >
      <path d="M12 3.5v11" />
      <path d="M7 10l5 5 5-5" />
      <path d="M4 15.5v4h16v-4" />
    </svg>
  );
}

/** 아이폰 공유 아이콘 (네모 + 위 화살표) */
function ShareIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 3v12" />
      <path d="M8 7l4-4 4 4" />
      <path d="M8 11H6v10h12V11h-2" />
    </svg>
  );
}

/** 홈 화면에 추가 아이콘 (네모 + 더하기) */
function PlusSquareIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="4" y="4" width="16" height="16" rx="4" />
      <path d="M12 8.5v7M8.5 12h7" />
    </svg>
  );
}

/** 안드로이드 크롬 메뉴 (세로 점 3개) */
function DotsIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <circle cx="12" cy="5" r="2" />
      <circle cx="12" cy="12" r="2" />
      <circle cx="12" cy="19" r="2" />
    </svg>
  );
}

/** 바깥 브라우저로 열기 아이콘 */
function OpenIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M14 4h6v6" />
      <path d="M20 4l-9 9" />
      <path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
    </svg>
  );
}

type Platform = "ios" | "android";

interface Step {
  icon: React.ReactNode;
  text: React.ReactNode;
}

function steps(platform: Platform, inApp: boolean): Step[] {
  const list: Step[] = [];
  if (inApp) {
    list.push({
      icon: <OpenIcon />,
      text: (
        <>
          <b>⋯ 메뉴</b>에서 <b>{platform === "ios" ? "Safari로 열기" : "다른 브라우저로 열기"}</b>
        </>
      ),
    });
  }
  if (platform === "ios") {
    list.push(
      {
        icon: <ShareIcon />,
        text: (
          <>
            화면 아래 <b>공유 버튼</b> 누르기
          </>
        ),
      },
      {
        icon: <PlusSquareIcon />,
        text: (
          <>
            메뉴를 내려 <b>홈 화면에 추가</b>
          </>
        ),
      },
      {
        icon: <span className="install-step-word">추가</span>,
        text: (
          <>
            오른쪽 위 <b>추가</b> 누르면 끝
          </>
        ),
      },
    );
  } else {
    list.push(
      {
        icon: <DotsIcon />,
        text: (
          <>
            오른쪽 위 <b>⋮ 메뉴</b> 누르기
          </>
        ),
      },
      {
        icon: <InstallIcon />,
        text: (
          <>
            <b>앱 설치</b> 또는 <b>홈 화면에 추가</b> 누르면 끝
          </>
        ),
      },
    );
  }
  return list;
}

/**
 * 앱 설치 버튼(홈 화면에 추가). variant "fab": 예보 화면 아래 캡처 버튼 옆(메인·장소 페이지, SK 2026-12-07), "foot": 바닥글.
 * 안드로이드·PC 크롬처럼 설치 창(beforeinstallprompt)이 되면 누르자마자 브라우저 설치 창을 띄운다.
 * 아이폰과 설치 창이 안 되는 안드로이드 브라우저(카톡 등 앱 안 브라우저 포함)는 짧은 단계 안내를 보여주고,
 * "이미 설치했어요"를 누르면 다시 보이지 않는다. 홈 화면에서 연 경우에는 항상 숨긴다.
 */
export function InstallButton({ variant = "foot" }: { variant?: "foot" | "fab" } = {}) {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [platform, setPlatform] = useState<Platform | null>(null);
  const [inApp, setInApp] = useState(false);
  const [guide, setGuide] = useState(false);

  useEffect(() => {
    if (isStandalone()) return;
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPrompt);
    };
    const onInstalled = () => {
      remember();
      setPrompt(null);
      setPlatform(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    if (!remembered()) {
      const p: Platform | null = isIos() ? "ios" : isAndroid() ? "android" : null;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- 브라우저 정보는 그린 뒤에만 알 수 있다
      setPlatform(p);
      setInApp(isInApp());
    }
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!prompt && !platform) return null;

  const click = async () => {
    if (prompt) {
      await prompt.prompt();
      const { outcome } = await prompt.userChoice;
      if (outcome === "accepted") {
        remember();
        setPlatform(null);
      }
      setPrompt(null);
      return;
    }
    setGuide(true);
  };

  const done = () => {
    remember();
    setGuide(false);
    setPlatform(null);
  };

  return (
    <>
      <button
        className={variant === "fab" ? "fab fab-sub fab-install" : "foot-install"}
        onClick={click}
      >
        <InstallIcon size={variant === "fab" ? 18 : 16} /> 앱 설치
      </button>
      {/* 안내 창은 body에 그려야 화면 전체를 덮는다 */}
      {guide &&
        platform &&
        createPortal(
          <div
            className="sheet-bg"
            onClick={() => setGuide(false)}
            role="dialog"
            aria-modal="true"
            aria-label="트립날씨 앱 설치 방법"
          >
            <div className="sheet install-guide" onClick={(e) => e.stopPropagation()}>
              <div className="install-head">
                {/* eslint-disable-next-line @next/next/no-img-element -- 작은 고정 아이콘 */}
                <img src="/icon-v4-192.png" alt="" width={52} height={52} />
                <div>
                  <b>트립날씨 앱 설치</b>
                  <p className="muted">스토어 없이 {steps(platform, inApp).length}단계, 10초면 끝나요</p>
                </div>
              </div>
              <ol className="install-steps">
                {steps(platform, inApp).map((s, i) => (
                  <li key={i}>
                    <span className="install-num">{i + 1}</span>
                    <span className="install-text">{s.text}</span>
                    <span className="install-step-ico">{s.icon}</span>
                  </li>
                ))}
              </ol>
              <p className="install-merit muted">홈 화면 아이콘으로 바로 열리고, 주소창 없이 넓게 보여요.</p>
              <div className="install-actions">
                <button className="share-btn" onClick={done}>
                  이미 설치했어요
                </button>
                <button className="share-btn primary" onClick={() => setGuide(false)}>
                  확인
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
