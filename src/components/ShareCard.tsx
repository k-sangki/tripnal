"use client";

import { useEffect, useState, type ReactNode } from "react";
import { loadKakaoShare, sendKakao } from "@/lib/kakaoShare";
import { trackShare } from "@/lib/track";
import { withUtm } from "@/lib/utm";

/** 잠깐 떴다 사라지는 알림 한 줄 */
export function useToast() {
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2000);
    return () => clearTimeout(t);
  }, [toast]);
  const node = toast && (
    <div className="toast" role="status">
      {toast}
    </div>
  );
  return [node, setToast] as const;
}

/** 티타임·1박 화면 아래 "○○에게 보내기": 카카오톡·링크 복사·캡처 */
export function ShareCard({ title, path, kind, onCapture, children }: { title: string; /** "/weather/…?tee=…" */ path: string; /** 통계 이름 */ kind: string; onCapture: () => void; /** 단추 아래 덧붙일 링크 */ children?: ReactNode }) {
  const [toast, setToast] = useToast();
  const [kakao, setKakao] = useState<Awaited<ReturnType<typeof loadKakaoShare>> | null>(null);

  // 카톡 공유 도구는 미리 받아 둔다 (누른 뒤에 받으면 카톡이 안 열리는 폰이 있다)
  useEffect(() => {
    let off = false;
    loadKakaoShare()
      .then((k) => !off && setKakao(k))
      .catch(() => {});
    return () => {
      off = true;
    };
  }, []);

  const url = () => `${window.location.origin}${path}`;
  const copy = async () => {
    trackShare("link", kind);
    try {
      await navigator.clipboard.writeText(url());
      setToast("링크가 복사되었습니다");
    } catch {
      setToast("복사하지 못했어요. 주소창의 주소를 복사해 주세요");
    }
  };
  const talk = () => {
    if (!kakao) return;
    trackShare("kakao", kind);
    try {
      sendKakao(kakao, withUtm(url(), "kakao"));
    } catch {
      setToast("카카오톡을 열지 못했어요");
    }
  };

  return (
    <section className="card no-capture">
      <h2 className="card-title">{title}</h2>
      <div className="rd-share">
        {kakao && (
          <button type="button" className="talk" onClick={talk}>
            카카오톡
          </button>
        )}
        <button type="button" onClick={copy}>
          링크 복사
        </button>
        <button type="button" onClick={onCapture}>
          📸 캡처
        </button>
      </div>
      {children}
      {toast}
    </section>
  );
}
