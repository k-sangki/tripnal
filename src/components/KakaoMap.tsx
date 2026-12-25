"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "./LocaleContext";
import { KAKAO_JS_KEY as KEY, loadSdk, type KLatLng, type KMap, type KMarker, type KakaoMaps } from "@/lib/kakaoSdk";

/** 위치 확인·선택용 지도. 지도를 누르면 "이 위치의 예보 보기" 버튼이 뜨고, 누르면 그 지점의 날씨로 바뀐다. */
export function KakaoMap({
  lat,
  lon,
  onPick,
  label,
}: {
  lat: number;
  lon: number;
  onPick: (lat: number, lon: number) => void;
  /** 누른 지점에 띄우는 버튼 글자 (기본: 이 위치의 예보 보기) */
  label?: string;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<{ map: KMap; marker: KMarker; maps: KakaoMaps } | null>(null);
  const pickRef = useRef(onPick);
  const [failed, setFailed] = useState<string | null>(null);
  const t = useT();
  const pickLabel = useRef(label ?? t("이 위치의 예보 보기"));

  useEffect(() => {
    pickRef.current = onPick;
  }, [onPick]);

  useEffect(() => {
    if (!KEY || !el.current) return;
    let cancelled = false;
    loadSdk()
      .then((maps) => {
        if (cancelled || !el.current) return;
        const center = new maps.LatLng(lat, lon);
        const m = new maps.Map(el.current, { center, level: 9 });
        const marker = new maps.Marker({ position: center, map: m });
        // 누른 지점에 띄우는 버튼 (지도를 끌어 옮기는 것과 구분)
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "map-pick";
        btn.textContent = pickLabel.current;
        const overlay = new maps.CustomOverlay({ position: center, content: btn, yAnchor: 1.3, clickable: true });
        let picked: KLatLng | null = null;
        btn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          if (!picked) return;
          overlay.setMap(null);
          pickRef.current(picked.getLat(), picked.getLng());
        });
        maps.event.addListener(m, "click", (e) => {
          picked = e.latLng;
          overlay.setPosition(e.latLng);
          overlay.setMap(m);
        });
        map.current = { map: m, marker, maps };
      })
      .catch((e: Error) => setFailed(e.message));
    return () => {
      cancelled = true;
    };
    // 지도는 한 번만 만들고 위치 변경은 아래 effect에서 반영
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const p = new m.maps.LatLng(lat, lon);
    m.marker.setPosition(p);
    m.map.setCenter(p);
  }, [lat, lon]);

  if (!KEY || failed) {
    return (
      <div className="map-box">
        <div className="map-empty">
          {!KEY
            ? "지도 키(NEXT_PUBLIC_KAKAO_JS_KEY)가 배포에 들어가지 않았습니다."
            : failed === "timeout"
              ? "지도 응답이 늦습니다. 잠시 후 다시 열어 주세요."
              : "카카오가 지도를 거부했습니다. 카카오 앱의 JavaScript SDK 도메인에 이 주소가 등록됐는지, 카카오맵 사용 설정이 켜졌는지 확인해 주세요."}
        </div>
      </div>
    );
  }
  return <div className="map-box" ref={el} role="application" aria-label={t("지도에서 위치 선택")} />;
}
