"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

/** 서비스 워커 등록 (배포 환경에서만: 개발 중에는 파일이 자주 바뀌어 저장해 두면 헷갈린다) */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch((e) => {
      console.error("서비스 워커 등록 실패", e);
    });
  }, []);
  return null;
}

type Platform = "standalone" | "kakao" | "ios" | "other" | "unknown";

const DISMISS_KEY = "install-banner-dismissed-at";
/** 닫으면 이 기간 동안 다시 보이지 않는다 */
const DISMISS_DAYS = 14;

/** 지금 화면이 어떤 환경에서 열렸는지 (서버에서는 알 수 없으므로 'unknown') */
function detectPlatform(): Platform {
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone) return "standalone";
  const ua = navigator.userAgent;
  if (/KAKAOTALK/i.test(ua)) return "kakao";
  // iPadOS는 데스크톱처럼 보이므로 터치 지원으로 함께 판단
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  return "other";
}

function readDismissed() {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY) ?? 0);
    return at > 0 && Date.now() - at < DISMISS_DAYS * 86400_000;
  } catch {
    return false;
  }
}

const noopSubscribe = () => () => {};

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

/** 휴대폰에서 '앱으로 설치'를 안내하는 띠 (이미 앱으로 열었거나 닫았으면 보이지 않는다) */
export function InstallBanner() {
  const platform = useSyncExternalStore(noopSubscribe, detectPlatform, () => "unknown" as Platform);
  const dismissedStored = useSyncExternalStore(noopSubscribe, readDismissed, () => true);
  const [dismissed, setDismissed] = useState(false);
  // 안드로이드 크롬이 보내는 설치 요청 (있으면 '설치' 버튼으로 바로 설치)
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as InstallEvent);
    };
    const onInstalled = () => setInstallEvent(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (dismissed || dismissedStored || platform === "standalone" || platform === "unknown") return null;
  // PC 등: 설치 요청이 오지 않으면 안내하지 않는다
  if (platform === "other" && !installEvent) return null;

  const close = () => {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // 저장이 막힌 브라우저(사생활 보호 모드 등)는 이번에만 닫는다
    }
    setDismissed(true);
  };

  return (
    <div className="border-b border-blue-100 bg-blue-50 dark:border-blue-900 dark:bg-blue-950">
      <div className="mx-auto flex max-w-6xl items-start gap-3 px-4 py-3 text-sm md:px-8">
        <p className="min-w-0 flex-1 text-blue-900 dark:text-blue-100">
          {platform === "kakao" ? (
            <>
              <strong>카카오톡 안에서는 앱으로 설치할 수 없어요.</strong> 오른쪽 아래 <b>⋮</b>(또는 공유) →{" "}
              <b>다른 브라우저로 열기</b>로 사파리·크롬에서 열어 주세요.
            </>
          ) : platform === "ios" ? (
            <>
              <strong>앱처럼 쓰려면 홈 화면에 추가하세요.</strong> 아래쪽 <b>공유 버튼(□↑)</b> → <b>홈 화면에 추가</b>를 누르면
              돼요.
            </>
          ) : (
            <>
              <strong>학생회 업무포털을 앱으로 설치할 수 있어요.</strong> 홈 화면에서 바로 열려요.
            </>
          )}
        </p>
        {installEvent && platform === "other" && (
          <button
            type="button"
            onClick={async () => {
              await installEvent.prompt();
              const choice = await installEvent.userChoice;
              setInstallEvent(null);
              if (choice.outcome === "accepted") setDismissed(true);
            }}
            className="shrink-0 rounded-full bg-blue-600 px-4 py-1.5 font-medium text-white hover:bg-blue-700"
          >
            설치
          </button>
        )}
        <button
          type="button"
          onClick={close}
          aria-label="설치 안내 닫기"
          className="shrink-0 px-1 text-blue-700 hover:text-blue-900 dark:text-blue-300"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
