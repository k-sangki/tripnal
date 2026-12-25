"use client";

import { useMemo, useState } from "react";
import { matchScore } from "@/lib/fuzzy";

export interface CityName {
  slug: string;
  name: string;
  en: string;
  country: string;
  aliases?: string[];
}

/** 여행지 이름으로 한 곳 고르기 */
export function CityPick<T extends CityName>({ cities, picked, onPick }: { cities: T[]; picked: T | null; onPick: (c: T | null) => void }) {
  const [text, setText] = useState("");
  const hits = useMemo(() => {
    if (picked || !text.trim()) return [];
    return cities
      .map((c) => ({ c, s: matchScore(text, [c.name, c.en, c.country, ...(c.aliases ?? [])]) }))
      .filter((x) => x.s != null)
      .sort((a, b) => a.s! - b.s!)
      .slice(0, 5)
      .map((x) => x.c);
  }, [picked, text, cities]);
  return (
    <>
      <input
        type="search"
        placeholder="여행지 이름"
        aria-label="여행지"
        autoFocus
        value={picked ? picked.name : text}
        onChange={(e) => {
          onPick(null);
          setText(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || !hits[0]) return;
          e.preventDefault();
          onPick(hits[0]);
        }}
      />
      {hits.length > 0 && (
        <ul>
          {hits.map((c) => (
            <li key={c.slug}>
              <button type="button" onClick={() => onPick(c)}>
                <b>{c.name}</b> <small>{c.country}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
