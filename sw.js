/* sw.js: lets the site install as an app and open without a connection.
   Site files: always try the network first (so updates show right away), fall back to the saved copy offline.
   Libraries and fonts from CDNs: use the saved copy, refresh it in the background.
   Anything else (Wikipedia, form posts): network only. */
const CACHE = 'wa-ice-v15', META = 'wa-ice-meta';
const SHELL = ['./', 'index.html', 'data.json', 'news.json', 'social.json', 'stories.json', 'school-board.json', 'life.js', 'life.css', 'incidents.json',
  'combine.js', 'stopice.json', 'stopice-plates-wa.json', 'stopice-widget.js', 'chat-widget.js', 'near-me.js', 'crime.json', 'area-check.js', 'stories-widget.js', 'schools-widget.js', 'site-nav.js', 'motion.js', 'map3d.js', 'visuals.js', 'expand.js', 'app.js', 'whistle.js', 'whistle.json', 'voice.js', 'officer-check.html',
  'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
const BIG = /\/stopice-plates\.json$/; // every state, about 2 MB: only fetched when asked for, never saved
const CDN = /^https:\/\/(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|unpkg\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(SHELL.map((u) => c.add(new Request(u, { cache: 'reload' }))))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== META).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    // If GitHub answers with an error (it can for a minute while a new version deploys), show the saved copy instead.
    e.respondWith(fetch(req, { cache: 'no-cache' }).then((res) => {
      // Save under the plain address. Pages add ?<time> to skip old copies, and saving each of those piled up a new copy on every visit.
      if (res.ok) { if (!BIG.test(url.pathname)) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(url.origin + url.pathname, copy)); } return res; }
      return caches.match(req, { ignoreSearch: true }).then((hit) => hit || res);
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || (req.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
  } else if (CDN.test(req.url)) {
    // Scripts with an integrity check are fetched in CORS mode; a saved opaque copy would fail that check, so skip it.
    const cors = req.mode === 'cors';
    e.respondWith(caches.match(req).then((hit) => {
      if (hit && cors && hit.type === 'opaque') hit = undefined;
      const net = fetch(req).then((res) => { if (res.ok || (!cors && res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; }).catch(() => hit);
      return hit || net;
    }));
  }
});

/* Alerts. The page turns them on (app.js) and stores the choice here, since a service worker can't read localStorage.
   checkNew() looks at data.json and shows a notification for any report it hasn't seen before.
   It runs when the app opens, and on Android/Chrome also in the background through periodic sync.
   Real push (OneSignal) is handled by OneSignal's own worker code once it is added. */
const metaGet = async (k) => { const r = await (await caches.open(META)).match('meta/' + k); return r ? r.json() : null; };
const metaSet = async (k, v) => (await caches.open(META)).put('meta/' + k, new Response(JSON.stringify(v), { headers: { 'content-type': 'application/json' } }));

async function checkNew() {
  if (!(await metaGet('enabled')) || Notification.permission !== 'granted') return;
  await checkWhistle();
  let rows;
  try { rows = await (await fetch('data.json', { cache: 'no-cache' })).json(); } catch (e) { return; }
  if (!Array.isArray(rows)) return;
  const ids = rows.map((r) => r.id).filter(Boolean);
  const seen = await metaGet('seen');
  await metaSet('seen', ids);
  if (!seen) return; // first run: remember what's there, don't alert on old reports
  const old = new Set(seen), fresh = rows.filter((r) => r.id && !old.has(r.id) && Date.now() - Date.parse(r.date) < 30 * 864e5); // older reports added later are not news
  if (!fresh.length) return;
  const towns = [...new Set(fresh.map((r) => r.town).filter(Boolean))];
  const title = fresh.length === 1 ? 'New ICE report: ' + (fresh[0].town || 'Washington') : fresh.length + ' new ICE reports';
  const body = fresh.length === 1 ? [fresh[0].title, fresh[0].date, fresh[0].source_kind].filter(Boolean).join(' · ') : towns.slice(0, 6).join(', ');
  await self.registration.showNotification(title, { body, icon: 'icon-192.png', badge: 'icon-192.png', tag: 'wa-ice-new', renotify: true, data: { url: './#list' } });
}

/* Confirmed whistle alerts (whistle.json): a louder notification that stays until tapped, for alerts under 3 hours old. */
async function checkWhistle() {
  let rows;
  try { rows = await (await fetch('whistle.json', { cache: 'no-cache' })).json(); } catch (e) { return; }
  if (!Array.isArray(rows)) return;
  const seen = new Set((await metaGet('whistle-seen')) || []);
  const fresh = rows.filter((r) => r && r.id && r.time && !seen.has(r.id) && Date.now() - Date.parse(r.time) < 3 * 3600 * 1000);
  await metaSet('whistle-seen', rows.map((r) => r && r.id).filter(Boolean).slice(-200));
  for (const r of fresh) {
    await self.registration.showNotification('🚨 Whistle alert' + (r.town ? ': ' + r.town : ''), {
      body: [r.note || 'ICE encounter reported. Tap for the map.', new Date(r.time).toLocaleTimeString('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', minute: '2-digit' })].join(' · '),
      icon: 'icon-192.png', badge: 'icon-192.png', tag: 'wa-ice-whistle-' + r.id, requireInteraction: true, vibrate: [500, 250, 500, 250, 500],
      data: { url: r.lat && r.lng ? 'https://maps.google.com/?q=' + r.lat + ',' + r.lng : './#top' }
    });
  }
}

/* Nearby incident alerts (life.js Alerts tab) for when the app is closed (Android/Chrome periodic sync).
   The page sends its settings here: on/off, a rounded area, distance, report types. Matching happens on the phone.
   Same caps as the page: at most 4 alerts an hour, 3 minutes apart; the rest are grouped. */
const milesBetween = (a, b) => { const R = 3958.8, r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
async function checkSafety() {
  const p = await metaGet('safety-prefs');
  if (!p || !p.on || !p.area || p.mode === 'demo' || Notification.permission !== 'granted') return;
  let rows;
  try {
    if (p.api) rows = (await (await fetch(p.api + '/reports', { cache: 'no-store' })).json()).reports;
    else rows = await (await fetch('incidents.json', { cache: 'no-cache' })).json();
  } catch (e) { return; }
  if (!Array.isArray(rows)) return;
  const prev = await metaGet('safety-seen');
  await metaSet('safety-seen', rows.map((r) => r.id).slice(0, 400));
  if (!prev) return;
  const seen = new Set(prev);
  const hits = rows.filter((r) => r && r.id && !seen.has(r.id) && r.lat != null && Date.now() - r.ts < 3 * 3600e3 && p.kinds && p.kinds[r.kind]
    && (r.verified || p.unverified) && (r.flags || 0) < 3 && milesBetween(p.area, r) <= p.radius);
  if (!hits.length) return;
  const log = ((await metaGet('safety-log')) || []).filter((t) => Date.now() - t < 3600e3);
  if (log.length >= 4 || (log.length && Date.now() - log[log.length - 1] < 180e3)) return;
  await metaSet('safety-log', [...log, Date.now()]);
  const L = { ice: 'ICE sighting', shooting: 'Shooting', stabbing: 'Stabbing' };
  const r = hits[0];
  const title = hits.length === 1 ? (L[r.kind] || 'Report') + ' reported ' + milesBetween(p.area, r).toFixed(1) + ' mi away' : hits.length + ' new reports near you';
  const body = hits.length === 1 ? [r.town, r.verified ? 'Confirmed' : 'Unverified', r.kind !== 'ice' ? 'Avoid the area. Emergency? Call 911.' : ''].filter(Boolean).join(' · ')
    : hits.slice(0, 3).map((h) => (L[h.kind] || 'Report') + (h.town ? ' in ' + h.town : '')).join(', ');
  await self.registration.showNotification(title, { body, icon: 'icon-192.png', badge: 'icon-192.png', tag: 'lf-near', renotify: true, data: { url: './#app-incidents' } });
}

self.addEventListener('message', (e) => {
  const m = e.data || {};
  if (m.type === 'alerts') e.waitUntil(metaSet('enabled', !!m.on).then(() => (m.on ? checkNew() : null)));
  else if (m.type === 'check') e.waitUntil(checkNew().then(checkSafety));
  else if (m.type === 'safety-prefs') e.waitUntil(metaSet('safety-prefs', m.prefs || null));
});
self.addEventListener('periodicsync', (e) => { if (e.tag === 'check-reports') e.waitUntil(checkNew().then(checkSafety)); });
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    const c = cs.find((x) => x.url.startsWith(self.registration.scope));
    if (c) { c.navigate(url).catch(() => {}); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
