# 한국 여행 혜택 딜 (`/ja/deals`, `/zh/deals`, `/en/deals`) 작성·디자인 규칙

2026-12-14 기준 · SK 승인

외국인 여행자용 한국 여행 혜택 페이지(`/ja/deals`, `/zh/deals`)에 새 딜을 추가하거나 수정할 때 Claude·Antigravity·운영자 모두 아래 규칙을 동일하게 따릅니다.

---

## 1. 카드 레이아웃 & 파스텔 톤 규칙

- 데스크톱에서는 **가로 3칸 격자형 카드**(`repeat(3, minmax(0, 1fr))`), 태블릿 2칸, 모바일 1칸으로 배치한다.
- 모든 카드에는 **서로 다른 은은한 파스텔 배경색**(`tone`)을 배정한다.
- 사용 가능한 10종 팔레트(`DEAL_TONES`, [`src/data/korea-deals.ts`](../src/data/korea-deals.ts)):
  - `apricot` (`#FFF5F2`) · `sky` (`#EFF7FF`) · `sage` (`#F3FBF2`) · `rose` (`#FFF2F6`) · `periwinkle` (`#F3F4FF`)
  - `butter` (`#FFFBEB`) · `lavender` (`#F7F2FF`) · `mint` (`#EEFCF8`) · `peach` (`#FFF5EC`) · `slate` (`#F4F6F9`, 주로 종료 항목)
- 새 딜을 추가할 때는 같은 화면에 인접해 보이는 카드들과 같은 `tone`이 겹치지 않도록 고른다.

---

## 2. 카드 대표 이미지 수급 원칙 (필수)

> **원칙: 실제 행사 공식 페이지의 이미지를 최우선으로 사용하고, 이미지를 가져올 수 없을 때만 AI 생성형 이미지를 대체로 사용한다.**

1. **1순위 — 실제 공식 행사·보도자료 이미지 (`imageSourceType: "official"`)**
   - 행사 공식 페이지(예: VisitKorea, VisitSeoul, VisitBusan, 항공사 프로모션 페이지, 지자체 공식 보도자료 `mediahub.seoul.go.kr`, `busan.go.kr`, 브랜드 공식 보도사진)에서 실제 행사 이미지를 확보한다.
   - 확보한 이미지는 반드시 눈으로 검수해 관련 없는 썸네일(예: 타사 배너, 로고 아이콘만 있는 이미지)이 아닌지 확인한다.
   - `imageCredit`에 출처를 간결하게 적는다 (예: `公式写真：ソウル市` / `官方照片：首爾市`, `公式バナー：エアプサン`).
2. **2순위 — AI 생성형 이미지 대체 (`imageSourceType: "ai-fallback"`)**
   - **공식 행사 페이지·보도자료 원문에 쓸 수 있는 이미지가 전혀 없거나(텍스트 전용 공지 등), 기술적·저작권 제약으로 공식 이미지를 확보할 수 없는 경우에만** AI 생성형 이미지를 사용한다.
   - AI 대체 이미지를 사용할 때는 반드시 `imageSourceType: "ai-fallback"`으로 지정하고, `imageCredit`에 아래처럼 투명하게 표기한다:
     - 일본어: `AIイメージ（公式画像なし）`
     - 번체 중국어: `AI 示意圖（無官方圖片）`
3. **파일 저장 규격 (핫링크 금지)**
   - 외부 이미지 URL을 직접 `<img src="https://...">`로 걸면 403 차단이나 깨짐이 발생하므로 반드시 로컬 정적 파일로 저장한다.
   - 저장 경로: `public/deals/{deal-id}.jpg`
   - 권장 해상도/비율: **`720×480` (3:2 비율)**, Progressive JPEG (품질 80~85, 35~90KB 수준).
   - `korea-deals.ts`의 `image` 필드에는 `/deals/{deal-id}.jpg`를 입력한다.

---

## 3. 공식 행사 페이지 링크 (`officialUrl`) 규칙

- **모든 딜 카드에는 실제 행사 내용을 확인할 수 있는 클릭 가능한 공식 링크(`officialUrl`)를 반드시 넣는다.**
- 본문 불릿에 `"公式サイト：example.com"`처럼 클릭되지 않는 텍스트 URL만 적지 않는다.
- 일본어(`/ja/deals`)와 번체 중국어(`/zh/deals`)에 각각 공식 다국어 페이지가 있으면 객체 형태로 언어별 URL을 연결한다:
  ```ts
  officialUrl: {
    ja: "https://jp.koreagrandsale.co.kr/",
    zh: "https://tw.koreagrandsale.co.kr/",
  }
  ```
- 단일 공식 페이지만 있으면 문자열(`"https://..."`)로 적는다.
- `source`에는 보도자료/확인 출처를 별도로 유지해 사실 검증 근거와 확인일(`checked`)을 투명하게 보여준다.

---

## 4. 새 딜 추가 체크리스트

새 딜을 [`src/data/korea-deals.ts`](../src/data/korea-deals.ts)에 추가할 때 아래 순서를 따른다.

1. 공식 발표 원문에서 기간(`start`/`end`), 대상, 할인 수치, 주의사항을 확인한다.
2. 공식 행사 페이지 URL을 검증해 `officialUrl`에 넣는다 (`https://`).
3. 공식 행사 페이지 이미지를 내려받아 `720×480` (3:2) JPEG로 가공해 `public/deals/{id}.jpg`에 저장한다. (공식 이미지가 없을 때만 AI 이미지 생성 후 `imageSourceType: "ai-fallback"` 표기)
4. `DEALS` 배열에 항목을 추가한다 (`tone`, `image`, `imageSourceType`, `imageCredit`, `officialUrl`, `source`, `checked`, `text`).
5. 아래 검증 명령을 실행해 모두 통과하는지 확인한다:
   ```bash
   npm test
   npm run lint
   npm run typecheck
   WEATHER_PROVIDER=mock npm run build
   ```
   (`src/data/korea-deals.test.ts`가 이미지 파일 존재 여부, `officialUrl` 형식, 언어별 크레딧·텍스트 누락을 자동으로 검사한다.)

---

## 5. 영어판 `/en/deals` (2026-12-24 SK: 영어도 일어·중국어와 싱크)

- 일본 출발 노선 세일처럼 특정 나라 사람만 쓰는 혜택이 아니면 `text.en`·`imageCredit.en`도 함께 적는다 (영어 크레딧 예: `Official photo: Seoul Metropolitan Government`, AI 대체는 `AI image (no official image)`).
- 영어 공식 페이지가 있으면 `officialUrl.en`에 넣는다. 없으면 번체 → 일본어 페이지로 이어진다.
- 출처 이름(`source.name`, 일본어)이 새로 나오면 `SOURCE_NAMES`에 중국어·영어 이름을 넣는다.
- `/en/deals`는 구글 noindex 유지(외국어 중 색인은 `/ja/deals`·`/zh/deals`만, SK 12/21 결정).

## 날씨 링크 날짜

- 카드의 날씨 링크는 `start`~`end`를 보고 행사 날짜로 열린다(`dealWeatherPeriod`). 따로 적을 것은 없다.
- 기간은 길지만 볼거리가 특정한 날에 있는 행사(제야 카운트다운, 불꽃)는 `weatherDays: ["시작일", "끝일"]`을 적는다. 자정을 넘기는 행사는 다음 날까지.
