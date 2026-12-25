# tripnalc.com 검색 색인 회복 작업 기록 및 인수인계 (2026-12-14)

이 문서는 다음 작업자가 배경·변경 사항·실험 코호트·검증 방법·후속 판단 기준을 바로 이어받을 수 있도록 정리한 기록이다.

---

## 1. 작업 배경 및 2026-12-14 기준선

- **목적**: 한국어 핵심 페이지의 구글·네이버 정상 색인 확대 및 검색 노출 회복.
- **2026-12-14 변경 전 실측 기준선** (운영 `https://tripnalc.com`, 41개 URL × 3개 UA[Chrome·Googlebot·Yeti] = 123건):
  - HTTP `200`: 123/123 (5xx 0건, 응답시간 0.11~1.57초)
  - UA 간 메타·본문·예보표 차이(클로킹): **0건**
  - 사이트맵: `/sitemap.xml` 1,084건, `/sitemap-google.xml` 92건(전체 사이트맵의 100% 부분집합), `/rss.xml` 36건(구글 사이트맵의 100% 부분집합), 정책 위반 0건
  - `lastmod`: 전체 28개·구글 21개의 서로 다른 실제 변경 날짜(누락 0, 두 사이트맵 간 불일치 0)
  - 외국어 제외: `INDEXED_LOCALES = []`, `HREFLANG_ENABLED = false` — `/en`, `/ja`, `/zh`, `/overseas/cebu/12` 정상 `noindex, follow`
  - 표본 장소·홈 초기 HTML 예보표 포함률: 10/10 (`100%`)
  - **참고**: GSC·네이버 서치어드바이저 콘솔 기준선(전체 색인 수, 크롤링됨·미색인 수, 대표 10개 마지막 크롤링 시각, 검색어별 노출·클릭·CTR)은 운영자가 콘솔에서 별도 기록 필요.

---

## 2. 변경 내용 요약 (7개 단위 작업)

### ① 검색 정책·HTML 자동 점검 도구 (`scripts/seo-audit.mjs`, `src/lib/seoAudit.ts`)
- `npm run audit:seo` (정적 점검): 사이트맵 정책, `lastmod`, 외국어 제외, `hreflang`, `title` 중복을 서버 요청 없이 검사.
- `node scripts/seo-audit.mjs --mode=live --base=https://tripnalc.com --limit=20 --delay=1600`: 동시성 1, 1.5초 이상 간격, 연속 5xx/429 대기·중단 조건을 지켜 라이브 HTML 검증.

### ② 서버 안정성 및 예보 누락 대응
- **`src/lib/weather/index.ts`, `src/lib/weather/types.ts`, `src/lib/cache.ts`**:
  - 예보 계산 성공 시 R2 `fc-last/{STORE_FORMAT}/{provider}/{lat}_{lon}/{elev}/{utcOffset}.json`에 최근 정상 예보를 함께 보관.
  - 최신 계산 실패 시 48시간 이내 & 오늘 날짜가 포함된 폴백이 있으면 `stale: true`로 반환(6시간 엣지 JSON 캐시에는 저장하지 않음).
- **`src/lib/edgePageCache.ts`**:
  - `data-forecast-missing`뿐 아니라 `data-forecast-stale` HTML도 정상 15분 엣지 캐시에서 제외(복구 즉시 최신 예보 서빙).
  - `Daum|NaverBot`도 `__bot=html` 캐시 키로 분리(`next.config.ts` `htmlLimitedBots`와 일치).
- **`src/app/(ko)/page.tsx`, `src/app/(ko)/weather/[slug]/page.tsx`, `src/app/(ko)/golf/[region]/page.tsx`**:
  - 홈(`/`) 서울 기본 예보 실패·타임아웃 시 `data-forecast-missing` 마커 추가(기존 캐시 오염 버그 수정).
  - 페이지별 구조화 JSON 로그(`event: "page_forecast"`, `status: "ok" | "stale" | "missing"`) 출력.
  - `PlacePage`에서 React `cache()`로 `generateMetadata`와 본문의 `getForecast` 중복 호출 제거.
- **`src/components/WeatherApp.tsx`, `src/lib/i18n-words.ts`**:
  - `generatedAt`(KST) 기준 시각 표시 및 `stale === true`일 때 폴백 안내 배너 출력.
- **`collector/prewarm.py`**: HTTP 200뿐 아니라 `data-forecast-missing`/`data-forecast-stale` 포함 여부를 별도 집계.

