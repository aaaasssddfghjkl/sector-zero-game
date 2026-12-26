const CACHE_NAME = 'eclipse-echo-v329';
const MODEL_CACHE_NAME = 'eclipse-echo-models';
const MEDIA_CACHE_NAME = 'eclipse-echo-media';
const BUILD_VER = (CACHE_NAME.match(/(\d+)$/) || [])[1] || '307';
const CORE_ASSETS = [
  `./manifest.json?v=${BUILD_VER}`,
  `./icons/icon-192.png?v=${BUILD_VER}`,
  `./icons/icon-512.png?v=${BUILD_VER}`,
  `./css/laptop_responsive_v304.css?v=${BUILD_VER}`,
  `./css/battle_hud_v319.css?v=${BUILD_VER}`,
  `./css/gear_board_v320.css?v=${BUILD_VER}`,
  `./css/loadout_tiles_v329.css?v=${BUILD_VER}`,
  `./css/tac_map_v321.css?v=${BUILD_VER}`,
  `./js/tac_map.js?v=${BUILD_VER}`,
  `./js/equipment_visual_map.js?v=${BUILD_VER}`
];

function isValidAssetResponse(pathname, response) {
  if (!response || response.status !== 200) return false;
  const ct = (response.headers.get('content-type') || '').toLowerCase();
  const isHtmlReq = /(\.html|\/)$/i.test(pathname);
  if (!isHtmlReq && ct.includes('text/html')) return false;
  if (/\.(png|jpg|jpeg|webp|svg|ico)$/i.test(pathname) && ct && !ct.startsWith('image/') && !ct.includes('octet-stream')) return false;
  if (/\.glb$/i.test(pathname) && ct && ct.includes('text/')) return false;
  if (/\.js$/i.test(pathname) && ct && !ct.includes('javascript') && !ct.includes('ecmascript') && !ct.includes('octet-stream')) return false;
  if (/\.css$/i.test(pathname) && ct && !ct.includes('text/css') && !ct.includes('octet-stream')) return false;
  if (/\.json$/i.test(pathname) && ct && !ct.includes('json') && !ct.includes('octet-stream')) return false;
  return true;
}

async function fetchWithTimeout(request, timeoutMs, cacheMode = 'no-store') {
  if (!timeoutMs || typeof AbortController === 'undefined') {
    return fetch(request, { cache: cacheMode });
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(request, { cache: 'no-store', signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

// 图片跨版本保留：每个路径只留一份。版号变了先带指纹去问服务器，内容没变（304）就沿用旧图，不重新下载
async function serveMedia(url, request) {
  const cache = await caches.open(MEDIA_CACHE_NAME).catch(() => null);
  const key = url.origin + url.pathname;
  const ver = url.searchParams.get('v') || '';
  const hit = cache && await cache.match(key).catch(() => null);
  if (hit && hit.headers.get('x-sz-ver') === ver) return hit;
  const keep = async response => {
    if (!cache) return;
    const headers = new Headers(response.headers);
    headers.set('x-sz-ver', ver);
    headers.delete('content-encoding');
    await cache.put(key, new Response(await response.blob(), { status: 200, headers })).catch(() => {});
  };
  const etag = hit && hit.headers.get('etag');
  try {
    if (etag) {
      const check = await fetch(url.href, { cache: 'no-store', headers: { 'If-None-Match': etag } });
      if (check.status === 304) {
        await keep(hit.clone());
        return hit;
      }
      if (isValidAssetResponse(url.pathname, check)) await keep(check.clone());
      return check;
    }
    // 页面第一次打开时可能已经下载过同一网址，直接沿用浏览器缓存
    const response = await fetch(request);
    if (isValidAssetResponse(url.pathname, response)) await keep(response.clone());
    return response;
  } catch (error) {
    if (hit) return hit;
    throw error;
  }
}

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
  // 只缓存实际使用过的内置模型，采用独立模型缓存 + 内容哈希 ?v=<hash> 穿透，跨版本升级免重复下载未改动模型。
  const model = /\/models\/[\w-]+\.glb$/i.test(url.pathname) && /^[0-9a-f]+$/i.test(url.searchParams.get('v') || '');
  const skipCache = !model && /\.(apk|zip|dmg|exe|glb|gltf|bin)$/i.test(url.pathname);
  // 带 ?v= 的静态资源内容随版号或哈希变化：缓存优先；页面与其余资源网络优先（含重試參數 r= 時強制繞過快取）
  const forceRefresh = url.searchParams.has('r') || url.searchParams.has('retry');
  const versioned = !forceRefresh && url.searchParams.has('v') && request.mode !== 'navigate' && !/(\.html|\/)$/i.test(url.pathname);
  if (versioned && /\.(png|jpe?g|webp|svg|ico)$/i.test(url.pathname)) {
    event.respondWith(serveMedia(url, request));
    return;
  }
  // 背景写缓存：不阻塞回应，容量不足等错误直接忽略
  let stored;
  event.waitUntil(new Promise(resolve => { stored = resolve; }));
  event.respondWith(
    (async () => {
      try {
        const cache = await caches.open(model ? MODEL_CACHE_NAME : CACHE_NAME).catch(() => null);
        if (versioned && cache && !skipCache) {
          const hit = await cache.match(request);
          if (hit) {
            if (isValidAssetResponse(url.pathname, hit)) { stored(); return hit; }
            cache.delete(request).catch(() => {});
          }
        }
        try {
          const timeoutMs = (!forceRefresh && !model && !skipCache) ? 12000 : 0;
          // 模型网址带内容指纹，浏览器已下载过就直接沿用
          const response = await fetchWithTimeout(request, timeoutMs, model ? 'default' : 'no-store');
          if (cache && !skipCache && isValidAssetResponse(url.pathname, response)) {
            const putTask = cache.put(request, response.clone()).then(() => {
              if (!model) return;
              // 模型内容哈希更新后，顺手清理同路径的旧哈希缓存，避免占用空间。
              return cache.keys().then(keys => Promise.all(
                keys.filter(k => {
                  try {
                    const ku = new URL(k.url);
                    return ku.pathname === url.pathname && ku.href !== url.href;
                  } catch { return false; }
                }).map(k => cache.delete(k))
              ));
            }).catch(() => {});
            stored(putTask);
          } else {
            stored();
          }
          return response;
        } catch (error) {
          const cached = !skipCache && cache && (await cache.match(request) || (!model && await cache.match(request, { ignoreSearch: true })));
          if (cached && isValidAssetResponse(url.pathname, cached)) { stored(); return cached; }
          throw error;
        }
      } catch (error) {
        stored();
        throw error;
      }
    })()
  );
});
