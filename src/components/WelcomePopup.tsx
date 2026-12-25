"use client";

import { useEffect, useState } from "react";

/** "한 달간 보지 않기"를 누른 시각(ms)까지 숨긴다 */
const HIDE_KEY = "tripnal:welcome-hide-until";
/** "닫기"는 이번 방문(탭)에서만 숨긴다 */
const SESSION_KEY = "tripnal:welcome-closed";
/** 이번 방문에서 장소나 날짜를 직접 골랐다 (장소를 고르면 다른 페이지로 넘어가기도 해서 저장해 둔다) */
const PICKED_KEY = "tripnal:welcome-picked";
const PICKED_EVENT = "tripnal:picked";
const MONTH_MS = 30 * 24 * 60 * 60 * 1000;
/** 고른 곳의 예보를 먼저 볼 시간 */
const DELAY_MS = 3000;

/**
 * 방문자가 장소·날짜를 직접 골랐을 때 부른다. 이때부터 알림 안내를 띄울 수 있다.
 * 마지막 장소·현재 위치를 자동으로 불러올 때는 부르지 않는다.
 */
export function markPicked() {
  try {
    sessionStorage.setItem(PICKED_KEY, "1");
  } catch {}
  window.dispatchEvent(new Event(PICKED_EVENT));
}

function picked(): boolean {
  try {
    return sessionStorage.getItem(PICKED_KEY) === "1";
  } catch {
    return false;
  }
}

function hidden(): boolean {
  try {
    if (sessionStorage.getItem(SESSION_KEY)) return true;
    return Number(localStorage.getItem(HIDE_KEY) ?? 0) > Date.now();
  } catch {
    // 저장소를 못 쓰는 브라우저에서는 매번 뜨지 않게 아예 보이지 않는다
    return true;
  }
}

/**
 * 처음 온 사람에게 날씨 변화 알림 기능을 알려 주는 안내.
 * 접속하자마자 띄우면 예보를 가리고, 구글이 보는 화면도 어둡게 덮인다(2026-12-25 서치콘솔 실제 URL 테스트로 확인).
 * 그래서 장소나 날짜를 직접 고른 뒤에만 띄운다 (SK 2026-12-25).
 */
export function WelcomePopup() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    // 고르는 동안에는 미루고, 마지막으로 고른 뒤 잠시 지나서 띄운다
    const schedule = () => {
      clearTimeout(timer);
      if (hidden()) return;
      timer = setTimeout(() => setOpen(true), DELAY_MS);
    };
    if (picked()) schedule();
    window.addEventListener(PICKED_EVENT, schedule);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(PICKED_EVENT, schedule);
    };
  }, []);

  function close(month: boolean) {
    try {
      sessionStorage.setItem(SESSION_KEY, "1");
      if (month) localStorage.setItem(HIDE_KEY, String(Date.now() + MONTH_MS));
    } catch {}
    setOpen(false);
  }

  if (!open) return null;
  return (
    <div className="sheet-bg" onClick={() => close(false)} role="dialog" aria-modal="true" aria-labelledby="welcome-title">
      <div className="sheet welcome" onClick={(e) => e.stopPropagation()}>
        <div className="welcome-bell" aria-hidden>
          🔔
        </div>
        <h2 id="welcome-title">날씨가 바뀌면 알려 드려요</h2>
        <p>
          장소와 날짜를 고른 뒤 위쪽의 <b>🔔 날씨 바뀌면 알림</b>을 눌러 두세요. 비 예보가 새로 생기거나 사라질 때, 비의 양·바람·기온이 크게 바뀔 때
          휴대폰으로 알려 드립니다. 회원가입은 필요 없어요.
        </p>
        <p className="muted">아이폰은 Safari에서 &apos;홈 화면에 추가&apos;한 앱에서만 알림을 받을 수 있어요.</p>
        <div className="welcome-btns">
          <button className="share-btn" onClick={() => close(true)}>
            한 달간 보지 않기
          </button>
          <button className="share-btn primary" onClick={() => close(false)}>
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}