### ③ 가이드 사실관계 수정·공식 출처·수정일 보강 (`src/data/guides.ts`, `src/app/(ko)/guide/[slug]/page.tsx`)
- `/guide/tide-table`: `"바닷길이 열리는 섬은 간조 시각이 곧 입장 시각이에요"` 오류 문장을 바다갈라짐 예보·공식 통행시간표 확인 안내로 수정, 해양수산부·화성시 제부도·국립해양조사원 공식 출처 추가.
- `/guide/mountain-feels-like`: 기상청 겨울철 체감온도 식 적용 조건(`10°C 이하 · 1.3m/s 이상`)과 트립날씨 표(호주 기상청 체감온도 식)의 차이 명시.
- 대표 가이드 5편(`winter-fishing`, `tide-table`, `camping-wind`, `golf-weather`, `mountain-feels-like`)에 실제 데이터 해석 사례, 예외 조건, `updated`(`dateModified` JSON-LD + 화면 표기), 공식 출처 링크 추가. `/guide/golf-weather`에 대표 골프장 4곳 링크 연결.

### ④ 대표 골프장 4곳 상세 기상 분석 (`src/lib/golfAnalysis.ts`, `src/components/GolfDetailAnalysis.tsx`, `src/lib/asos.ts`)
- 대상(`ENHANCED_GOLF_SLUGS`): `philos-cc`, `jaeil-cc`(실제 저장소 slug), `namseoul-cc`, `sinan-cc`.
- 오전·오후·야간 라운드 기상표, 강수 시작·종료 예상 시간대, 주변 시내 예보와 달라지는 고도·저수지·해안 근거, 가까운 골프장 3곳과의 실제 예보 비교(1.5초 타임아웃, 별도 URL 미생성), 갱신 시각·예측 가능성(불확실성)을 서버 HTML로 렌더링.

### ⑤ 대표 산 3곳 정상 기상·고도 보정·공식 안전 경로 (`src/lib/mountainAnalysis.ts`, `src/components/MountainDetailAnalysis.tsx`)
- 대상(`ENHANCED_MOUNTAIN_SPECS`): `odaesan-birobong`, `bukhansan-baegundae`, `seoraksan-daecheongbong`.
- 들머리 대비 정상 표준 기온감률(`0.65°C/100m`) 계산, 일출·하산 예정 시간대 체감온도, 정상부 시간대별 풍속·돌풍·적설·가시거리, 결빙·안개 지표, 인근 명산 비교, 가장 가까운 기상청 ASOS 관측소(거리·고도차)와 기상청 특보·국립공원공단 탐방로 통제 공식 링크 및 안전 안내 추가.

### ⑥ 문맥 중심 내부 링크 개선 (`src/lib/internalLinks.ts`)
- 골프장 상세 페이지에서 가이드 링크를 숨기던 `{!golf && ...}` 제거 → 골프장·산·낚시·캠핑별 문맥 가이드 링크 및 상위 허브(`/golf`, `/golf/{region}`, `/weather`, `/tide`) 연결.
- 가이드 상세 페이지에서 나머지 22편 일괄 나열 대신 관련성 높은 가이드 5편 + 관련 허브를 본문 가까이에 배치하고 전체 가이드 탐색 경로 유지.

### ⑦ 예보 정확도 실측 검증 파이프라인 및 신뢰 정보 (`collector/verify.py`, `src/lib/weather/accuracy.ts`, `src/components/AccuracySummaryCard.tsx`, `src/lib/indexing.ts`, `src/app/(ko)/about/page.tsx`)
- `collector/verify.py accuracy` 추가(`.github/workflows/collect.yml` 연동): 실제 발표 당시 스냅샷(`verify/site`)과 기상청 ASOS 관측(`verify/obs`)만 대조해 1일·3일·7일 전 기온·풍속 MAE 및 강수확률 구간별 실제 강수 비율을 `verify/accuracy/latest.json`으로 산출. 최소 표본 수(`MIN_STATION_SAMPLES=24`, `MIN_BUCKET_SAMPLES=15`) 미달 시 수치를 생성하지 않음.
- `AccuracySummaryCard`는 R2 `verify/accuracy/latest.json`이 생성되고 해당 관측소 표본이 충분할 때만 표시되며, 산 정상-관측소 고도 차이와 예측 가능성(%)과의 구분을 명시.
- `src/lib/indexing.ts`에 `GOOGLE_GRADUATED_EXTRA`(현재 빈 Set)와 `googleGraduationReason` 추가 — 현재 구글 색인 집합은 100% 불변 유지.

