// 看護実習サポート ハブ Service Worker v2
// 方針: ネットワーク優先（更新がすぐ届く）。つながらないときだけキャッシュで開く。
// v2: 関連図の図描画ライブラリ（Mermaid / Cytoscape、CDN配信）もキャッシュし、
//     電波がない場所でも関連図が描けるようにした。フォントも実行時にキャッシュする。
//     AI APIへの通信はキャッシュしない。
var CACHE = 'kango-hub-v2';
var PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './14koumoku/',
  './Nurse-techo/',
  './kanrenzu/',
  './matome/',
  'https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js',
  'https://cdn.jsdelivr.net/npm/cytoscape@3/dist/cytoscape.min.js'
];
// 実行時にキャッシュしてよい外部配信元（図描画ライブラリとフォントのみ）
var CACHEABLE_HOSTS = [
  'cdn.jsdelivr.net',
  'fonts.googleapis.com',
  'fonts.gstatic.com'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      // 1つ失敗しても全体を止めない
      return Promise.all(PRECACHE.map(function (url) {
        return cache.add(url).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return key === CACHE ? null : caches.delete(key);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  var sameOrigin = url.origin === self.location.origin;
  // 同じサイト内と、図描画ライブラリ・フォントの配信元だけを対象にする
  // （AI APIなどは素通し）
  if (!sameOrigin && CACHEABLE_HOSTS.indexOf(url.hostname) === -1) return;

  event.respondWith(
    fetch(req).then(function (res) {
      if (res && (res.ok || res.type === 'opaque')) {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
      }
      return res;
    }).catch(function () {
      return caches.match(req, { ignoreSearch: true }).then(function (cached) {
        if (cached) return cached;
        if (req.mode === 'navigate') return caches.match('./index.html');
        return Response.error();
      });
    })
  );
});
