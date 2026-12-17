import type { Metadata } from "next";
import { TabPlacesPage } from "@/components/TabPlacesPage";
import { GOOGLE_ONLY_NOINDEX } from "@/lib/indexing";

export const metadata: Metadata = {
  title: "등산 날씨 · 명산 정상 기온·칼바람, 산 아래 날씨만 믿으면 큰일 나요",
  description: "전국 명산 등산 날씨를 정상 고도로 보정한 기온·체감온도·돌풍과 함께 3시간 간격으로 확인하세요.",
  alternates: { canonical: "/hiking" },
  // 구글 회복 중엔 새 페이지 종류를 구글에 넣지 않는다 (네이버·빙은 색인)
  robots: GOOGLE_ONLY_NOINDEX,
};

export default function HikingPage() {
  return <TabPlacesPage leisure="hiking" title="전국 명산 날씨" />;
}
