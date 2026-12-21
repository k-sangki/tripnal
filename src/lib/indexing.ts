import { MOUNTAIN_GUIDE } from "@/data/mountain-intro";
import { getOverseasGuide } from "@/data/overseas-guide";

/**
 * 검색 색인에서 뺄 페이지.
 * 2026-10-24~27 사이트맵이 300여 개에서 4,744개로 늘어난 뒤 구글 노출이 0이 되고(10/28),
 * 애드센스도 "가치가 별로 없는 콘텐츠"로 거절했다(10/31). 같은 틀에 숫자만 바뀌는 대량 페이지는
 * 검색에서 빼고(noindex, 링크는 따라감) 사이트맵에서도 뺀다. 페이지와 화면은 그대로 둔다.
 * 빠진 것: 외국어 월별(/en·/ja·/zh의 국내 도시 월별·한국 월별), 국내 월별, 해외 월별, 해외 예보 중복본.
 * 외국어 홈·장소 페이지(번역된 실제 예보)는 유입이 있어 2026-11-02 SK 결정으로 다시 색인.
 * 골프장은 네이버 검색이 많아 2026-11-02 SK 요청으로 다시 색인에 뒀다.
 * 회복되면 고유한 글이 있는 것부터 하나씩 되돌린다.
 */
export const NOINDEX = { index: false, follow: true } as const;

/**
 * 다시 색인하는 외국어. 2026-11-18 SK 결정으로 비웠다: 한국어 사이트가 구글에서 회복될 때까지
 * 영어·일본어·중국어 페이지는 모두 noindex·사이트맵 제외(페이지는 그대로 열림).
 * 회복 뒤 유입이 있던 일본어·중국어부터 다시 넣는다 (예전 값 ["ja", "zh"], 2026-11-02).
 * 이 언어들은 홈·장소·소개·개인정보와 "한국 N월 날씨"(/{lang}/korea/{m})를 색인한다.
 * 국내 도시 월별(/{lang}/weather/{slug}/{m})은 모든 언어에서 계속 noindex.
 */
export const INDEXED_LOCALES: readonly string[] = [];

export function localeIndexed(lang: string): boolean {
  return INDEXED_LOCALES.includes(lang);
}

/**
 * 구글에서만 뺄 페이지(네이버·빙·다음은 그대로 색인, 화면도 그대로). 2026-12-06.
 * 10/28 이후 구글이 사이트 전체를 낮게 평가해 새로 크롤한 페이지가 하나도 색인되지 않았다(직접 쓴 가이드 포함).
 * 구글에는 "개편이 끝난" 페이지만 보여준다: 장소는 산행 길잡이(MOUNTAIN_GUIDE) 등 개편을 마친 곳,
 * 해외 도시는 직접 쓴 해설(OVERSEAS_GUIDE)이 있는 곳. 나머지 장소·골프 지역 목록·해외 도시는 구글에서만 뺀다.
 * <meta name="googlebot" content="noindex, follow">. 매일 개편이 끝난 곳은 자동으로 다시 구글에 들어간다.
 */
export const GOOGLE_ONLY_NOINDEX = { index: true, follow: true, googleBot: { index: false, follow: true } } as const;

/**
 * 향후 운영자 승인 후 구글 선별 색인에 편입할 비-산악 장소(골프장·해변·낚시터 등).
 * 별도 승인 전까지는 비워 두어 현재 색인 대상 집합을 그대로 유지한다.
 */
export const GOOGLE_GRADUATED_EXTRA: ReadonlySet<string> = new Set();

export type GraduationReason = "mountain-guide" | "approved-extra" | null;

/** 장소가 구글 선별 색인 기준을 충족하는 사유 */
export function googleGraduationReason(slug: string): GraduationReason {
  if (slug in MOUNTAIN_GUIDE) return "mountain-guide";
  if (GOOGLE_GRADUATED_EXTRA.has(slug)) return "approved-extra";
  return null;
}

/** 개편을 마쳐 구글에 보여줄 장소. 새 개편 틀(골프장·낚시터·해변 등)은 승인 후 GOOGLE_GRADUATED_EXTRA에 추가한다. */
export function googleGraduated(slug: string): boolean {
  return googleGraduationReason(slug) != null;
}

/** 구글에 보여줄 해외 도시: 직접 쓴 날씨 해설(OVERSEAS_GUIDE)이 있는 곳. 페이지 robots와 사이트맵이 같이 쓴다. */
export function overseasGoogleIndexed(slug: string): boolean {
  return Boolean(getOverseasGuide(slug));
}

/** 구글에 보여줄 골프장 시·도 목록(/golf/{region}). 2026-12-06부터 없음. 개편을 마친 시·도는 여기에 더한다. */
const GOOGLE_GOLF_REGIONS: ReadonlySet<string> = new Set();

/** 페이지 robots와 사이트맵이 같이 쓴다. */
export function golfRegionGoogleIndexed(region: string): boolean {
  return GOOGLE_GOLF_REGIONS.has(region);
}

/**
 * 외국어판이 noindex(INDEXED_LOCALES 비어 있음)여도 따로 색인하는 페이지 (2026-12-21 SK 결정).
 * 혜택 모음(/ja/deals·/zh/deals)은 직접 골라 쓴 고유한 글이라 넣는다. 번역된 같은 틀 날씨 페이지는 계속 noindex.
 * 페이지 robots와 사이트맵이 같이 쓴다.
 */
export const INDEXED_FOREIGN_PAGES: readonly { lang: "ja" | "zh"; path: string }[] = [
  { lang: "ja", path: "/deals" },
  { lang: "zh", path: "/deals" },
];

/** 이 외국어 페이지를 검색에 내보내는가 */
export function foreignPageIndexed(lang: string, path: string): boolean {
  return localeIndexed(lang) || INDEXED_FOREIGN_PAGES.some((p) => p.lang === lang && p.path === path);
}

/** 외국어 레이아웃의 noindex를 페이지에서 풀 때 쓰는 값 */
export const INDEX = { index: true, follow: true } as const;
