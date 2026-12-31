// 학생회 업무포털 서비스 워커
//
// - 바뀌지 않는 파일(빌드된 JS·CSS, 아이콘, 안내 이미지)은 휴대폰에 저장해 두고 빠르게 연다.
// - 화면(HTML)과 데이터는 저장하지 않는다: 회계 기록은 항상 최신이어야 하고, 개인정보가 휴대폰에 남지 않게 한다.
// - 인터넷이 끊겼을 때 화면을 열면 오프라인 안내(/offline.html)를 보여 준다.

const CACHE = "portal-static-v2";
const OFFLINE_URL = "/offline.html";
const PRECACHE = [OFFLINE_URL, "/icons/default/icon-192.png", "/icons/sangmyung/icon-192.png"];

/** 저장해 둘 파일: 빌드 결과물(이름에 해시가 붙어 내용이 바뀌면 주소도 바뀐다)과 정적 이미지 */
const isStaticAsset = (url) =>
  url.pathname.startsWith("/_next/static/") ||
  url.pathname.startsWith("/icons/") ||
  url.pathname.startsWith("/guides/") ||
  url.pathname.startsWith("/logos/");

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // 화면 이동: 항상 서버에서 받고, 연결이 안 되면 오프라인 안내
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match(OFFLINE_URL)));
    return;
  }

  // 바뀌지 않는 파일: 저장해 둔 것을 먼저 쓰고, 없으면 받아서 저장
  if (isStaticAsset(url)) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ??
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          }),
      ),
    );
  }
  // 그 밖(데이터 요청 등)은 서비스 워커가 손대지 않는다
});

// ---------------------------------------------------------------------
// 푸시 알림: 서버가 보낸 {title, body, url}을 알림으로 띄우고, 누르면 그 화면을 연다
// ---------------------------------------------------------------------

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "학생회 업무포털";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: "/icons/default/icon-192.png",
      badge: "/icons/default/icon-192.png",
      tag: data.tag || undefined,
      data: { url: data.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      // 이미 열린 앱 창이 있으면 그 창에서 열고, 없으면 새로 연다
      const existing = windows.find((w) => new URL(w.url).origin === self.location.origin);
      if (existing) return existing.navigate(target).then((w) => (w ?? existing).focus());
      return self.clients.openWindow(target);
    }),
  );
});
