/** robots.txt. 다음 웹마스터 도구 소유 확인 줄을 넣으려고 metadata robots 대신 직접 만든다. */
export const dynamic = "force-static";

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://tripnalc.com";
const DAUM = "#DaumWebMasterTool:473f7c68444c608ea9926e63f2727f0c5b83d8f667bce74104121bf8652053b4:RXqVBM7XE5wroppTXsoV6g==";

/**
 * AI 검색·답변·학습 로봇을 이름으로 적어 허용한다 (AI 채팅 답변에 인용·추천되도록, 2026-11 SK 결정).
 * /api/og(공유 미리보기 그림)는 열어 둔다: X(Twitterbot) 등은 robots.txt를 지켜서 막혀 있으면 링크 카드 그림이 비어 나옴(2026-12-08).
 * /api/forecast·/api/warnings도 열어 둔다: 홈·장소 페이지가 화면에서 불러오는 예보·특보라, 막혀 있으면 구글 렌더링에서 예보 칸이 비어 보임(SK 2026-12-10).
 * 이름이 적힌 로봇은 `*` 묶음을 보지 않으므로 /api/ 차단을 같이 적는다.
 * Cloudflare "AI 봇 정책"도 모두 허용, "봇 기본 설정 동기화"는 꺼 둠 (켜면 이 파일 앞에 차단 줄이 붙음).
 */
const AI_BOTS = [
  // 검색·답변 (질문 받고 페이지를 읽으러 오는 로봇)
  "OAI-SearchBot",
  "ChatGPT-User",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "DuckAssistBot",
  "MistralAI-User",
  // 학습
  "GPTBot",
  "ClaudeBot",
  "Google-Extended",
  "Applebot-Extended",
  "CCBot",
  "Meta-ExternalAgent",
];

const API_ALLOW = ["Allow: /api/og", "Allow: /api/forecast", "Allow: /api/warnings"];

export function GET() {
  const body = [
    "User-Agent: *",
    "Allow: /",
    ...API_ALLOW,
    "Disallow: /api/",
    "",
    ...AI_BOTS.map((b) => `User-Agent: ${b}`),
    "Allow: /",
    ...API_ALLOW,
    "Disallow: /api/",
    "",
    // 구글은 robots.txt의 Sitemap 줄도 읽으므로 구글용만 적는다. 전체 /sitemap.xml은 네이버·빙 웹마스터 도구에 등록돼 있다
    `Sitemap: ${BASE}/sitemap-google.xml`,
    "",
    DAUM,
    "",
  ].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
