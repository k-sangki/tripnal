"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { CapturePicker, scanCapItems } from "./CapturePicker";
import { InstallButton } from "./InstallButton";
import { LocaleProvider, useT } from "./LocaleContext";
import type { Locale } from "@/lib/i18n";

/**
 * 모든 페이지의 "앱 설치" + "캡처해서 공유" 버튼 (SK 2026-12-08 / 설치 버튼 전체 페이지 확대 2026-12-14).
 * 예보·물때·월별 날씨처럼 전용 캡처 틀이 있는 화면은 그 화면이 버튼을 직접 띄우므로(useCaptureOwner) 여기서는 숨긴다.
 */
let owners = 0;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
function subscribe(f: () => void) {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
}

/** 자기 캡처 버튼을 띄우는 화면이 부른다 */
export function useCaptureOwner() {
  useEffect(() => {
    owners++;
    emit();
    return () => {
      owners--;
      emit();
    };
  }, []);
}

/** 글만 있는 설명 페이지(가이드·소개·개인정보·문의)에는 캡처 버튼을 두지 않는다 (SK 2026-12-08) */
const TEXT_ONLY = /^(\/(en|ja|zh))?\/(guide|about|privacy|contact)(\/|$)/;

function Fab() {
  const t = useT();
  const pathname = usePathname();
  const owned = useSyncExternalStore(subscribe, () => owners > 0, () => true);
  const [has, setHas] = useState(false);
  const [open, setOpen] = useState(false);

  // 찍을 카드가 있는 페이지에서만 캡처 버튼을 보인다 (페이지를 옮기면 다시 센다)
  useEffect(() => {
    const id = setTimeout(() => setHas(scanCapItems().length > 0), 400);
    return () => clearTimeout(id);
  }, [pathname]);

  if (owned) return null;
  const canCapture = has && !TEXT_ONLY.test(pathname ?? "");
  return (
    <>
      {!open && (
        <div className="fab-bar fab-corner">
          <InstallButton variant="fab" />
          {canCapture && (
            <button className="fab" onClick={() => setOpen(true)} aria-label={t("캡처해서 공유")}>
              <i className="logo-dot" aria-hidden />
              <span className="fab-short">{t("캡처")}</span>
              <span className="fab-long">{t("캡처해서 공유")}</span>
            </button>
          )}
        </div>
      )}
      {open && <CapturePicker onClose={() => setOpen(false)} />}
    </>
  );
}

export function CaptureFab({ locale }: { locale: Locale }) {
  return (
    <LocaleProvider locale={locale}>
      <Fab />
    </LocaleProvider>
  );
}
