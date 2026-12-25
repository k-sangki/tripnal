import type { Metadata } from "next";
import { CampingHome } from "@/components/camp/CampingHome";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { GOOGLE_ONLY_NOINDEX } from "@/lib/indexing";
import { PLACES } from "@/lib/places";
import { kstDate } from "@/lib/time";

export const metadata: Metadata = {
  title: "캠핑 날씨 · 캠핑장 밤 최저기온·돌풍, 타프 날아가기 전에 확인",
  description: "전국 캠핑장의 주말 밤 체감온도·돌풍·비와 눈을 비교하고, 설치·밤·철수 날씨와 아침 이슬, 별 보기 좋은 시간까지 확인하세요.",
  alternates: { canonical: "/camping" },
  // 구글 회복 중엔 새 페이지 종류를 구글에 넣지 않는다 (네이버·빙은 색인)
  robots: GOOGLE_ONLY_NOINDEX,
};

export default function CampingPage() {
  return (
    <div className="shell">
      {/* 탭 홈은 검색이 맨 위에 오게 머리 띠를 끈다 */}
      <SiteHeader overseasBanner={false} />
      <CampingHome
        title="전국 캠핑장 날씨"
        serverToday={kstDate()}
        camps={PLACES.filter((p) => p.leisure === "camping").map(({ slug, name, region, aliases, lat, lon, elevation }) => ({ slug, name, region, aliases, lat, lon, elevation }))}
      />
      <SiteFooter pcAd />
    </div>
  );
}
