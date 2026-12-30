"use client";

import Link from "next/link";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { getLeisure, type LeisureId } from "@/lib/leisure";
import { parseInterval, intervalLong, type Interval } from "@/lib/interval";
import { clampPeriod, inPeriod, periodLabel, type Period } from "@/lib/period";
import { FORECAST_VERSION } from "@/lib/forecastClient";
import { kstDate, kstHourKey } from "@/lib/time";
import type { Forecast } from "@/lib/weather/types";
import { AdSlot } from "./AdSlot";
import { TopAd, HOUSE_WEEKEND, type TopAdHouse } from "./TopAd";
import { AD_SLOTS } from "@/lib/adSlots";
import { CaptureFrame } from "./CaptureFrame";
import { AlertButton } from "./AlertButton";
import { CapturePicker } from "./CapturePicker";
import { useCaptureOwner } from "./CaptureFab";
import { HubPromoBanner } from "./HubPromoBanner";
import { DealsBanner } from "./DealsBanner";
import { InstallButton } from "./InstallButton";
import { ForecastTable } from "./ForecastTable";
import { IntervalPicker } from "./IntervalPicker";
import { KakaoMap } from "./KakaoMap";
import { LeisureTabs } from "./LeisureTabs";
import { useLocale, useT } from "./LocaleContext";
import { PeriodPicker } from "./PeriodPicker";
import { FarCaptureFrame, FarPicker, FarResult, FarToggle, defaultFar, farCity, farLabel, useFarWeeks, type FarRange } from "./FarNormals";
import { SearchBar } from "./SearchBar";
import { WarningTicker } from "./WarningTicker";
import { pickDefault, VerdictCard } from "./VerdictCard";
import { NearbyBestCard } from "./NearbyBestCard";
import { nearbyKind } from "@/lib/nearbyBest";
import { ROUND_CAPS, RoundView } from "./golf/RoundView";
import { TeePicker } from "./golf/TeePicker";
import { addRound } from "@/lib/rounds";
import { parseTee } from "@/lib/teeTime";
import { parseNight } from "@/lib/campNight";
import { parseHike } from "@/lib/hike";
import { addHike } from "@/lib/hikes";
import { addStay } from "@/lib/stays";
import { NightPicker } from "./camp/NightPicker";
import { NIGHT_CAPS, NightView } from "./camp/NightView";
import { HikeDatePicker } from "./hiking/HikeDatePicker";
import { HIKE_CAPS, HikeView } from "./hiking/HikeView";
import { trackEvent } from "@/lib/track";
import { FavButton } from "./FavButton";
import { MyPlaces } from "./MyPlaces";
import { KoreaTripCard } from "./koreatrip/KoreaTripCard";
import { PlanCard } from "./PlanCard";
import { TideCard } from "./sea/TideCard";
import { markPicked, WelcomePopup } from "./WelcomePopup";
import { Flag, withFlags } from "./Flag";

export interface AppPlace {
  name: string;
  lat: number;
  lon: number;
  address?: string;
  elevation?: number;
  /** 장소 페이지(/weather/slug)에서 온 경우 */
  slug?: string;
}



interface Props {
  initialPlace: AppPlace | null;
  initialForecast?: Forecast | null;
  initialLeisure?: string | null;
  initialFrom?: string | null;
  initialTo?: string | null;
  initialInterval?: string | null;
  /** 장소 페이지의 h1 뒤에 붙는 검색 키워드 (예: "16일 날씨") */
  headingSuffix?: string;
  /** 장소 페이지 h1 바로 아래 한 줄 요약 (처음 연 장소일 때만 보임) */
  answerLine?: string | null;
  /** 해외 여행지 페이지: 검색·지도·특보·알림 없이, 날짜·시각은 이 현지 시간대(UTC와의 차이, 분)로 */
  overseasOffset?: number;
  /** 장소 페이지: 같은 레저의 가까운 곳 (판정이 나쁜 날 대안으로 보여 준다) */
  /** false면 광고 자리를 두지 않는다 (검색에서 뺀 틀 페이지) */
  ads?: boolean;
  /**
   * 홈: 위치를 모를 때 보여 줄 서울 예보를 서버에서 미리 받아 HTML에 넣는다 (SK 2026-12-10, 구글 렌더링 대비).
   * 브라우저에서는 지금처럼 마지막 장소 → 현재 위치 순으로 바꾼다.
   */
  defaultForecast?: Forecast | null;
  /**
   * 상단 탭 화면(메인·골프·등산·물때·캠핑, SK 2026-12-17): 활동 고르기 칸을 없애고 탭이 활동을 정한다.
   * 마지막에 본 활동을 저장소에서 되살리지 않는다 (탭마다 그 활동 항목이 위로 오게).
   */
  tabMode?: boolean;
  /** 외국어 메인: 검색창 아래 "내 한국 여행" */
  koreaTrip?: boolean;
  /** 골프·등산·물때·캠핑 탭: 다른 곳을 검색·선택해도 활동은 그 탭 것으로 둔다 (메인 탭은 검색한 곳에 맞게 바뀜) */
  lockLeisure?: boolean;
  /** 골프장 페이지의 티타임(?tee=YYYY-MM-DDTHH:mm). 맞는 값이면 라운드 화면이 먼저 나오고 16일 예보는 접힌다 (SK 2026-12-25) */
  initialTee?: string | null;
  /** 캠핑장 페이지의 자는 날(?night=YYYY-MM-DD). 맞는 값이면 1박 화면이 먼저 나온다 (SK 2026-12-25) */
  initialNight?: string | null;
  /** 산 페이지의 산행 날짜(?hike=YYYY-MM-DD). 맞는 값이면 산행 화면이 먼저 나온다 (SK 2026-12-26) */
  initialHike?: string | null;
}

