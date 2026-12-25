import type { Metadata } from "next";
import { HikingHome } from "@/components/hub/HikingHome";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { GOLF_REGIONS } from "@/lib/golf";
import { GOOGLE_ONLY_NOINDEX } from "@/lib/indexing";
import { in100, MOUNTAINS_100 } from "@/lib/mountains100";
import { PLACES } from "@/lib/places";
import { kstDate } from "@/lib/time";

export const metadata: Metadata = {
  title: "등산 날씨 · 100대 명산 정상 기온·칼바람, 산 아래 날씨만 믿으면 큰일 나요",
  description: "산림청 100대 명산 등산 날씨를 정상 고도로 보정한 기온·체감온도·돌풍과 함께 3시간 간격으로 확인하세요.",
  alternates: { canonical: "/hiking" },
  // 구글 회복 중엔 새 페이지 종류를 구글에 넣지 않는다 (네이버·빙은 색인)
  robots: GOOGLE_ONLY_NOINDEX,
};

export default function HikingPage() {
  const mountains = PLACES.filter((p) => p.leisure === "hiking");
  return (
    <div className="shell">
      {/* 탭 홈은 검색이 맨 위에 오게 머리 띠를 끈다 */}
      <SiteHeader overseasBanner={false} />
      <HikingHome
        title="전국 100대 명산 날씨"
        serverToday={kstDate()}
        regions={GOLF_REGIONS.map((r) => r.short).filter((r) => MOUNTAINS_100.some((m) => m.region.split("·").some((s) => s.startsWith(r))))}
        all={mountains.map(({ slug, name, region, aliases, lat, lon, elevation, leisure }) => ({
          slug,
          name,
          region,
          aliases,
          lat,
          lon,
          elevation,
          extra: !in100({ slug, leisure }) || undefined,
        }))}
      />
      <SiteFooter pcAd />
    </div>
  );
}
