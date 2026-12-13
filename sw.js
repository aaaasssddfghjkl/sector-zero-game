const CACHE_NAME = 'eclipse-echo-v219';
const CORE_ASSETS = [
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(CORE_ASSETS).catch(() => {})).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const url = event.request.url || '';
  if (event.request.method !== 'GET' || url.includes('/api/') || url.includes('version.json')) {
    event.respondWith(fetch(event.request, { cache: 'no-store' }));
    return;
  }
  const isCodeOrDoc = event.request.mode === 'navigate' || /\.(html|js|css)(\?|$)/i.test(url);
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request.url, { cache: 'no-store', credentials: 'same-origin' })
        .catch(() => fetch(event.request))
        .catch(() => caches.match(event.request))
    );
    return;
  }
  const reqToFetch = isCodeOrDoc ? new Request(event.request, { cache: 'no-store' }) : event.request;
  event.respondWith(
    fetch(reqToFetch).then(resp => {
      if (resp && resp.status === 200 && !isCodeOrDoc && (url.startsWith('http://') || url.startsWith('https://'))) {
        const clone = resp.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
      }
      return resp;
    }).catch(() => caches.match(event.request))
  );
});