/** 외국어 화면에서 고를 수 있는 활동 (화면 글자가 번역된 것만) */
const FOREIGN_ACTS: LeisureId[] = ["travel", "hiking", "ski"];

const FORECAST_FAIL = "날씨 정보를 가져오지 못했습니다.";
/** 화면 안내 (오류 대신): 잠깐의 문제라 다시 시도하면 된다는 걸 알린다 */
const FORECAST_FAIL_NOTE = "지금 예보를 잠시 불러오지 못했어요. 잠시 뒤 다시 불러와 주세요.";
const FORECAST_STALE = "새 예보를 잠시 가져오지 못해 먼저 받은 예보를 보여 드려요.";
class ForecastFail extends Error {}
const placeKey = (p: { lat: number; lon: number }) => `${p.lat.toFixed(4)},${p.lon.toFixed(4)}`;

const DEFAULT_PLACE: AppPlace = { name: "서울", lat: 37.5665, lon: 126.978, address: "서울특별시" };
const STORE_KEY = "tripnal:last";
/** 외국어 화면은 장소 이름이 그 언어라 따로 기억한다 */
const storeKey = (locale: string) => (locale === "ko" ? STORE_KEY : `${STORE_KEY}:${locale}`);

function store(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** 날짜 선택 아래 광고가 비었을 때 보일 띠 (언어별) */
const MID_HOUSE: Record<string, TopAdHouse> = {
  ko: HOUSE_WEEKEND,
  ja: { href: "/ja/deals", title: "🎁 韓国旅行のお得情報", sub: "割引・無料イベントまとめ", more: "見る →" },
  zh: { href: "/zh/deals", title: "🎁 韓國旅遊優惠情報", sub: "折扣・免費活動整理", more: "查看 →" },
  en: { href: "/en/deals", title: "🎁 Korea travel deals", sub: "Discounts & free events", more: "See →" },
};

export function WeatherApp({ initialPlace, initialForecast, initialLeisure, initialFrom, initialTo, initialInterval, headingSuffix, answerLine, overseasOffset, ads = true, defaultForecast, tabMode = false, koreaTrip = false, lockLeisure = false, initialTee, initialNight, initialHike }: Props) {
  const router = useRouter();
  const { locale, units, setUnits } = useLocale();
  const t = useT();
  const overseas = overseasOffset != null;
  /**
   * 영어·일본어·중국어 화면: 한국어 메인처럼 검색·지도·활동 고르기는 그대로 쓴다 (SK 2026-12-06).
   * 한국어로만 된 기능(즐겨찾기·알림·특보 띠·판정 카드·안내 창)은 뺀다. 시간은 한국 시간.
   */
  const foreign = locale !== "ko";
  const simple = overseas;
  // 판정 카드 공유 링크(?vd=날짜)로 들어오면 그 날을 고른다. 주소는 곧 다시 쓰이므로 처음에 읽어 둔다
  const [sharedDate] = useState(() => (typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("vd")));
  // 판정 카드에서 고른 날 (공유받은 날 포함). 주소에 담아 링크 미리보기가 그날 판정으로 나오게 한다
  const [verdictDate, setVerdictDate] = useState(sharedDate);
  const [today] = useState(() => kstDate(new Date(), overseasOffset));
  const [nowHour] = useState(() => Number(kstHourKey(new Date(), overseasOffset).slice(11, 13)));
  // 서버에서 그린 기본(서울) 장소: 브라우저가 마지막 장소·현재 위치로 바꾸기 전까지는 주소창·저장소에 쓰지 않는다
  const [serverDefault] = useState<AppPlace | null>(() => (!initialPlace && defaultForecast ? DEFAULT_PLACE : null));
  const firstForecast = initialForecast ?? (serverDefault ? defaultForecast : null) ?? null;
  const [place, setPlace] = useState<AppPlace | null>(initialPlace ?? serverDefault);
  const [leisureId, setLeisureId] = useState<LeisureId>(getLeisure(initialLeisure).id);
  const [period, setPeriod] = useState<Period>(() => clampPeriod(initialFrom, initialTo, today));
  const [interval, setIntervalChoice] = useState<Interval>(parseInterval(initialInterval));
  const [forecast, setForecast] = useState<Forecast | null>(firstForecast);
  const [loading, setLoading] = useState(!firstForecast);
  // 예보를 못 받았을 때 "다시 불러오기"
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const captureRef = useRef<HTMLDivElement>(null);
  // 티타임은 주소가 정한다 (router로 바꾸므로 뒤로 가기도 그대로 된다)
  const golfSlug = initialPlace?.slug && initialLeisure === "golf" && !foreign ? initialPlace.slug : null;
  const tee = useMemo(() => (golfSlug ? parseTee(initialTee, today) : null), [golfSlug, initialTee, today]);
  // 캠핑장 1박 화면도 같다
  const campSlug = initialPlace?.slug && initialLeisure === "camping" && !foreign ? initialPlace.slug : null;
  const night = useMemo(() => (campSlug ? parseNight(initialNight, today) : null), [campSlug, initialNight, today]);
  /** 물때 탭 "내 바다"에 저장할 수 있는 항구 페이지 */
  const seaSlug = initialPlace?.slug && initialLeisure === "fishing" && !foreign ? initialPlace.slug : null;
  // 산행 화면도 같다
  const hikeSlug = initialPlace?.slug && initialLeisure === "hiking" && !foreign ? initialPlace.slug : null;
  const hike = useMemo(() => (hikeSlug ? parseHike(initialHike, today) : null), [hikeSlug, initialHike, today]);
  /** 라운드·1박·산행 화면이 먼저 나오고 16일 예보는 접는다 */
  const tripMode = (tee != null || night != null || hike != null) && forecast != null;
  const [tripOpen, setTripOpen] = useState(false);
  // 16일 너머 "더 먼 날짜(평년)" 모드 (메인만, SK 2026-12-07): 켜면 날짜 고르기·간격은 꺼지고 16일 예보 대신 평년값
  const [far, setFar] = useState<FarRange | null>(null);
  const farPlace = useMemo(() => (initialPlace?.slug || overseas ? null : farCity(place?.lat, place?.lon)), [initialPlace?.slug, overseas, place?.lat, place?.lon]);
  const farOn = far != null && farPlace != null;
  const farWeeks = useFarWeeks(farPlace?.slug, farOn);
  const skipFirstFetch = useRef(!!firstForecast);
  // 지금 화면의 예보가 어느 곳 것인지 (불러오기가 실패했을 때 같은 곳이면 그대로 둔다)
  const forecastFor = useRef<string | null>(firstForecast && (initialPlace ?? serverDefault) ? placeKey((initialPlace ?? serverDefault)!) : null);

  const leisure = getLeisure(leisureId);
  const HeroName = lockLeisure ? "h2" : "h1";

  const locate = useCallback(
    (silent = false) => {
      if (!navigator.geolocation) {
        if (!silent) setError(t("이 브라우저는 위치 정보를 지원하지 않습니다."));
        return;
      }
      setLocating(true);
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const { latitude: lat, longitude: lon } = pos.coords;
          const address = await lookupAddress(lat, lon);
          setLocating(false);
          choose({ name: t("현재 위치"), lat, lon, address });
        },
        () => {
          setLocating(false);
          if (!silent) setError(t("위치 권한을 허용하면 현재 위치의 날씨를 볼 수 있습니다."));
          else setPlace((p) => p ?? { ...DEFAULT_PLACE, name: t(DEFAULT_PLACE.name), address: t(DEFAULT_PLACE.address ?? "") });
        },
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 10 * 60 * 1000 },
      );
    },
    // choose는 아래에서 정의되며 매 렌더 동일하게 동작
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  /** 티타임 화면으로. 직접 넣은 티타임은 골프홈 "내 라운드"에 저장한다 */
  function openTee(t: string, keep: boolean) {
    if (!golfSlug || !initialPlace) return;
    if (keep) addRound({ slug: golfSlug, name: initialPlace.name, tee: t }, today);
    trackEvent("tee_open", { from: "place" });
    router.push(`/weather/${golfSlug}?tee=${t}`);
  }

  /** 1박 화면으로. 직접 넣은 날짜는 캠핑홈 "내 캠핑"에 저장한다 */
  function openNight(n: string, keep: boolean) {
    if (!campSlug || !initialPlace) return;
    if (keep) addStay({ slug: campSlug, name: initialPlace.name, night: n }, today);
    trackEvent("night_open", { from: "place" });
    router.push(`/weather/${campSlug}?night=${n}`);
  }

  /** 산행 화면으로. 직접 넣은 날짜는 등산홈 "내 산행"에 저장한다 */
  function openHike(date: string, keep: boolean) {
    if (!hikeSlug || !initialPlace) return;
    if (keep) addHike({ slug: hikeSlug, name: initialPlace.name, date }, today);
    trackEvent("hike_open", { from: "place" });
    router.push(`/weather/${hikeSlug}?hike=${date}`);
  }

  /** 장소 변경. 장소 페이지에서 다른 곳을 고르면 홈으로 이동한다. */
  function choose(p: AppPlace, act: LeisureId = leisureId) {
    setError(null);
    if (initialPlace?.slug) {
      const q = new URLSearchParams({
        lat: p.lat.toFixed(4),
        lon: p.lon.toFixed(4),
        name: p.name,
        act,
        int: interval,
        from: period.from,
        to: period.to,
      });
      router.push(foreign ? `/${locale}?${q}` : `/?${q}`);
      return;
    }
    setPlace(p);
  }

  // 장소 페이지는 정적으로 만들어지므로 공유 링크의 레저·기간은 브라우저에서 읽어 적용한다
  useEffect(() => {
    if (!initialPlace?.slug) return;
    const sp = new URLSearchParams(window.location.search);
    // 하이드레이션 이후에만 읽을 수 있는 주소창 값을 한 번 반영한다
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (sp.get("act")) setLeisureId(getLeisure(sp.get("act")).id);
    if (sp.get("int")) setIntervalChoice(parseInterval(sp.get("int")));
    if (sp.get("from") && sp.get("to")) setPeriod(clampPeriod(sp.get("from"), sp.get("to"), today));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 처음 진입: 위치가 없으면(서버가 그린 기본 서울 포함) 마지막 장소 → 현재 위치 → 서울 순으로 정한다
  useEffect(() => {
    if (place && place !== serverDefault) return;
    // 외국어 메인은 정적 페이지라 공유 링크(?lat=&lon=&name=)를 브라우저에서 읽는다
    const sp = new URLSearchParams(window.location.search);
    const lat = Number(sp.get("lat"));
    const lon = Number(sp.get("lon"));
    if (foreign && sp.get("lat") && Number.isFinite(lat) && Number.isFinite(lon)) {
      // 하이드레이션 이후에만 읽을 수 있는 주소창 값을 한 번 반영한다
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPlace({ name: sp.get("name")?.slice(0, 40) || t("지도에서 고른 위치"), lat, lon });
      if (sp.get("act")) setLeisureId(getLeisure(sp.get("act")).id);
      if (sp.get("int")) setIntervalChoice(parseInterval(sp.get("int")));
      if (sp.get("from") && sp.get("to")) setPeriod(clampPeriod(sp.get("from"), sp.get("to"), today));
      return;
    }
    const saved = store()?.getItem(storeKey(locale));
    if (saved) {
      try {
        const s = JSON.parse(saved);
        if (s.place) {
          // 브라우저 저장소는 하이드레이션 이후에만 읽을 수 있다
          setPlace(s.place);
          if (s.leisure && !initialLeisure && !tabMode) setLeisureId(getLeisure(s.leisure).id);
          return;
        }
      } catch {}
    }
    locate(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 예보 불러오기
  useEffect(() => {
    if (!place) return;
    if (skipFirstFetch.current) {
      skipFirstFetch.current = false;
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    // v: 응답 모양이 바뀔 때 올려서 브라우저·엣지에 남은 예전 응답을 쓰지 않게 한다
    const q = new URLSearchParams({ lat: String(place.lat), lon: String(place.lon), v: FORECAST_VERSION });
    if (place.elevation != null) q.set("elev", String(place.elevation));
    const key = placeKey(place);
    fetch(`/api/forecast?${q}`, { signal: ctrl.signal })
      .then(async (res) => {
        // 빈 응답·HTML 오류 화면이 오면 JSON 읽기가 실패한다. 그 오류 글("Unexpected end of JSON input")은 사람에게 보이지 않는다
        const json = (await res.json().catch(() => null)) as (Forecast & { error?: unknown }) | null;
        if (!res.ok || !json || !Array.isArray(json.days)) {
          throw new ForecastFail(typeof json?.error === "string" ? json.error : FORECAST_FAIL);
        }
        setForecast({ ...json, days: json.days.map((d) => ({ ...d, tides: d.tides ?? [] })) });
        forecastFor.current = key;
        setError(null);
      })
      .catch((e: Error) => {
        if (ctrl.signal.aborted) return;
        // 같은 곳 예보가 이미 화면에 있으면 그대로 두고 짧게 알린다. 다른 곳 예보는 이름과 어긋나니 지운다
        if (forecastFor.current === key) {
          setError(FORECAST_STALE);
        } else {
          setForecast(null);
          forecastFor.current = null;
          // 서버가 준 안내 글만 그대로 쓰고, 연결 끊김("Failed to fetch") 같은 브라우저 오류 글은 쉬운 말로 바꾼다
          setError(e instanceof ForecastFail ? e.message : FORECAST_FAIL);
        }
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });
    return () => ctrl.abort();
  }, [place, retry]);

  // 주소창·저장소 동기화 (공유 링크가 같은 화면을 보여주도록)
  useEffect(() => {
    // 티타임·1박·산행 화면은 주소가 ?tee=·?night=·?hike= 하나다
    if (!place || place === serverDefault || tee || night || hike) return;
    const q = new URLSearchParams();
    if (!place.slug) {
      q.set("lat", place.lat.toFixed(4));
      q.set("lon", place.lon.toFixed(4));
      q.set("name", place.name);
    }
    q.set("act", leisureId);
    q.set("int", interval);
    q.set("from", period.from);
    q.set("to", period.to);
    if (verdictDate && /^\d{4}-\d{2}-\d{2}$/.test(verdictDate) && verdictDate >= today) q.set("vd", verdictDate);
    window.history.replaceState(window.history.state, "", `${window.location.pathname}?${q}${window.location.hash}`);
    if (!place.slug) store()?.setItem(storeKey(locale), JSON.stringify({ place, leisure: leisureId }));
  }, [place, serverDefault, leisureId, interval, period, verdictDate, today, locale, tee, night, hike]);

  const days = useMemo(() => (forecast ? forecast.days.filter((d) => inPeriod(d.date, period)) : []), [forecast, period]);
  const nbKind = nearbyKind(leisureId);
  const nbDate = days.some((d) => d.date === verdictDate) ? verdictDate : pickDefault(days, today, sharedDate);

  const shareUrl = typeof window === "undefined" ? "https://tripnalc.com" : window.location.href;
  const fileName = (farOn
    ? `tripnalc_${place?.name ?? "weather"}_평년_w${far!.from + 1}-${far!.to + 1}.png`
    : `tripnalc_${place?.name ?? "weather"}_${period.from}_${period.to}_${interval}.png`
  ).replace(/\s+/g, "_");
  const getTarget = useCallback(() => captureRef.current, []);
  useCaptureOwner();

  return (
    <div className={`layout${tripMode ? ` tee-mode${tripOpen ? " open" : ""}` : ""}`}>
      {/* 모바일은 검색 → 지도 → 현재 위치 → 설정 → 예보 → 활동 순서, PC는 왼쪽(검색·지도·설정)과 오른쪽(위치·예보) 2단 */}
      <div className="a-side">
        {!simple && (
          <div className="o-search">
            <SearchBar
              onSelect={({ act, ...p }) => {
                // 검색한 곳에 맞는 활동으로 바꾼다 (골프장→골프, 캠핑장→캠핑, 산→등산, 낚시터→낚시, 스키장→스키, 나머지 여행. 2026-12-07 SK)
                // 외국어 화면은 여행·등산·스키 셋만 있어 활동을 그대로 둔다
                if (foreign || lockLeisure) return choose(p);
                const id = getLeisure(act).id;
                setLeisureId(id);
                choose(p, id);
              }}
              onLocate={() => {
                markPicked();
                locate(false);
              }}
              locating={locating}
            />
          </div>
        )}
        {/* 메인 탭에서만: 저장한 라운드·산행·캠핑·여행·바다 (SK 2026-12-29) */}
        {tabMode && !lockLeisure && !foreign && !simple && <PlanCard today={today} />}
        {/* 일본어·번체·영어 메인에서만: 내 한국 여행 (SK 2026-12-30) */}
        {koreaTrip && locale !== "ko" && !simple && <KoreaTripCard today={today} locale={locale} />}
        {place && !simple && (
          <div className={`o-map card map-card${mapOpen ? " open" : ""}`}>
            <button className="map-toggle" aria-expanded={mapOpen} onClick={() => setMapOpen((o) => !o)}>
              <span>🗺️ {t("지도에서 찾기")}</span>
              <span className="muted">{mapOpen ? t("접기 ▴") : t("펼치기 ▾")}</span>
            </button>
            {mapOpen && (
              <KakaoMap
                lat={place.lat}
                lon={place.lon}
                onPick={async (lat, lon) => {
                  markPicked();
                  choose({ name: t("지도에서 고른 위치"), lat, lon, address: await lookupAddress(lat, lon) });
                }}
              />
            )}
          </div>
        )}
        <div className="o-controls card" id="period-pick">
          <div className={farOn ? "is-off" : undefined} inert={farOn}>
            <PeriodPicker
              value={period}
              today={today}
              onChange={(p) => {
                setPeriod(p);
                // 시작일만 누른 상태(하루)에서는 끝나는 날을 마저 고르게 둔다
                if (p.from !== p.to) markPicked();
              }}
            />
          </div>
          {farPlace && (
            <div className="far">
              <FarToggle on={farOn} onToggle={() => setFar(farOn ? null : defaultFar(today))} />
              {farOn && <FarPicker value={far!} onChange={setFar} />}
            </div>
          )}
          {!farOn && (
            <>
              <div style={{ height: 12 }} />
              <IntervalPicker value={interval} onChange={setIntervalChoice} />
            </>
          )}
          {golfSlug && !tripMode && (
            <div className="tee-entry">
              <b>⛳ 티타임이 정해졌나요?</b>
              <TeePicker today={today} initialDate={period.from} onSubmit={(t) => openTee(t, true)} />
            </div>
          )}
          {campSlug && !tripMode && (
            <div className="tee-entry">
              <b>🏕️ 캠핑 날짜가 정해졌나요?</b>
              <NightPicker today={today} initial={parseNight(period.from, today) ?? today} onSubmit={(n) => openNight(n, true)} />
            </div>
          )}
          {hikeSlug && !tripMode && (
            <div className="tee-entry">
              <b>⛰️ 산행 날짜가 정해졌나요?</b>
              <HikeDatePicker today={today} initial={parseHike(period.from, today) ?? today} onSubmit={(d) => openHike(d, true)} />
            </div>
          )}
          {locale === "en" && (
            <div className="seg unit-seg" role="group" aria-label="Temperature unit" style={{ marginTop: 12 }}>
              {(["C", "F"] as const).map((u) => (
                <button key={u} aria-pressed={units.temp === u} onClick={() => setUnits({ ...units, temp: u })}>
                  °{u}
                </button>
              ))}
            </div>
          )}
        </div>
        {/* 바다 활동이고 만조·간조 자료가 있는 곳: 고른 첫날의 물때 곡선 (SK 2026-12-29) */}
        {forecast && !farOn && !foreign && !simple && !tripMode && leisure.group === "marine" && (
          <TideCard key={`${forecast.latitude},${forecast.longitude} ${period.from}`} days={forecast.days} from={period.from} today={today} station={forecast.tideStation} port={seaSlug && place ? { slug: seaSlug, name: place.name } : null} />
        )}
        {/* 모바일: 날짜 선택 카드와 예보 사이 낮은 배너 (높이 100px 고정, 비면 아래 띠가 보여 흔들림 없음. SK 2026-12-17) */}
        {ads && !tripMode && <TopAd className="ad-mid" slot={AD_SLOTS.mid} fixed={{ width: 320, height: 100 }} house={MID_HOUSE[locale]} />}
        {ads && !tripMode && (
          <div className="o-ad pc-only">
            <AdSlot slot={AD_SLOTS.side} />
          </div>
        )}
      </div>

      <main className="a-main">
        <div className="o-hero">
          {tripMode && tee && (
            <RoundView
              name={initialPlace!.name}
              slug={golfSlug!}
              days={forecast.days}
              tee={tee}
              today={today}
              onTee={openTee}
              onCapture={() => setCapturing(true)}
            />
          )}
          {tripMode && night && (
            <NightView
              place={{ slug: campSlug!, name: initialPlace!.name, lat: initialPlace!.lat, lon: initialPlace!.lon }}
              days={forecast.days}
              night={night}
              today={today}
              onNight={openNight}
              onCapture={() => setCapturing(true)}
            />
          )}
          {tripMode && hike && (
            <HikeView
              place={{ slug: hikeSlug!, name: initialPlace!.name, elevation: initialPlace!.elevation }}
              days={forecast.days}
              date={hike}
              today={today}
              onDate={openHike}
              onCapture={() => setCapturing(true)}
            />
          )}
          {!simple && !overseas && !tripMode && (locale !== "ko" ? <DealsBanner locale={locale} /> : <HubPromoBanner />)}
          {!simple && !foreign && !initialPlace?.slug && (
            <MyPlaces
              today={today}
              onPick={(p) => {
                markPicked();
                if (!lockLeisure) setLeisureId(getLeisure(p.act).id);
                choose({ name: p.name, lat: p.lat, lon: p.lon, address: p.address, elevation: p.elevation });
              }}
            />
          )}
          {/* 서버 오류 글은 한국어라 외국어 화면에서는 같은 뜻의 번역으로 */}
          {/* 예보를 못 받으면 빨간 오류 대신 안내 문구 + 다시 불러오기 (SK 2026-12-10). 아래 소개·링크는 그대로 */}
          {error && !farOn && (
            <div className="notice" role="status">
              <span>{foreign ? t("날씨 정보를 가져오지 못했습니다.") : error === FORECAST_FAIL ? FORECAST_FAIL_NOTE : error}</span>
              {place && (
                <button type="button" onClick={() => setRetry((n) => n + 1)}>
                  {t("다시 불러오기")}
                </button>
              )}
            </div>
          )}
          {!tripMode && (
            <section className="hero">
              <div className="hero-top">
                <span>
                  {leisure.emoji} {foreign ? t(`${leisure.label} 날씨`) : `${leisure.groupLabel} 날씨`}
                </span>
                <span>
                  {intervalLong(interval, locale)} · {t("최대 16일")}
                </span>
              </div>
              {/* 탭 페이지(골프·등산·물때·캠핑)는 페이지 제목(h1)이 따로 있어 장소 이름은 h2로 */}
              <HeroName className="hero-name">
                {place?.name ?? t("위치 확인 중")}
                {headingSuffix && <span className="h1-suffix"> {headingSuffix}</span>}
              </HeroName>
              {place?.address && place.address !== place.name && <div className="hero-addr">{place.address}</div>}
              {answerLine && place?.slug && place.slug === initialPlace?.slug && <p className="hero-answer">{answerLine}</p>}
              <div className="hero-meta">
                <span className="pill mint">{farOn ? farLabel(far!, locale) : periodLabel(period, locale)}</span>
                {overseas && <span className="pill">🕒 현지 시간</span>}
                {foreign && <span className="pill">🕒 {t("한국 시간")}</span>}
                {forecast?.elevation != null && (
                  <span className="pill">
                    ⛰️ {t("해발")} {Math.round(forecast.elevation).toLocaleString()}m
                  </span>
                )}
                {place && !simple && !foreign && (
                  <FavButton
                    place={{ name: place.name, lat: place.lat, lon: place.lon, elevation: place.elevation, address: place.address, slug: place.slug, act: leisureId }}
                  />
                )}
                {place && forecast && !simple && !foreign && <AlertButton
                    key={`${place.lat},${place.lon}`}
                    place={place}
                    act={leisureId}
                    from={period.from}
                    to={period.to}
                    today={today}
                    onPeriod={(p) => setPeriod(clampPeriod(p.from, p.to, today))}
                  />}
              </div>
            </section>
          )}
        </div>

        {tripMode && (
          <button type="button" className="card hub-fold-btn tee-fold no-capture" aria-expanded={tripOpen} onClick={() => setTripOpen((o) => !o)}>
            <span>{initialPlace!.name} 16일 예보</span>
            <span aria-hidden>{tripOpen ? "▴" : "▾"}</span>
          </button>
        )}

        <div className="o-fc">
          {farOn ? (
            <>
              <FarResult weeks={farWeeks} range={far!} city={farPlace!} />
              {/* 16일 예보 아래와 같은 자리 광고 (SK 2026-12-07: 더 먼 날짜에서 광고가 사라짐) */}
              {ads && (
                <>
                  <div style={{ height: 12 }} />
                  <AdSlot slot={AD_SLOTS.afterSummary} />
                </>
              )}
            </>
          ) : (
          <>
          {!simple && !foreign && <WarningTicker address={place?.address} />}
          {loading && !forecast ? (
            <div className="skeleton" />
          ) : (
            forecast && (
              <div style={{ opacity: loading ? 0.5 : 1 }}>
                {forecast.stale && (
                  <p className="guide-tip" role="status" style={{ marginTop: 0, marginBottom: 10 }}>
                    {t("최신 예보를 잠시 불러오지 못해 최근 정상 예보를 보여드리고 있어요.")}{" "}
                    {formatKstStamp(forecast.generatedAt)} 기준 자료입니다.
                  </p>
                )}
                <ForecastTable days={days} leisure={leisure} interval={interval} today={today} nowHour={nowHour} />
                {/* 예보표 바로 아래: 고른 날 근처 같은 활동 장소 날씨 순위 (골프·등산·물때·캠핑, SK 2026-12-20) */}
                {!simple && !foreign && place && nbKind && nbDate && (
                  <NearbyBestCard kind={nbKind} leisure={leisure} place={place} days={days} date={nbDate} onPick={setVerdictDate} />
                )}
                {/* 판정 카드: 예보표 아래 (날씨 검색이 먼저, SK 2026-11-10) */}
                {!simple && !foreign && place && (
                  <VerdictCard
                    days={days}
                    leisure={leisure}
                    placeName={place.name}
                    today={today}
                    initialDate={sharedDate}
                    selectedDate={verdictDate && days.some((d) => d.date === verdictDate) ? verdictDate : null}
                    onPick={setVerdictDate}
                    onAlert={() => {
                      // 장소 이름 아래의 "날씨 바뀌면 알림" 버튼을 대신 누르고, 결과 글이 보이게 그쪽으로 올린다
                      const btn = document.querySelector<HTMLButtonElement>(".alert-pill:not(.fav-pill):not(.on)");
                      btn?.scrollIntoView({ block: "center", behavior: "smooth" });
                      btn?.click();
                    }}
                  />
                )}
                {forecast.source.includes("·") &&
                  (foreign ? (
                    <section className="card model-note">
                      <h2>{t("세 예보 모델의 중간값이라 덜 빗나가요")}</h2>
                      <p>{withFlags(t("MODEL_NOTE_BODY"))}</p>
                      <p className="muted">{t("단, 좁은 지역의 소나기는 약하게 표시될 수 있으니 강수 확률과 예측 가능성(%)을 함께 참고하세요.")}</p>
                    </section>
                  ) : (
                    /* 모든 장소에 같은 긴 설명을 붙이지 않고 한 줄 + 가이드 링크로 (장소별 고유 글 비율 높이기, 2026-11-24) */
                    <p className="model-note-line">
                      <Flag c="eu" />
                      <Flag c="us" />
                      <Flag c="de" /> 3개 예보 모델의 중간값이라 덜 빗나가요 · <Link href="/guide/forecast-models">자세히 →</Link>
                    </p>
                  ))}
                {/* 외국어 페이지는 장소에 맞는 활동 하나로 고정한다 (활동 목록은 한국 레저 위주라서) */}
                {/* 외국어 화면은 번역된 여행·등산·스키 셋만 (활동 목록은 한국 레저 위주라서) */}
                {!simple && !tabMode && (
                  <div className="card act-card">
                    {foreign ? (
                      <div className="grp-grid" role="group" aria-label={t("활동 선택")}>
                        {FOREIGN_ACTS.map((id) => {
                          const a = getLeisure(id);
                          return (
                            <button key={id} className="grp-btn" aria-pressed={a.group === leisure.group} onClick={() => setLeisureId(id)}>
                              <span className="grp-emoji" aria-hidden>
                                {a.emoji}
                              </span>
                              <span className="grp-label">{t(a.label)}</span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <LeisureTabs value={leisureId} onChange={setLeisureId} />
                    )}
                  </div>
                )}
                <p className="muted" style={{ marginTop: 12 }}>
                  {(interval === "6h" || interval === "12h") && t("기온·체감은 낮 칸은 최고, 밤 칸은 최저 값입니다. ")}
                  {overseas && "날짜와 시각은 모두 현지 시간입니다. "}
                  {foreign && t("날짜와 시각은 모두 한국 시간(KST, UTC+9)입니다. ")}
                  {t("강수 0.1↓는 강수 확률은 30% 이상이지만 양은 0.1mm 미만으로 예상되는 칸입니다. ")}
                  {forecast.elevation != null &&
                    (foreign
                      ? t("ELEVATION_NOTE").replace("{m}", Math.round(forecast.elevation).toLocaleString())
                      : `기온은 해발 ${Math.round(forecast.elevation)}m 기준으로 보정된 값입니다. 바람은 고도 보정이 되지 않아 높은 산에서는 실제보다 약할 수 있습니다. `)}
                  {t("예보 제공")}: {withFlags(forecast.source)}
                  {forecast.generatedAt ? ` · ${t("기준 시각")} ${formatKstStamp(forecast.generatedAt)}` : ""}
                  {forecast.stale ? ` (${t("최근 정상 예보")})` : ""}
                </p>
                {ads && (
                  <>
                    <div style={{ height: 12 }} />
                    <AdSlot slot={AD_SLOTS.afterSummary} />
                  </>
                )}
              </div>
            )
          )}

          {/* 예보가 있으면 위 광고와 붙지 않게 아래 광고는 빼고, 예보를 못 불러왔을 때만 보인다 */}
          {ads && !forecast && !loading && (
            <>
              <div style={{ height: 12 }} />
              <AdSlot slot={AD_SLOTS.bottom} />
            </>
          )}
          </>
          )}
        </div>
      </main>

      {!capturing && (
        // 오른손으로 누르기 쉽게 캡처를 오른쪽에, 앱 설치를 왼쪽에 둔다 (한·영·일·중 공통)
        <div className="fab-bar fab-corner">
          <InstallButton variant="fab" />
          {(forecast || (farOn && farWeeks)) && (
            <button className="fab" onClick={() => setCapturing(true)} aria-label={t("캡처해서 공유")}>
              <i className="logo-dot" aria-hidden />
              <span className="fab-short">{t("캡처")}</span>
              <span className="fab-long">{t("캡처해서 공유")}</span>
            </button>
          )}
        </div>
      )}
      {capturing && farOn && place && (
        <FarCaptureFrame frameRef={captureRef} weeks={farWeeks} range={far!} city={farPlace!} placeName={place.name} address={place.address} />
      )}
      {capturing && !farOn && forecast && place && (
        <CaptureFrame
          frameRef={captureRef}
          days={days}
          leisure={leisure}
          interval={interval}
          period={period}
          today={today}
          nowHour={nowHour}
          placeName={place.name}
          address={place.address}
          elevation={forecast.elevation}
          source={forecast.source}
        />
      )}
      {/* 해외 여행지는 알림이 없으므로 안내도 띄우지 않는다 */}
      {!simple && !foreign && !capturing && <WelcomePopup />}
      {capturing && (
        <CapturePicker
          special={{ label: farOn ? FAR_CHIP[locale] : t("16일 예보 표"), target: getTarget }}
          fileName={fileName}
          shareUrl={shareUrl}
          first={tripMode ? (night ? NIGHT_CAPS : hike ? HIKE_CAPS : ROUND_CAPS) : undefined}
          onClose={() => setCapturing(false)}
        />
      )}
    </div>
  );
}

/** 캡처 칩 이름: 더 먼 날짜(평년) 결과 */
const FAR_CHIP = { ko: "더 먼 날짜(평년)", en: "Further out (normals)", ja: "もっと先（平年）", zh: "更遠日期（平年）" } as const;

/** ISO 시각을 한국 시간("MM/DD HH:MM KST")으로 읽기 쉽게 바꾼다 */
function formatKstStamp(iso?: string): string {
  if (!iso) return "";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  const d = new Date(ms + 9 * 3600_000);
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mi = String(d.getUTCMinutes()).padStart(2, "0");
  return `${mm}/${dd} ${hh}:${mi} KST`;
}

/** 좌표의 주소. 찾지 못하면 좌표를 그대로 보여준다. */
async function lookupAddress(lat: number, lon: number): Promise<string> {
  try {
    const r = await fetch(`/api/reverse?lat=${lat}&lon=${lon}`).then((x) => x.json());
    if (r.address) return r.address;
  } catch {}
  return `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
}
