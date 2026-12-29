"use client";

import { useEffect, useState, type ReactNode } from "react";
import { INSTALL_GUIDE_EVENT } from "@/lib/pushClient";
import { createPortal } from "react-dom";
import { useLocale } from "./LocaleContext";
import type { Locale } from "@/lib/i18n";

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

/** 카카오톡·네이버·인스타·라인 같은 앱 안 브라우저: 여기선 홈 화면 추가가 안 돼 기본 브라우저로 먼저 열어야 한다 */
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

/** 안드로이드·데스크톱 브라우저 메뉴 (세로 점 3개) */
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

type Platform = "ios" | "android" | "desktop";

interface Step {
  icon: ReactNode;
  text: ReactNode;
}

interface Copy {
  button: string;
  title: string;
  dialogLabel: string;
  subtitle: (n: number) => string;
  merit: string;
  alreadyDone: string;
  ok: string;
  addBadge: string;
  inAppIos: ReactNode;
  inAppAndroid: ReactNode;
  iosSteps: [ReactNode, ReactNode, ReactNode];
  androidSteps: [ReactNode, ReactNode];
  desktopSteps: [ReactNode, ReactNode];
}

const COPY: Record<Locale, Copy> = {
  ko: {
    button: "앱 설치",
    title: "트립날씨 앱 설치",
    dialogLabel: "트립날씨 앱 설치 방법",
    subtitle: (n) => `스토어 없이 ${n}단계, 10초면 끝나요`,
    merit: "홈 화면 아이콘으로 바로 열리고, 주소창 없이 넓게 보여요.",
    alreadyDone: "이미 설치했어요",
    ok: "확인",
    addBadge: "추가",
    inAppIos: (
      <>
        <b>⋯ 메뉴</b>에서 <b>Safari로 열기</b>
      </>
    ),
    inAppAndroid: (
      <>
        <b>⋯ 메뉴</b>에서 <b>다른 브라우저로 열기</b>
      </>
    ),
    iosSteps: [
      <>
        화면 아래 <b>공유 버튼</b> 누르기
      </>,
      <>
        메뉴를 내려 <b>홈 화면에 추가</b>
      </>,
      <>
        오른쪽 위 <b>추가</b> 누르면 끝
      </>,
    ],
    androidSteps: [
      <>
        오른쪽 위 <b>⋮ 메뉴</b> 누르기
      </>,
      <>
        <b>앱 설치</b> 또는 <b>홈 화면에 추가</b> 누르면 끝
      </>,
    ],
    desktopSteps: [
      <>
        주소창 오른쪽 <b>설치 아이콘</b> 또는 <b>⋮ 메뉴</b> 누르기
      </>,
      <>
        <b>트립날씨 설치</b> (Safari는 <b>Dock에 추가</b>) 누르면 끝
      </>,
    ],
  },
  en: {
    button: "Install app",
    title: "Install TripNalc App",
    dialogLabel: "How to install TripNalc app",
    subtitle: (n) => `No app store needed — ${n} quick steps`,
    merit: "Launch from your home screen in one tap with a full-screen view.",
    alreadyDone: "Already installed",
    ok: "OK",
    addBadge: "Add",
    inAppIos: (
      <>
        Tap <b>⋯ Menu</b> → <b>Open in Safari</b>
      </>
    ),
    inAppAndroid: (
      <>
        Tap <b>⋯ Menu</b> → <b>Open in browser</b>
      </>
    ),
    iosSteps: [
      <>
        Tap the <b>Share</b> button at the bottom
      </>,
      <>
        Scroll down and tap <b>Add to Home Screen</b>
      </>,
      <>
        Tap <b>Add</b> at the top right
      </>,
    ],
    androidSteps: [
      <>
        Tap the <b>⋮ Menu</b> at the top right
      </>,
      <>
        Tap <b>Install app</b> or <b>Add to Home screen</b>
      </>,
    ],
    desktopSteps: [
      <>
        Click the <b>Install icon</b> in the address bar or <b>⋮ Menu</b>
      </>,
      <>
        Select <b>Install TripNalc</b> (or <b>Add to Dock</b> in Safari)
      </>,
    ],
  },
  ja: {
    button: "アプリ追加",
    title: "トリップ天気アプリを追加",
    dialogLabel: "トリップ天気アプリの追加方法",
    subtitle: (n) => `ストア不要・${n}ステップで10秒完了`,
    merit: "ホーム画面からワンタップで開けて、画面も広く使えます。",
    alreadyDone: "追加済み",
    ok: "閉じる",
    addBadge: "追加",
    inAppIos: (
      <>
        <b>⋯ メニュー</b>から <b>Safariで開く</b>
      </>
    ),
    inAppAndroid: (
      <>
        <b>⋯ メニュー</b>から <b>他のブラウザで開く</b>
      </>
    ),
    iosSteps: [
      <>
        画面下の <b>共有ボタン</b> をタップ
      </>,
      <>
        下へスクロールして <b>ホーム画面に追加</b>
      </>,
      <>
        右上の <b>追加</b> をタップして完了
      </>,
    ],
    androidSteps: [
      <>
        右上の <b>⋮ メニュー</b> をタップ
      </>,
      <>
        <b>アプリをインストール</b> または <b>ホーム画面に追加</b>
      </>,
    ],
    desktopSteps: [
      <>
        アドレスバー右側の <b>インストールアイコン</b> または <b>⋮ メニュー</b>
      </>,
      <>
        <b>アプリをインストール</b>（Safariは <b>Dockに追加</b>）をクリック
      </>,
    ],
  },
  zh: {
    button: "安裝 App",
    title: "安裝旅遊天氣 App",
    dialogLabel: "如何安裝旅遊天氣 App",
    subtitle: (n) => `免透過商店，${n} 步驟 10 秒完成`,
    merit: "從主畫面圖示一鍵開啟，全螢幕瀏覽更順暢。",
    alreadyDone: "已經安裝",
    ok: "確定",
    addBadge: "加入",
    inAppIos: (
      <>
        點選 <b>⋯ 選單</b> → <b>以 Safari 開啟</b>
      </>
    ),
    inAppAndroid: (
      <>
        點選 <b>⋯ 選單</b> → <b>以其他瀏覽器開啟</b>
      </>
    ),
    iosSteps: [
      <>
        點選畫面下方的 <b>分享按鈕</b>
      </>,
      <>
        往下滑並選擇 <b>加入主畫面</b>
      </>,
      <>
        點選右上角 <b>加入</b> 即完成
      </>,
    ],
    androidSteps: [
      <>
        點選右上角 <b>⋮ 選單</b>
      </>,
      <>
        選擇 <b>安裝應用程式</b> 或 <b>加到主畫面</b>
      </>,
    ],
    desktopSteps: [
      <>
        點選網址列右側的 <b>安裝圖示</b> 或 <b>⋮ 選單</b>
      </>,
      <>
        點選 <b>安裝應用程式</b>（Safari 請選 <b>加入 Dock</b>）
      </>,
    ],
  },
};

