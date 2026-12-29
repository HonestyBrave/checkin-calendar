/* 打卡日历 Service Worker：离线缓存应用外壳与运行时资源 */
const CACHE = 'checkin-v5';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];

/** 去掉 Netlify 免费版注入的角标脚本（HUD） */
const stripBadge = (html) => html.replace(/<script[^>]*\/\.netlify\/scripts\/hud[^>]*>\s*<\/script>/gi, '');

const HTML_HEADERS = { 'content-type': 'text/html; charset=utf-8' };

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        cache.addAll(SHELL).then(() =>
          // 首次安装时把 index.html 引用的构建产物（JS/CSS）一并缓存，保证装完即可离线使用
          fetch('./index.html')
            .then((res) => res.text())
            .then((raw) => {
              const html = stripBadge(raw);
              return cache
                .put('./index.html', new Response(html, { headers: HTML_HEADERS }))
                .then(() => {
                  const assets = [...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map((m) => m[1]);
                  return Promise.all(assets.map((u) => cache.add(u).catch(() => {})));
                });
            })
            .catch(() => {}),
        ),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 页面导航：优先返回缓存的 index.html（秒开、离线可用），同时后台向网络更新缓存
  if (req.mode === 'navigate') {
    const refresh = () =>
      fetch(req).then((res) => {
        if (res && res.ok) {
          res
            .clone()
            .text()
            .then((raw) =>
              caches
                .open(CACHE)
                .then((cache) => cache.put('./index.html', new Response(stripBadge(raw), { headers: HTML_HEADERS }))),
            )
            .catch(() => {});
        }
        return res;
      });
    event.waitUntil(refresh().catch(() => {}));
    event.respondWith(
      caches.open(CACHE).then((cache) =>
        cache.match('./index.html').then((cached) => {
          if (cached) return cached;
          return refresh().catch(() => cache.match('./'));
        }),
      ),
    );
    return;
  }

  // 静态资源：缓存优先，取到后写入缓存
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res.ok && (res.type === 'basic' || res.type === 'default')) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
        }
        return res;
      });
    }),
  );
});
