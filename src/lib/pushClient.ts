/** 브라우저 푸시 구독 (장소 화면 "날씨 바뀌면 알림"과 메인 "일정 알림"이 함께 쓴다) */
import type { PushSubscriptionJson } from "@/lib/alerts";

/** 아이폰 설치 안내 창을 열라는 신호 (InstallButton이 듣는다) */
export const INSTALL_GUIDE_EVENT = "tripnal:install-guide";

function isIos() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
}

/** 아이폰은 홈 화면에 추가한 앱에서만 웹 푸시를 받을 수 있다 */
export const needsInstall = () => isIos() && !isStandalone();

function keyBytes(b64: string) {
  const s = atob(b64.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((b64.length + 3) % 4));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

/** 알림 권한을 묻고 구독한다. 켤 수 없으면 보여 줄 안내 글 */
export async function subscribePush(): Promise<{ sub: PushSubscriptionJson } | { msg: string }> {
  if (needsInstall()) return { msg: "아이폰은 아래 '홈 화면에 추가'로 앱을 추가한 뒤, 그 앱에서 알림을 켤 수 있어요." };
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return { msg: "이 브라우저는 알림을 지원하지 않아요." };
  if ((await Notification.requestPermission()) !== "granted") return { msg: "알림이 차단되어 있어요. 브라우저 설정에서 tripnalc.com 알림을 허용해 주세요." };
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  const { publicKey } = (await fetch("/api/alerts").then((r) => r.json())) as { publicKey?: string };
  if (!publicKey) throw new Error("no key");
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }));
  return { sub: sub.toJSON() as unknown as PushSubscriptionJson };
}

/** 이미 켜 둔 구독. 권한을 거뒀으면 null */
export async function currentPush(): Promise<PushSubscriptionJson | null> {
  if (!("serviceWorker" in navigator) || !("Notification" in window) || Notification.permission !== "granted") return null;
  const sub = await (await navigator.serviceWorker.getRegistration("/"))?.pushManager.getSubscription();
  return sub ? (sub.toJSON() as unknown as PushSubscriptionJson) : null;
}