---

## 3. 실험 코호트 vs 미변경 비교 대조군

> 색인 회복 효과를 객관적으로 검증하기 위해 아래 10곳에만 상세 개편을 적용했고, 비교 대조군은 의도적으로 변경하지 않았다.

| 유형 | 실험군 (10개) | 현재 검색 정책 | 비교 대조군 (미변경) |
| --- | --- | --- | --- |
| 골프장 (4) | `/weather/philos-cc`, `/weather/jaeil-cc`, `/weather/namseoul-cc`, `/weather/sinan-cc` | 네이버·구글 모두 색인 허용 (구글은 2026-12-25부터) | `/weather/yong-in-cc`, `/weather/cygnus-cc` |
| 산 (3) | `/weather/odaesan-birobong`, `/weather/bukhansan-baegundae`, `/weather/seoraksan-daecheongbong` | 네이버·구글 모두 색인 허용 | `/weather/taebaeksan`, `/weather/chiaksan-birobong` |
| 가이드 (3) | `/guide/winter-fishing`, `/guide/tide-table`, `/guide/camping-wind` | 네이버·구글 모두 색인 허용 | `/guide/wave-height`, `/guide/winter-camping` |

---

## 4. 의도적으로 하지 않은 것 (다음 작업자 주의사항)

- **신규 대량 URL 생성 보류**: 외국어 번역·해외 월별·날짜 조합·템플릿 가이드 대량 추가 금지(회복 검증 기간).
- **기존 색인 정책 유지**: `NOINDEX`, `GOOGLE_ONLY_NOINDEX`, `INDEXED_LOCALES = []`, `HREFLANG_ENABLED = false`를 임의로 해제하지 말 것.
  - 예외(2026-12-21 SK 결정): 외국어 혜택 모음 `/ja/deals`·`/zh/deals`만 `INDEXED_FOREIGN_PAGES`(`src/lib/indexing.ts`)로 색인·두 사이트맵 포함. 직접 골라 쓴 고유 글이라서이며, 번역된 같은 틀 날씨 페이지(`/ja/weather/*` 등)는 계속 noindex.
  - 예외(2026-12-25 SK 결정): 골프장 469곳과 시·도별 골프장 목록(`/golf/{region}`)의 구글 전용 noindex 해제, `/sitemap-google.xml` 포함 (`GOOGLE_GOLF_INDEXED = true`). 나머지 구글 전용 noindex(산·낚시·캠핑·도시, 해설 없는 해외 도시)는 2027-01-29에 상태를 보고 해제할 예정.
- **P3 제목·CTR 변경 보류**: `/golf` 등 현재 검색 유입이 있는 페이지의 `<title>` 변경은 기준선 기록 및 색인 회복 확인 뒤 단계적 실험으로 진행.

---

## 5. 다음 작업자가 이어서 확인할 체크리스트

1. **배포 직후 (1주차)**:
   - `node scripts/seo-audit.mjs --mode=live --base=https://tripnalc.com --limit=25 --delay=1600` 실행해 운영 반영 상태·오류 0건 확인.
   - `collect.yml`의 `verify` 잡 완료 후 R2에 `verify/accuracy/latest.json`이 생성되고 대표 페이지에 실측 정확도 카드가 표시되는지 확인.
   - Workers Logs에서 `event: "page_forecast"`의 `missing`/`stale` 비율 모니터링.
2. **2주차**:
   - GSC·네이버 서치어드바이저에서 대표 10개 URL의 재크롤 여부 확인(재크롤 전 URL은 효과 미평가로 분류).
3. **3~4주차**:
   - 실험군 10개 vs 대조군 6개의 네이버·구글 색인 전환률 차이 비교.
   - (2026-12-25 SK 결정으로 골프장 전체를 구글 색인에 다시 넣음. 대표 골프장 4곳과 나머지 골프장의 색인 전환을 비교한다.)
4. **6~8주차**:
   - 네이버 기존 5개 외 개별 상세 페이지 색인 유지, 구글 한국어 원본 색인 증가, 신규 검색어 노출·클릭 회복 확인.
   - 회복 확인 시 `ENHANCED_GOLF_SLUGS`·`ENHANCED_MOUNTAIN_SPECS`의 단계적 확대 및 P3 제목·CTR 실험 착수.
