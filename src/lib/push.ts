// 서버 전용 (비밀 키를 쓴다). 화면 코드에서 가져오지 않는다.
import webpush from "web-push";

/** 알림 내용 (서비스 워커가 받아서 띄운다) */
export type PushPayload = {
  title: string;
  body: string;
  /** 알림을 누르면 열 화면 */
  url: string;
  /** 같은 tag의 알림은 하나로 합쳐진다 */
  tag?: string;
};

export type PushTarget = { endpoint: string; p256dh: string; auth: string };

let configured: boolean | null = null;

/** VAPID 키가 있으면 web-push를 설정한다. 없으면 알림을 보내지 않는다. */
function configure() {
  if (configured !== null) return configured;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "https://individual-pj.vercel.app";
  configured = Boolean(publicKey && privateKey);
  if (configured) webpush.setVapidDetails(subject, publicKey!, privateKey!);
  return configured;
}

export function pushConfigured() {
  return configure();
}

/**
 * 여러 기기에 알림을 보낸다. 실패해도 예외를 던지지 않는다.
 * 돌려주는 값: 만료돼서 지워야 할 구독(endpoint) 목록 (404·410)
 */
export async function sendPush(targets: PushTarget[], payload: PushPayload): Promise<string[]> {
  if (!configure() || targets.length === 0) return [];
  const body = JSON.stringify(payload);
  const results = await Promise.allSettled(
    targets.map((t) =>
      webpush.sendNotification({ endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } }, body, {
        TTL: 60 * 60 * 24,
        timeout: 5000,
      }),
    ),
  );
  const expired: string[] = [];
  results.forEach((r, i) => {
    if (r.status === "rejected") {
      const status = (r.reason as { statusCode?: number })?.statusCode;
      if (status === 404 || status === 410) expired.push(targets[i].endpoint);
      else console.error("푸시 알림 실패", status, (r.reason as Error)?.message);
    }
  });
  return expired;
}
