"use client";

import { useCallback, useEffect, useLayoutEffect, useState, type MouseEvent } from "react";

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export interface PendingTabNav {
  scope: string;
  id: string;
  fromPath: string;
  targetPath: string;
  targetHash: string;
  at: number;
}

/**
 * 각 페이지가 헤더를 개별 렌더링해 라우트 전환 시 네비게이션이 재마운트돼도
 * 클릭한 목표 탭이 잠시 "메인"으로 깜박였다 돌아오지 않도록 모듈 스코프에 유지한다.
 * 최초 SSR 및 첫 하이드레이션에서는 항상 null이므로 SSR/클라이언트 불일치가 없다.
 */
let pendingNav: PendingTabNav | null = null;
const CROSS_PAGE_TTL_MS = 5000;
const SAME_PAGE_SETTLE_MS = 280;

export function parseHref(href: string): { path: string; hash: string } {
  const i = href.indexOf("#");
  if (i < 0) return { path: href || "/", hash: "" };
  return { path: href.slice(0, i) || "/", hash: href.slice(i) };
}

function readValidPending(scope: string): PendingTabNav | null {
  if (!pendingNav) return null;
  if (pendingNav.scope !== scope || Date.now() - pendingNav.at > CROSS_PAGE_TTL_MS) {
    return null;
  }
  return pendingNav;
}

export function resolveDisplayedTab<T extends string>(
  scope: string,
  pathname: string,
  hash: string,
  pending: PendingTabNav | null,
  resolve: (pathname: string, hash: string) => T,
): T {
  if (pending && pending.scope === scope) {
    if (pathname === pending.fromPath || pathname === pending.targetPath) {
      return pending.id as T;
    }
  }
  return resolve(pathname, hash);
}

/**
 * 상단 탭 바의 활성 탭을 라우트·해시 전환 중에도 깜박임 없이 유지하는 공용 훅.
 * - 탭 클릭 시 즉시 목표 탭을 활성 표시하고, 기존 pathname의 hash를 성급히 비우지 않는다.
 * - 라우트 전환으로 컴포넌트가 재마운트돼도 pendingNav를 이어받아 첫 프레임부터 목표 탭을 유지한다.
 * - 브라우저 뒤로가기(popstate)와 해시 변경(hashchange)도 페인트 전에 동기화한다.
 */
export function useHubTab<T extends string>(
  scope: string,
  pathname: string,
  resolve: (pathname: string, hash: string) => T,
) {
  const [pending, setPending] = useState<PendingTabNav | null>(() => readValidPending(scope));
  const [hash, setHash] = useState<string>(() => {
    const p = readValidPending(scope);
    return p && p.targetPath === pathname ? p.targetHash : "";
  });

  useIsoLayoutEffect(() => {
    const syncOnMountOrPath = () => {
      const locHash = window.location.hash;
      const cur = readValidPending(scope);
      if (!cur) {
        setPending(null);
        setHash(locHash);
        return;
      }

      if (cur.targetPath === pathname) {
        if (!cur.targetHash) {
          pendingNav = null;
          setPending(null);
          setHash(locHash);
        } else if (locHash === cur.targetHash) {
          pendingNav = null;
          setPending(null);
          setHash(locHash);
        } else {
          // Next.js soft navigation이 해시를 커밋하는 짧은 구간 동안 목표 해시 유지
          setHash(cur.targetHash);
          setPending(cur);
        }
        return;
      }

      if (cur.fromPath !== pathname) {
        // 탭 외 다른 경로로 이동한 경우 즉시 정리
        pendingNav = null;
        setPending(null);
        setHash(locHash);
      }
    };

    syncOnMountOrPath();

    const onHashChange = () => {
      const h = window.location.hash;
      setHash(h);
      const cur = readValidPending(scope);
      if (cur && cur.targetPath === pathname && cur.targetHash === h) {
        pendingNav = null;
        setPending(null);
      }
    };

    const onPopState = () => {
      pendingNav = null;
      setPending(null);
      setHash(window.location.hash);
    };

    window.addEventListener("hashchange", onHashChange);
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("hashchange", onHashChange);
      window.removeEventListener("popstate", onPopState);
    };
  }, [scope, pathname]);

  useEffect(() => {
    if (!pending) return;
    const waitMs = pending.targetPath === pathname ? SAME_PAGE_SETTLE_MS : CROSS_PAGE_TTL_MS;
    const timer = window.setTimeout(() => {
      const locHash = window.location.hash;
      if (pendingNav?.at === pending.at) pendingNav = null;
      setPending(null);
      setHash(locHash);
    }, waitMs);
    return () => window.clearTimeout(timer);
  }, [pending, pathname]);

  const onTabClick = useCallback(
    (id: T, href: string, e: MouseEvent<HTMLAnchorElement>) => {
      // 새 탭 열기 등 수정 키 클릭은 현재 탭 상태를 바꾸지 않는다
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      const { path: targetPath, hash: targetHash } = parseHref(href);
      const next: PendingTabNav = {
        scope,
        id,
        fromPath: pathname,
        targetPath,
        targetHash,
        at: Date.now(),
      };
      pendingNav = next;
      setPending(next);
      if (targetPath === pathname) {
        setHash(targetHash);
      }
    },
    [scope, pathname],
  );

  const activeId = resolveDisplayedTab(scope, pathname, hash, pending, resolve);

  return { activeId, onTabClick };
}
