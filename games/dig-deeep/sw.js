// DIG DEEEP 서비스 워커: 게임 파일은 네트워크 우선(업데이트가 바로 보이게), 끊기면 캐시로 열림. 라이브러리·위성 타일은 캐시 우선.
const V = 'dd-v16', FILES = ['./', 'index.html', 'manifest.json', 'icon-192.png', 'js/config.js', 'js/data.js', 'js/net.js', 'js/map.js', 'js/w_core.js', 'js/w_city.js', 'js/w_actors.js', 'js/w_pit.js', 'js/cutaway.js', 'js/audio.js', 'js/minimap.js', 'js/game.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.hostname.includes('supabase') || u.hostname.includes('elevation-tiles') || u.hostname.includes('overpass') || u.hostname.includes('kumi') || u.hostname.includes('mail.ru')) return;
  if (u.origin === location.origin) {
    e.respondWith(fetch(e.request).then(res => { if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(e.request, cp)); } return res; }).catch(() => caches.match(e.request)));
    return;
  }
  const lib = u.hostname.includes('jsdelivr') || u.hostname.includes('gstatic') || u.hostname.includes('googleapis') || u.hostname.includes('arcgisonline');
  if (!lib) return;
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => { if (res.ok || res.type === 'opaque') { const cp = res.clone(); caches.open(V).then(c => c.put(e.request, cp)); } return res; })));
});
