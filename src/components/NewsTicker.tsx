"use client";

import { useEffect, useState } from "react";
import type { NewsItem } from "@/lib/weatherNews";

/**
 * 메인 "날씨 속보" 띠: 기상청 특보·기상정보를 오른쪽→왼쪽으로 흘리고, 누르면 기상청 해당 페이지(새 창).
 * 높이를 처음부터 고정해 두고 글만 나중에 채워서 화면이 밀리지 않는다(CLS 0).
 */
export function NewsTicker() {
  const [items, setItems] = useState<NewsItem[] | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/news")
      .then((r) => r.json() as Promise<{ items: NewsItem[] }>)
      .then((j) => alive && setItems(j.items ?? []))
      .catch(() => alive && setItems([]));
    return () => {
      alive = false;
    };
  }, []);

  if (items && !items.length) return null;
  const chars = items?.reduce((n, i) => n + i.text.length + 4, 0) ?? 0;
  const list = (copy: boolean) =>
    items!.map((it, i) => (
      <a key={i} className="news-item" href={it.href} target="_blank" rel="noopener nofollow" tabIndex={copy ? -1 : undefined}>
        <span aria-hidden>{it.icon}</span> {it.text}
      </a>
    ));

  return (
    <section className="news-ticker" aria-label="날씨 속보 (기상청)">
      <span className="news-badge">
        <i aria-hidden />
        날씨 속보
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
          <span className="news-wait">기상청 속보 불러오는 중…</span>
        )}
      </div>
    </section>
  );
}