function steps(platform: Platform, inApp: boolean, c: Copy): Step[] {
  const list: Step[] = [];
  if (inApp && platform !== "desktop") {
    list.push({
      icon: <OpenIcon />,
      text: platform === "ios" ? c.inAppIos : c.inAppAndroid,
    });
  }
  if (platform === "ios") {
    list.push(
      { icon: <ShareIcon />, text: c.iosSteps[0] },
      { icon: <PlusSquareIcon />, text: c.iosSteps[1] },
      { icon: <span className="install-step-word">{c.addBadge}</span>, text: c.iosSteps[2] },
    );
  } else if (platform === "android") {
    list.push(
      { icon: <DotsIcon />, text: c.androidSteps[0] },
      { icon: <InstallIcon />, text: c.androidSteps[1] },
    );
  } else {
    list.push(
      { icon: <DotsIcon />, text: c.desktopSteps[0] },
      { icon: <InstallIcon />, text: c.desktopSteps[1] },
    );
  }
  return list;
}

/**
 * 앱 설치 버튼(홈 화면에 추가).
 * - variant "fab": 모든 언어(한·영·일·중) 어느 페이지에서나 캡처 버튼 왼쪽에 항상 표시(SK 2026-12-14).
 * - variant "foot": 바닥글.
 * - 이미 앱(standalone)으로 열었거나 설치 완료("이미 설치했어요" / appinstalled)된 경우에만 숨긴다.
 * - beforeinstallprompt가 준비된 브라우저는 바로 설치 창을 띄우고, 그 외(iOS·데스크톱·인앱 브라우저 등)는 짧은 단계 안내를 보여준다.
 */
export function InstallButton({
  variant = "foot",
  locale: localeProp,
}: {
  variant?: "foot" | "fab";
  locale?: Locale;
} = {}) {
  const ctx = useLocale();
  const locale = localeProp ?? ctx.locale;
  const c = COPY[locale];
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
    // 아이폰에서 일정 알림을 켜려 할 때 설치 안내를 연다
    const onGuide = () => variant === "fab" && setGuide(true);
    window.addEventListener(INSTALL_GUIDE_EVENT, onGuide);
    if (!remembered()) {
      const p: Platform = isIos() ? "ios" : isAndroid() ? "android" : "desktop";
      // eslint-disable-next-line react-hooks/set-state-in-effect -- 브라우저 환경과 설치 여부는 클라이언트 마운트 뒤에만 확인 가능
      setPlatform(p);
      setInApp(isInApp());
    }
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      window.removeEventListener(INSTALL_GUIDE_EVENT, onGuide);
    };
  }, [variant]);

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

  const guideSteps = platform ? steps(platform, inApp, c) : [];

  return (
    <>
      <button
        type="button"
        className={variant === "fab" ? "fab fab-sub fab-install" : "foot-install"}
        onClick={click}
      >
        <InstallIcon size={variant === "fab" ? 18 : 16} /> {c.button}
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
            aria-label={c.dialogLabel}
          >
            <div className="sheet install-guide" onClick={(e) => e.stopPropagation()}>
              <div className="install-head">
                {/* eslint-disable-next-line @next/next/no-img-element -- 작은 고정 아이콘 */}
                <img src="/icon-v4-192.png" alt="" width={52} height={52} />
                <div>
                  <b>{c.title}</b>
                  <p className="muted">{c.subtitle(guideSteps.length)}</p>
                </div>
              </div>
              <ol className="install-steps">
                {guideSteps.map((s, i) => (
                  <li key={i}>
                    <span className="install-num">{i + 1}</span>
                    <span className="install-text">{s.text}</span>
                    <span className="install-step-ico">{s.icon}</span>
                  </li>
                ))}
              </ol>
              <p className="install-merit muted">{c.merit}</p>
              <div className="install-actions">
                <button type="button" className="share-btn" onClick={done}>
                  {c.alreadyDone}
                </button>
                <button type="button" className="share-btn primary" onClick={() => setGuide(false)}>
                  {c.ok}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
