// 임장플러스 Service Worker — 앱 셸 + 국토부 데이터 오프라인 캐시
// 빌드 시 버전·사전캐시 목록 치환(build.mjs). 버전이 바뀌면 이전 캐시 삭제.
const VER = "5108b1219b";
const CACHE = "imjang-" + VER;
const PRECACHE = ["./","index.html","app.js","manifest.webmanifest","data/complexes.json","vendor/react.production.min.js","vendor/react-dom.production.min.js","vendor/chart.umd.min.js","vendor/tailwind.css","icons/icon-192.png","icons/icon-512.png","icons/maskable-512.png","icons/apple-touch-icon.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(PRECACHE.map((u) => new Request(u, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  // 주의: 여기서 지우는 건 '정적 파일 캐시'(Cache Storage의 imjang-* 키)뿐이다.
  // 사용자 데이터(IndexedDB "imjang": 임장 기록·사진·동선, localStorage 설정)는
  // 절대 건드리지 않는다 — 그래서 앱을 업데이트해도 기록이 지워지지 않는다.
  // caches.delete 범위를 imjang- 접두사로 한정하는 이 조건을 넓히지 말 것.
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("imjang-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (e) => {
  if (e.data === "version") e.source && e.source.postMessage({ type: "version", ver: VER });
});

// 같은 출처 GET만 처리. 캐시 우선(오프라인 보장), 없으면 네트워크 후 캐시에 저장.
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // 페이지 이동은 index.html로 (해시 라우팅이지만 쿼리 붙은 경우 대비)
  if (req.mode === "navigate") {
    e.respondWith(caches.match("index.html").then((r) => r || fetch(req)));
    return;
  }
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      });
    })
  );
});
