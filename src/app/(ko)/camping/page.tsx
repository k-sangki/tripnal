import type { Metadata } from "next";
import { TabPlacesPage } from "@/components/TabPlacesPage";
import { GOOGLE_ONLY_NOINDEX } from "@/lib/indexing";

export const metadata: Metadata = {
  title: "캠핑 날씨 · 캠핑장 밤 최저기온·돌풍, 타프 날아가기 전에 확인",
  description: "전국 캠핑장 날씨를 밤 최저기온·일교차·돌풍과 함께 3시간 간격으로 확인하세요.",
  alternates: { canonical: "/camping" },
  // 구글 회복 중엔 새 페이지 종류를 구글에 넣지 않는다 (네이버·빙은 색인)
  robots: GOOGLE_ONLY_NOINDEX,
};

export default function CampingPage() {
  return <TabPlacesPage leisure="camping" title="전국 캠핑장 날씨" />;
}
