// DIG DEEEP 서비스 워커: 게임 파일을 캐시해 오프라인에서도 열리게 함(지도·거래소는 온라인 필요)
const V = 'dd-v3', FILES = ['./', 'index.html', 'manifest.json', 'icon-192.png', 'js/data.js', 'js/map.js', 'js/w_core.js', 'js/w_city.js', 'js/w_actors.js', 'js/w_pit.js', 'js/cutaway.js', 'js/audio.js', 'js/game.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.hostname.includes('overpass')) return;
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => { if (res.ok && (u.origin === location.origin || u.hostname.includes('jsdelivr') || u.hostname.includes('gstatic') || u.hostname.includes('googleapis'))) { const cp = res.clone(); caches.open(V).then(c => c.put(e.request, cp)); } return res; }).catch(() => r)));
});
