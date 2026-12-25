"use client";

import { LocateIcon } from "../LocateIcon";

/** 탭 홈 맨 위 검색 줄: 검색창 + 현재 위치 */
export function HubSearch({
  placeholder,
  label,
  value,
  onChange,
  onEnter,
  onLocate,
  locating,
  error,
}: {
  placeholder: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  onEnter: () => void;
  onLocate: () => void;
  locating: boolean;
  error: string | null;
}) {
  return (
    <div className="hub-search no-capture">
      <div className="search-row">
        <input
          className="search-input"
          type="search"
          inputMode="search"
          placeholder={placeholder}
          aria-label={label}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && onEnter()}
        />
        <button type="button" className="icon-btn" onClick={onLocate} disabled={locating} aria-label="현재 위치에서 가까운 곳" title="현재 위치">
          <LocateIcon spinning={locating} />
        </button>
      </div>
      {error && <p className="muted">{error}</p>}
    </div>
  );
}
