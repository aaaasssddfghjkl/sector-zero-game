const CACHE_NAME = 'eclipse-echo-v283';
const CORE_ASSETS = [
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './js/equipment_visual_map.js'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(CORE_ASSETS).catch(() => {})).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k.startsWith('eclipse-echo-v') && k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/') || url.pathname.endsWith('/version.json')) {
    event.respondWith(fetch(request, { cache: 'no-store' }));
    return;
  }
  // 只缓存当前版本实际使用过的内置模型，不预下载整套角色、枪械与配件。
  const model = /\/models\/[\w-]+\.glb$/i.test(url.pathname) && /^\d+$/.test(url.searchParams.get('v'));
  const skipCache = !model && /\.(apk|zip|dmg|exe|glb|gltf|bin)$/i.test(url.pathname);
  // 带 ?v= 的静态资源内容随版号变化：缓存优先；页面与其余资源网络优先
  const versioned = url.searchParams.has('v') && request.mode !== 'navigate' && !/(\.html|\/)$/i.test(url.pathname);
  // 背景写缓存：不阻塞回应，容量不足等错误直接忽略
  let stored;
  event.waitUntil(new Promise(resolve => { stored = resolve; }));
  event.respondWith(
    (async () => {
      try {
        const cache = await caches.open(CACHE_NAME).catch(() => null);
        if (versioned && cache && !skipCache) {
          const hit = await cache.match(request);
          if (hit) { stored(); return hit; }
        }
        try {
          const response = await fetch(request, { cache: 'no-store' });
          if (cache && response.status === 200 && !skipCache && (!model || !response.headers.get('content-type')?.includes('text/html'))) {
            stored(cache.put(request, response.clone()).catch(() => {}));
          } else {
            stored();
          }
          return response;
        } catch (error) {
          const cached = !skipCache && cache && (await cache.match(request) || (!model && await cache.match(request, { ignoreSearch: true })));
          if (cached) { stored(); return cached; }
          throw error;
        }
      } catch (error) {
        stored();
        throw error;
      }
    })()
  );
});
