/**
 * 문맥 중심 내부 링크 결정 로직 (P1 PR 6).
 *
 * - 골프장·산·낚시·캠핑 등 장소 상세 페이지와 가이드 글에서
 *   사용자가 다음으로 이동할 명확한 이유가 있는 관련 가이드·기능 허브 링크를 선별한다.
 * - 모든 링크는 초기 서버 HTML에 정상적인 <a href>로 렌더링된다.
 */
import { GUIDES, getGuide, guidesFor, type Guide } from "@/data/guides";
import type { Place } from "@/lib/places";

export interface ContextLink {
  href: string;
  label: string;
  note?: string;
}

/** 가이드별 최우선 관련 가이드 슬러그 (주제 연관성 순서) */
const GUIDE_RELATED_MAP: Readonly<Record<string, readonly string[]>> = {
  "winter-fishing": ["tide-table", "wave-height", "rain-probability", "cold-wave", "weather-warnings"],
  "tide-table": ["winter-fishing", "wave-height", "fog-haze", "weather-warnings"],
  "camping-wind": ["winter-camping", "rain-probability", "weather-warnings", "forecast-confidence"],
  "golf-weather": ["rain-probability", "forecast-confidence", "forecast-models", "weather-warnings"],
  "mountain-feels-like": ["hiking-sunset", "snow-forecast", "black-ice", "cold-wave", "weather-warnings"],
  "snow-forecast": ["black-ice", "mountain-feels-like", "ski-weather", "weather-warnings"],
  "black-ice": ["snow-forecast", "cold-wave", "fog-haze", "mountain-feels-like"],
};

/** 가이드별 관련 기능 허브 링크 (본문 가까이 배치) */
const GUIDE_HUB_LINKS: Readonly<Record<string, readonly ContextLink[]>> = {
  "winter-fishing": [
    { href: "/tide", label: "전국 물때표 · 바다날씨", note: "서해·남해·동해 만조·간조와 파고" },
    { href: "/weather/jumunjin-port", label: "주문진항 파고·물때 날씨", note: "동해안 대표 항구 실시간 예보" },
    { href: "/weather/sokcho", label: "속초 바다날씨·파고", note: "동해 북부 바람·너울 확인" },
  ],
  "tide-table": [
    { href: "/tide", label: "전국 물때표 한눈에 보기", note: "국립해양조사원 관측소 기준 만조·간조" },
    { href: "/weather", label: "장소별 바다·낚시 날씨", note: "항구·방파제·해수욕장별 16일 예보" },
  ],
  "camping-wind": [
    { href: "/weather", label: "전국 캠핑장 날씨 목록", note: "풍속·돌풍·일교차 3시간 간격 확인" },
    { href: "/weekend", label: "이번 주말 날씨 좋은 곳", note: "바람 약하고 비 적은 캠핑지 비교" },
  ],
  "golf-weather": [
    { href: "/golf", label: "전국 골프장 날씨", note: "지역별 469곳 골프장 16일 예보" },
    { href: "/golf/gyeonggi", label: "경기도 골프장 날씨", note: "수도권 주요 CC 날씨 비교" },
  ],
  "mountain-feels-like": [
    { href: "/weather", label: "명산 등산 날씨 목록", note: "정상 고도 보정 기온·산행 길잡이" },
    { href: "/first-snow", label: "첫눈·겨울 산 날씨", note: "주요 산 적설·한파 흐름 확인" },
  ],
};

/**
 * 가이드 상세 페이지에서 본문 가까이에 보여줄 관련성 높은 가이드 목록(최대 limit개)을 고른다.
 * 명시적 매핑이 있으면 우선 적용하고, 남는 자리는 같은 레저 태그 겹침 순으로 채운다.
 */
export function relatedGuidesFor(guide: Guide, limit = 5): Guide[] {
  const picked: Guide[] = [];
  const seen = new Set<string>([guide.slug]);

  const addBySlug = (slug: string) => {
    if (seen.has(slug) || picked.length >= limit) return;
    const g = getGuide(slug);
    if (g) {
      seen.add(slug);
      picked.push(g);
    }
  };

  for (const slug of GUIDE_RELATED_MAP[guide.slug] ?? []) {
    addBySlug(slug);
  }

  // 레저 태그 겹침 점수로 보완
  const scored = GUIDES.filter((x) => !seen.has(x.slug))
    .map((x) => ({
      guide: x,
      overlap: x.leisure.filter((l) => guide.leisure.includes(l)).length,
    }))
    .filter((x) => x.overlap > 0)
    .sort((a, b) => b.overlap - a.overlap || Number(!!a.guide.general) - Number(!!b.guide.general));

  for (const item of scored) {
    if (picked.length >= limit) break;
    seen.add(item.guide.slug);
    picked.push(item.guide);
  }

  // 레저 겹침이 부족하면 범용 예보 해석 가이드로 보완
  for (const fallback of ["forecast-models", "rain-probability", "forecast-confidence", "weather-warnings"]) {
    addBySlug(fallback);
  }

  return picked;
}

/** 가이드 상세 페이지의 관련 기능·허브 링크를 반환한다 */
export function hubLinksForGuide(guide: Guide): ContextLink[] {
  const explicit = GUIDE_HUB_LINKS[guide.slug];
  if (explicit) return [...explicit];
  if (guide.leisure.includes("golf")) return [{ href: "/golf", label: "전국 골프장 날씨" }];
  if (guide.leisure.includes("fishing")) return [{ href: "/tide", label: "전국 물때표 · 바다날씨" }];
  return [{ href: "/weather", label: "장소별 날씨 목록" }];
}

/**
 * 장소 상세 페이지에서 문맥에 맞게 보여줄 가이드 목록을 고른다.
 * - 골프장: 골프 날씨 보는 법 + 강수확률·강수량 해석
 * - 산: 산 정상 체감온도 + 눈 예보·결빙 + 등산 일몰 시간 짜기
 * - 낚시·바다: 겨울 바다낚시 + 물때표 읽는 법 + 파고 읽는 법
 * - 그 외: 기존 guidesFor(place.leisure) 유지
 */
export function placeContextGuides(place: Pick<Place, "leisure">): Guide[] {
  const pick = (slugs: string[]) => slugs.map((s) => getGuide(s)).filter((g): g is Guide => g != null);
  switch (place.leisure) {
    case "golf":
      return pick(["golf-weather", "rain-probability", "forecast-confidence"]);
    case "hiking":
      return pick(["mountain-feels-like", "snow-forecast", "black-ice", "hiking-sunset"]);
    case "fishing":
      return pick(["winter-fishing", "tide-table", "wave-height"]);
    case "camping":
      return pick(["camping-wind", "winter-camping", "rain-probability"]);
    default:
      return guidesFor(place.leisure, 3);
  }
}
