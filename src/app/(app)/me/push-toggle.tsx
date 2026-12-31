"use client";

import { useEffect, useState, useSyncExternalStore, useTransition } from "react";

import { removePushSubscription, savePushSubscription, sendTestPush } from "./push-actions";

type Support = "unknown" | "unsupported" | "ios-browser" | "ok";

const noopSubscribe = () => () => {};

/** 이 기기에서 알림을 쓸 수 있는지 (아이폰은 홈 화면에 추가한 앱에서만 된다) */
function detectSupport(): Support {
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  if (ios && !standalone) return "ios-browser";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  return "ok";
}

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function getRegistration() {
  // 배포 환경에서는 이미 등록돼 있다. 개발 중에는 여기서 등록한다.
  return (await navigator.serviceWorker.getRegistration("/")) ?? navigator.serviceWorker.register("/sw.js", { scope: "/" });
}

/** 마이페이지: 이 기기에서 결제·입금 알림 받기 */
export function PushToggle({ canReceive }: { canReceive: boolean }) {
  const support = useSyncExternalStore(noopSubscribe, detectSupport, () => "unknown" as Support);
  const [subscribed, setSubscribed] = useState<boolean | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (support !== "ok") return;
    let cancelled = false;
    navigator.serviceWorker
      .getRegistration("/")
      .then((reg) => reg?.pushManager.getSubscription() ?? null)
      .then((sub) => {
        if (!cancelled) setSubscribed(Boolean(sub) && Notification.permission === "granted");
      })
      .catch(() => {
        if (!cancelled) setSubscribed(false);
      });
    return () => {
      cancelled = true;
    };
  }, [support]);

  function enable() {
    setMessage(null);
    startTransition(async () => {
      const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!key) {
        setMessage({ ok: false, text: "서버에 알림 키가 설정되지 않았어요. 관리자에게 알려 주세요." });
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setMessage({
          ok: false,
          text: "알림이 허용되지 않았어요. 휴대폰 설정 → 알림에서 이 앱(또는 브라우저)의 알림을 켠 뒤 다시 눌러 주세요.",
        });
        return;
      }
      try {
        const reg = await getRegistration();
        await navigator.serviceWorker.ready;
        const sub =
          (await reg.pushManager.getSubscription()) ??
          (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key) }));
        const json = sub.toJSON();
        const result = await savePushSubscription({
          endpoint: sub.endpoint,
          p256dh: json.keys?.p256dh ?? "",
          auth: json.keys?.auth ?? "",
        });
        if (!result.ok) {
          setMessage({ ok: false, text: result.error });
          return;
        }
        setSubscribed(true);
        setMessage({ ok: true, text: "이 기기에서 알림을 받아요." });
      } catch (e) {
        console.error(e);
        setMessage({ ok: false, text: "알림을 켜지 못했어요. 잠시 후 다시 시도해 주세요." });
      }
    });
  }

  function disable() {
    setMessage(null);
    startTransition(async () => {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await removePushSubscription(sub.endpoint);
        await sub.unsubscribe();
      }
      setSubscribed(false);
      setMessage({ ok: true, text: "이 기기에서 알림을 껐어요." });
    });
  }

  function test() {
    setMessage(null);
    startTransition(async () => {
      const result = await sendTestPush();
      setMessage(result.ok ? { ok: true, text: "테스트 알림을 보냈어요. 몇 초 안에 와요." } : { ok: false, text: result.error });
    });
  }

  return (
    <div className="space-y-3 text-sm">
      {!canReceive && (
        <p className="rounded-lg bg-zinc-100 px-3 py-2 text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
          결제·입금 알림은 &lsquo;결제 문자 연동&rsquo; 권한이 있는 멤버에게만 가요. 지금은 권한이 없어서 알림을 켜도 오지 않아요.
        </p>
      )}

      {support === "unknown" ? null : support === "ios-browser" ? (
        <p className="text-zinc-600 dark:text-zinc-400">
          아이폰은 <strong>홈 화면에 추가한 앱</strong>에서만 알림을 받을 수 있어요. 사파리 아래쪽 <b>공유 버튼(□↑)</b> →{" "}
          <b>홈 화면에 추가</b>를 한 뒤, 홈 화면의 앱으로 열어 이 버튼을 눌러 주세요. (iOS 16.4 이상)
        </p>
      ) : support === "unsupported" ? (
        <p className="text-zinc-600 dark:text-zinc-400">이 브라우저는 알림을 지원하지 않아요. 크롬이나 사파리(홈 화면 앱)에서 열어 주세요.</p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-zinc-600 dark:text-zinc-400">
            이 기기: {subscribed === null ? "확인 중…" : subscribed ? <strong className="text-green-700 dark:text-green-400">알림 켜짐</strong> : "알림 꺼짐"}
          </span>
          {subscribed ? (
            <>
              <button type="button" onClick={test} disabled={isPending} className="h-10 rounded-full bg-blue-600 px-4 font-medium text-white hover:bg-blue-700 disabled:opacity-50">
                테스트 알림 보내기
              </button>
              <button type="button" onClick={disable} disabled={isPending} className="h-10 rounded-full border border-zinc-300 px-4 font-medium disabled:opacity-50 dark:border-zinc-700">
                알림 끄기
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={enable}
              disabled={isPending || subscribed === null}
              className="h-10 rounded-full bg-blue-600 px-4 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {isPending ? "켜는 중…" : "이 기기에서 알림 받기"}
            </button>
          )}
        </div>
      )}

      {message && (
        <p
          role={message.ok ? "status" : "alert"}
          className={`rounded-lg px-3 py-2 ${message.ok ? "bg-green-50 text-green-800 dark:bg-green-950 dark:text-green-200" : "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300"}`}
        >
          {message.text}
        </p>
      )}
    </div>
  );
}
