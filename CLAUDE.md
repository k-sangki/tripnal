# Tripnalc (트립날씨) 작업 지침

이 저장소에서 Claude Code 또는 에이전트가 작업할 때 반드시 지켜야 하는 프로젝트 규칙입니다.

## 1. 외국인 한국 여행 혜택 딜 (`/ja/deals`, `/zh/deals`) 추가·수정 규칙

새 딜을 추가하거나 기존 딜을 수정할 때는 반드시 [`docs/deals-rules.md`](docs/deals-rules.md)와 [`src/data/korea-deals.ts`](src/data/korea-deals.ts) 상단 주석을 먼저 읽고 아래 필수 조건을 모두 충족해야 합니다.

1. **실제 공식 행사 페이지 이미지 최우선 원칙**
   - 카드 대표 이미지(`public/deals/{id}.jpg`, 720×480 / 3:2)는 **반드시 실제 행사 공식 페이지·공식 보도자료의 이미지를 최우선으로 확보해 저장**한다 (`imageSourceType: "official"`).
   - **공식 페이지에서 쓸 수 있는 이미지를 가져올 수 없을 때만** AI 생성형 이미지를 대체로 사용한다 (`imageSourceType: "ai-fallback"`). 이 경우 `imageCredit`에 AI 예시 이미지임을 투명하게 표기한다 (`AIイメージ（公式画像なし）` / `AI 示意圖（無官方圖片）`).
   - 외부 URL 핫링크를 그대로 쓰지 말고, `public/deals/{id}.jpg`에 최적화해 저장한다.
2. **클릭 가능한 공식 행사 페이지 링크(`officialUrl`) 필수**
   - 단순 텍스트로 URL만 적지 않는다. 언어별 공식 행사 페이지(`ja` / `zh`) URL을 직접 검증한 뒤 `officialUrl` 필드에 반드시 넣는다.
3. **3열 격자형 파스텔 카드 디자인 유지**
   - 카드 배경은 `DEAL_TONES` 10종 파스텔 톤 중 인접 카드와 겹치지 않게 `tone`을 지정한다.
4. **자동 검증 통과 필수**
   - 작업 후 `npm test`, `npm run lint`, `npm run typecheck`, `WEATHER_PROVIDER=mock npm run build`가 모두 통과해야 한다 (`src/data/korea-deals.test.ts`가 이미지 파일 존재, 공식 URL 형식, 출처 표기 누락 여부를 자동 검사한다).

## 2. 앱 설치 버튼 (`InstallButton`) 전역 노출 규칙

- 한국어·영어·일본어·중국어(`ko`/`en`/`ja`/`zh`) 어느 페이지에서나 이미 앱을 설치하지 않은 사용자에게는 플로팅 `앱 설치` 버튼(`InstallButton variant="fab"`)이 **"캡처해서 공유" 버튼 왼쪽**에 항상 보여야 한다.
- 이미 PWA(`display-mode: standalone`)로 열었거나 설치 완료 기록(`localStorage["tripnal-installed"] === "1"`)이 있는 경우에만 숨긴다.

## 3. 기타 참고 문서

- SEO 색인 회복 작업 기록 및 정책: [`docs/seo-indexing-recovery-2026-12.md`](docs/seo-indexing-recovery-2026-12.md)
- 네이버 블로그 작성 규칙: [`docs/blog-rules.md`](docs/blog-rules.md)
- Next.js 버전별 변경 안내: [`AGENTS.md`](AGENTS.md)
