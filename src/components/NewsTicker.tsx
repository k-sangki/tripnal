"use client";

import { useEffect, useState } from "react";
import type { NewsItem } from "@/lib/weatherNews";

/**
 * 메인 "날씨 속보" 띠: 기상청 특보·기상정보를 오른쪽→왼쪽으로 흘리고, 누르면 기상청 해당 페이지(새 창).
 * 높이를 처음부터 고정해 두고 글만 나중에 채워서 화면이 밀리지 않는다(CLS 0).
 */
const LABEL = {
  ko: { badge: "날씨 속보", aria: "날씨 속보 (기상청)", wait: "기상청 속보 불러오는 중…" },
  en: { badge: "Weather alerts", aria: "Weather alerts (Korea Meteorological Administration, AI-translated)", wait: "Loading KMA alerts…" },
  ja: { badge: "気象速報", aria: "気象速報（韓国気象庁・AI翻訳）", wait: "韓国気象庁の速報を読み込み中…" },
  zh: { badge: "天氣快報", aria: "天氣快報（韓國氣象廳・AI翻譯）", wait: "正在載入韓國氣象廳快報…" },
} as const;

/** locale: 외국어 화면은 AI 번역판(/api/news?lang=), 기상청 영문 사이트로 연결 */
export function NewsTicker({ locale = "ko" }: { locale?: keyof typeof LABEL }) {
  const L = LABEL[locale];
  const [items, setItems] = useState<NewsItem[] | null>(null);

  useEffect(() => {
    let alive = true;
    fetch(locale === "ko" ? "/api/news" : `/api/news?lang=${locale}`)
      .then((r) => r.json() as Promise<{ items: NewsItem[] }>)
      .then((j) => alive && setItems(j.items ?? []))
      .catch(() => alive && setItems([]));
    return () => {
      alive = false;
    };
  }, [locale]);

  if (items && !items.length) return null;
  const chars = items?.reduce((n, i) => n + i.text.length + 4, 0) ?? 0;
  const list = (copy: boolean) =>
    items!.map((it, i) => (
      <a key={i} className="news-item" href={it.href} target="_blank" rel="noopener nofollow" tabIndex={copy ? -1 : undefined}>
        <span aria-hidden>{it.icon}</span> {it.text}
      </a>
    ));

  return (
    <section className="news-ticker" aria-label={L.aria}>
      <span className="news-badge">
        <i aria-hidden />
        {L.badge}
      </span>
      <div className="news-track">
        {items ? (
          <div className="news-run" style={{ animationDuration: `${Math.max(18, chars * 0.3)}s` }}>
            <div className="news-list">{list(false)}</div>
            <div className="news-list" aria-hidden>
              {list(true)}
            </div>
          </div>
        ) : (
          <span className="news-wait">{L.wait}</span>
        )}
      </div>
    </section>
  );
}
