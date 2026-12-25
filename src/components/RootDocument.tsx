import type { Viewport } from "next";
import type { ReactNode } from "react";
import { PullToRefresh } from "@/components/PullToRefresh";
import { UpdateWatcher } from "@/components/UpdateWatcher";
import { CaptureFab } from "@/components/CaptureFab";
import { AnchorAdOffset } from "@/components/AnchorAdOffset";
import { AdDebug } from "@/components/AdDebug";
import type { Locale } from "@/lib/i18n";

// 시크릿에 줄바꿈이 섞여 들어와도 ads.txt·스크립트 주소가 깨지지 않게 다듬는다
export const ADSENSE = process.env.NEXT_PUBLIC_ADSENSE_CLIENT?.trim();
// Cloudflare Web Analytics (쿠키 없는 방문 통계)
const CF_BEACON = process.env.NEXT_PUBLIC_CF_BEACON_TOKEN?.trim();

// Google 애널리틱스 4 (측정 ID는 공개 값)
const GA_ID = "G-ETYG3HMZ2M";

// 운영자 기기는 통계에서 뺀다: 주소 뒤에 ?me=1 로 한 번 열면 그 브라우저는 계속 빠지고, ?me=0 으로 되돌린다
function beacon(token: string) {
  return `(function(){try{var q=new URLSearchParams(location.search).get("me");if(q==="1")localStorage.setItem("tripnal-me","1");if(q==="0")localStorage.removeItem("tripnal-me");if(localStorage.getItem("tripnal-me"))return}catch(e){}var s=document.createElement("script");s.defer=true;s.src="https://static.cloudflareinsights.com/beacon.min.js";s.setAttribute("data-cf-beacon",${JSON.stringify(JSON.stringify({ token }))});document.body.appendChild(s)})()`;
}

/** 애드센스 "광고 차단 복구" 메시지 태그 (애드센스 개인 정보 보호 및 메시지 → 광고 차단 복구 → 태그 지정에서 받은 코드 그대로).
 *  광고 차단 시 중앙 모달(닫기 가능)로 허용을 부탁한다 (SK 2026-12-06). */
const FC_PRESENT = `(function() {function signalGooglefcPresent() {if (!window.frames['googlefcPresent']) {if (document.body) {const iframe = document.createElement('iframe'); iframe.style = 'width: 0; height: 0; border: none; z-index: -1000; left: -1000px; top: -1000px;'; iframe.style.display = 'none'; iframe.name = 'googlefcPresent'; document.body.appendChild(iframe);} else {setTimeout(signalGooglefcPresent, 0);}}}signalGooglefcPresent();})();`;

/** GA4 기본 태그. 통계에서 뺀 운영자 브라우저(?me=1)는 GA4도 끈다 */
function gtagInit(id: string) {
  return `(function(){try{var q=new URLSearchParams(location.search).get("me");if(q==="1")localStorage.setItem("tripnal-me","1");if(q==="0")localStorage.removeItem("tripnal-me");if(localStorage.getItem("tripnal-me"))window["ga-disable-${id}"]=true}catch(e){}})();window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag("js",new Date());gtag("config","${id}");`;
}

/** 모든 언어 공통 */
export const SITE_VIEWPORT: Viewport = {
  themeColor: "#0E3B36",
  width: "device-width",
  initialScale: 1,
  // 아이폰 상태바 아래까지 화면을 쓰고, 상태바 자리는 globals.css의 body::before가 단색으로 덮는다
  viewportFit: "cover",
};

/** 한국어·외국어 루트 레이아웃이 같이 쓰는 html 뼈대 (글꼴·광고·통계) */
export function RootDocument({ lang, locale = "ko", children }: { lang: string; locale?: Locale; children: ReactNode }) {
  return (
    <html lang={lang}>
      {/* 루트 레이아웃 두 곳이 같이 쓰는 뼈대라 <head>를 직접 쓴다 (App Router 루트 레이아웃과 같음) */}
      {/* eslint-disable-next-line @next/next/no-head-element */}
      <head>
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="" />
        <link
          rel="stylesheet"
          crossOrigin="anonymous"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
        {ADSENSE && (
          <script
            async
            crossOrigin="anonymous"
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE}`}
            // 자동 광고 앵커는 화면 아래에만 (애드센스 공식 허용 수정, support.google.com/adsense/answer/7478225).
            // 위쪽 앵커는 body에 padding-top을 넣어 페이지·탭마다 녹색 머리 위 여백이 생겼다 사라졌다 했다 (SK 2026-12-16)
            data-overlays="bottom"
          />
        )}
        {ADSENSE && (
          <>
            <script async src={`https://fundingchoicesmessages.google.com/i/${ADSENSE.replace(/^ca-/, "")}?ers=1`} />
            <script dangerouslySetInnerHTML={{ __html: FC_PRESENT }} />
          </>
        )}
        {/* Google tag (gtag.js) */}
        <script async src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} />
        <script dangerouslySetInnerHTML={{ __html: gtagInit(GA_ID) }} />
      </head>
      <body>
        <PullToRefresh />
        {children}
        <UpdateWatcher />
        <CaptureFab locale={locale} />
        {ADSENSE && <AnchorAdOffset />}
        {ADSENSE && <AdDebug />}
        {CF_BEACON && (
          <script dangerouslySetInnerHTML={{ __html: beacon(CF_BEACON) }} />
        )}
      </body>
    </html>
  );
}
