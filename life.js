/* life.js: turns the site into a four-screen app with a tab bar.
     ICE        the existing dashboard (unchanged, new look from life.css)
     Incidents  live map and feed of ICE sightings, shootings and stabbings, each marked Unverified until checked
     Circle     opt-in location sharing with people you invite (family, friends)
     Alerts     notify me about new reports near me, by distance, with a hard cap on how many alerts can fire
   The + button opens the report form.

   Backend: set window.SAFETY_API to the address of safety-worker.js once it is deployed (Cloudflare).
     Without it, on the live site: reports go to the Formspree inbox for a check, the feed reads incidents.json
     (only reports the site owner has added), and Circle explains that it needs the server.
     Without it, on localhost: everything runs in DEMO mode with made-up data stored in this browser only.

   Privacy rules this file follows:
     - Your location is never sent anywhere unless you turn on sharing in a circle, or attach it to a report.
     - A report's location is rounded to about 100 m before it is sent. Circle locations go only to circle members.
     - Alert matching happens on your phone. The alert area is rounded to about 1 km and kept in this browser. */
(() => {
  const API = (window.SAFETY_API || '').replace(/\/$/, '');
  const FORM = window.HS_FORM_ENDPOINT || 'https://formspree.io/f/maeoqrdp';
  const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const MODE = API ? 'live' : LOCAL ? 'demo' : 'static';
  const KINDS = {
    ice: { label: 'ICE sighting', icon: '🚨', color: '#ffb020' },
    shooting: { label: 'Shooting', icon: '⚠️', color: '#ff3d5e' },
    stabbing: { label: 'Stabbing', icon: '⚠️', color: '#ff7a3c' }
  };
  const VIOLENT = (k) => k === 'shooting' || k === 'stabbing';
  const MAX_ALERTS_PER_HOUR = 4; // hard cap so a burst of reports can't flood anyone's phone
  const MIN_GAP_MS = 3 * 60 * 1000; // at least 3 minutes between alert notifications; the rest are batched
  const FRESH_MS = 3 * 3600 * 1000; // only alert on reports from the last 3 hours

  /* ---------- small helpers ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, attrs, ...kids) => {
    const e = document.createElement(tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v);
    }
    kids.flat().forEach((c) => c != null && e.append(c.nodeType ? c : document.createTextNode(String(c))));
    return e;
  };
  const store = {
    get: (k, d) => { try { const v = localStorage.getItem('lf-' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: (k, v) => { try { localStorage.setItem('lf-' + k, JSON.stringify(v)); } catch (e) {} }
  };
  const round = (n, d) => Math.round(n * 10 ** d) / 10 ** d;
  const miles = (a, b) => {
    const R = 3958.8, r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  };
  const ago = (ts) => {
    const m = Math.max(0, Math.round((Date.now() - ts) / 60000));
    if (m < 1) return 'just now'; if (m < 60) return m + ' min ago';
    const h = Math.round(m / 60); if (h < 48) return h + (h === 1 ? ' hour ago' : ' hours ago');
    return Math.round(h / 24) + ' days ago';
  };
  const geo = () => window.WA_GEO || {};
  const nearestTown = (p) => {
    let best = null, bd = Infinity;
    for (const [name, [lat, lng]] of Object.entries(geo())) { const d = miles(p, { lat, lng }); if (d < bd) { bd = d; best = name; } }
    return best && bd < 15 ? best : '';
  };
  const getPos = (precise) => new Promise((res, rej) => {
    if (!navigator.geolocation) return rej(new Error('nogeo'));
    navigator.geolocation.getCurrentPosition((p) => res({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }), rej,
      { enableHighAccuracy: !!precise, timeout: 12000, maximumAge: 60000 });
  });
  const uid = () => Math.random().toString(36).slice(2, 10);
  const toast = (title, sub, icon = '🔔') => {
    document.querySelectorAll('.lf-toast').forEach((t) => t.remove());
    const t = el('div', { class: 'lf-toast', role: 'alert' }, el('div', { class: 'lf-dot shooting', text: icon }), el('div', null, el('b', { text: title }), el('span', { text: sub })),
      el('button', { type: 'button', 'aria-label': 'Close', text: '×', onclick: () => t.remove() }));
    document.body.append(t); setTimeout(() => t.remove(), 9000);
  };

  /* ---------- data layer: live (Worker), static (incidents.json + Formspree) or demo (this browser) ---------- */
  const http = async (path, opts = {}) => {
    const r = await fetch(API + path, { ...opts, headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.error || 'http_' + r.status); e.status = r.status; throw e; }
    return j;
  };
  const demo = {
    seed() {
      if (store.get('demo-reports')) return;
      const now = Date.now(), m = 60000;
      store.set('demo-reports', [
        { id: 'd1', kind: 'ice', lat: 47.597, lng: -122.321, town: 'Seattle', note: 'Two unmarked SUVs outside the hardware store on Rainier Ave.', ts: now - 18 * m, verified: false, seen: 3, flags: 0 },
        { id: 'd2', kind: 'shooting', lat: 47.247, lng: -122.44, town: 'Tacoma', note: 'Shots heard near the park, police on scene.', ts: now - 52 * m, verified: true, seen: 9, flags: 0 },
        { id: 'd3', kind: 'stabbing', lat: 47.38, lng: -122.234, town: 'Kent', note: 'Ambulance at the transit center, area taped off.', ts: now - 140 * m, verified: false, seen: 1, flags: 0 },
        { id: 'd4', kind: 'ice', lat: 47.979, lng: -122.202, town: 'Everett', note: 'Agents at the courthouse entrance this morning.', ts: now - 300 * m, verified: true, seen: 12, flags: 0 }
      ]);
    },
    list() { demo.seed(); return store.get('demo-reports', []); },
    save(list) { store.set('demo-reports', list); }
  };
  const Reports = {
    async list() {
      if (MODE === 'live') return (await http('/reports')).reports || [];
      if (MODE === 'demo') return demo.list();
      try { const rows = await (await fetch('incidents.json', { cache: 'no-cache' })).json(); return Array.isArray(rows) ? rows : []; } catch (e) { return []; }
    },
    async create(r) {
      if (MODE === 'live') return http('/reports', { method: 'POST', body: JSON.stringify(r) });
      if (MODE === 'demo') {
        const last = store.get('demo-last-report', 0);
        if (Date.now() - last < 60000) { const e = new Error('slow_down'); e.status = 429; throw e; }
        store.set('demo-last-report', Date.now());
        const list = demo.list(); list.unshift({ ...r, id: 'u' + uid(), ts: Date.now(), verified: false, seen: 0, flags: 0 }); demo.save(list); return { ok: true };
      }
      const fd = new FormData();
      fd.append('_subject', (KINDS[r.kind] || {}).label + ' report: ' + (r.town || 'unknown town'));
      Object.entries(r).forEach(([k, v]) => v != null && fd.append(k, String(v)));
      fd.append('reported_at', new Date().toISOString());
      const res = await fetch(FORM, { method: 'POST', body: fd, headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error('send_failed');
      return { ok: true, queued: true };
    },
    async vote(id, what) {
      const key = 'voted-' + id; if (store.get(key)) return false; store.set(key, what);
      if (MODE === 'live') { await http('/reports/' + encodeURIComponent(id) + '/' + what, { method: 'POST' }); return true; }
      if (MODE === 'demo') { const list = demo.list(); const r = list.find((x) => x.id === id); if (r) r[what === 'seen' ? 'seen' : 'flags']++; demo.save(list); return true; }
      return false;
    }
  };

  const Circle = {
    me: () => store.get('circle', null),
    async create(name, circleName) {
      if (MODE === 'live') { const j = await http('/circles', { method: 'POST', body: JSON.stringify({ name, circle: circleName }) }); store.set('circle', { ...j, name, sharing: false }); return; }
      if (MODE === 'demo') {
        const code = Array.from({ length: 8 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');
        store.set('circle', { code, token: uid(), member: 'me', owner: true, name, circleName: circleName || 'My circle', sharing: false });
        const now = Date.now();
        store.set('demo-members', [
          { id: 'm1', name: 'Mom', lat: 47.6205, lng: -122.3493, ts: now - 4 * 60000, sharing: true },
          { id: 'm2', name: 'Alex', lat: 47.6097, lng: -122.3331, ts: now - 26 * 60000, sharing: true },
          { id: 'm3', name: 'Jordan', lat: null, lng: null, ts: 0, sharing: false }
        ]);
        return;
      }
      throw new Error('no_server');
    },
    async join(code, name) {
      code = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (MODE === 'live') { const j = await http('/circles/' + code + '/join', { method: 'POST', body: JSON.stringify({ name }) }); store.set('circle', { ...j, code, name, sharing: false }); return; }
      if (MODE === 'demo') { await Circle.create(name, 'Joined circle'); const c = Circle.me(); c.code = code; c.owner = false; store.set('circle', c); return; }
      throw new Error('no_server');
    },
    async get() {
      const c = Circle.me(); if (!c) return null;
      if (MODE === 'live') {
        const j = await http('/circles/' + c.code, { headers: { Authorization: 'Bearer ' + c.token } });
        if (j.code && j.code !== c.code) { c.code = j.code; c.owner = j.owner; store.set('circle', c); }
        return j;
      }
      const mems = store.get('demo-members', []).map((m) => m.sharing && m.lat ? { ...m, lat: m.lat + (Math.random() - .5) * .002, lng: m.lng + (Math.random() - .5) * .002 } : m);
      const me = store.get('demo-me', null);
      return { circle: c.circleName, owner: c.owner, members: [{ id: 'me', name: c.name + ' (you)', ...(c.sharing && me ? me : { lat: null, lng: null, ts: 0 }), sharing: c.sharing, me: true }, ...mems] };
    },
    async update(pos) {
      const c = Circle.me(); if (!c || !c.sharing) return;
      const p = { lat: round(pos.lat, 4), lng: round(pos.lng, 4), acc: Math.round(Math.max(pos.acc || 0, 11)) };
      if (MODE === 'live') return http('/circles/' + c.code + '/me', { method: 'PUT', headers: { Authorization: 'Bearer ' + c.token }, body: JSON.stringify(p) });
      store.set('demo-me', { ...p, ts: Date.now() });
    },
    async pause() {
      const c = Circle.me(); if (!c) return; c.sharing = false; store.set('circle', c);
      if (MODE === 'live') await http('/circles/' + c.code + '/me', { method: 'DELETE', headers: { Authorization: 'Bearer ' + c.token } }).catch(() => {});
      store.set('demo-me', null);
    },
    async leave() {
      const c = Circle.me(); if (!c) return;
      if (MODE === 'live') await http('/circles/' + c.code + '/leave', { method: 'POST', headers: { Authorization: 'Bearer ' + c.token } }).catch(() => {});
      store.set('circle', null); store.set('demo-me', null); store.set('demo-members', null);
    },
    async remove(id) {
      const c = Circle.me(); if (!c || !c.owner) return;
      if (MODE === 'live') return http('/circles/' + c.code + '/members/' + encodeURIComponent(id), { method: 'DELETE', headers: { Authorization: 'Bearer ' + c.token } });
      store.set('demo-members', store.get('demo-members', []).filter((m) => m.id !== id));
    },
    async newCode() {
      const c = Circle.me(); if (!c || !c.owner) return;
      if (MODE === 'live') { const j = await http('/circles/' + c.code + '/rotate', { method: 'POST', headers: { Authorization: 'Bearer ' + c.token } }); c.code = j.code; }
      else c.code = Array.from({ length: 8 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');
      store.set('circle', c);
    }
  };

  /* ---------- Leaflet (loaded only when a map screen opens) ---------- */
  let leafletP = null;
  const leaflet = () => leafletP || (leafletP = new Promise((res, rej) => {
    if (window.L && window.L.map) return res(window.L);
    document.head.append(el('link', { rel: 'stylesheet', href: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css', integrity: 'sha384-c6Rcwz4e4CITMbu/NBmnNS8yN2sC3cUElMEMfP3vqqKFp7GOYaaBBCqmaWBjmkjb', crossorigin: 'anonymous' }));
    const s = el('script', { src: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js', integrity: 'sha384-NElt3Op+9NBMCYaef5HxeJmU4Xeard/Lku8ek6hoPTvYkQPh3zLIrJP7KiRocsxO', crossorigin: 'anonymous' });
    s.onload = () => res(window.L); s.onerror = rej; document.head.append(s);
  }));
  const ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

  /* ---------- shell ---------- */
  const ICONS = {
    ice: '<path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7l8-4z"/><path d="M12 9v4M12 16h.01"/>',
    incidents: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    circle: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><path d="M15 14.2c3 0 6 1.6 6 4.8"/>',
    alerts: '<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>'
  };
  const TABS = [['ice', 'ICE', '#ffb020'], ['incidents', 'Incidents', '#ff3d5e'], ['plus'], ['circle', 'Circle', '#8f7dff'], ['alerts', 'Alerts', '#39d98a']];
  const svg = (p) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>';

  document.documentElement.classList.add('lf');
  document.head.append(el('link', { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Sora:wght@600;700&display=swap' }));
  const meta = $('meta[name="theme-color"]'); if (meta) meta.content = '#0a0f1e';

  const top = el('header', { class: 'lf-top' },
    el('div', { class: 'lf-brand' }, el('i'), el('span', { id: 'lf-brand-t', text: 'Washington ICE' })),
    el('span', { class: 'lf-where', id: 'lf-where' }),
    null);
  const nav = el('nav', { class: 'lf-tabs', 'aria-label': 'App screens' });
  TABS.forEach(([id, label, c]) => {
    if (id === 'plus') { const b = el('button', { type: 'button', class: 'lf-plus', 'aria-label': 'Report something', onclick: () => openReport() }); b.innerHTML = svg('<path d="M12 5v14M5 12h14"/>'); nav.append(b); return; }
    const b = el('button', { type: 'button', class: 'lf-tab', 'data-tab': id, style: '--c:' + c, onclick: () => go(id) });
    b.innerHTML = svg(ICONS[id]); b.append(label);
    if (id === 'incidents') b.append(el('span', { class: 'lf-badge', id: 'lf-badge', hidden: true }));
    nav.append(b);
  });
  const scrInc = el('section', { class: 'lf-screen', id: 'lf-incidents', 'aria-label': 'Incidents' });
  const scrCirc = el('section', { class: 'lf-screen', id: 'lf-circle', 'aria-label': 'Circle' });
  const scrAl = el('section', { class: 'lf-screen', id: 'lf-alerts', 'aria-label': 'Alerts' });
  document.body.append(top, scrInc, scrCirc, scrAl, nav);
  // The language picker floats over the page in the old design; here it sits at the top of the ICE screen instead.
  const moveLang = () => { const lg = $('.st-lang'), intro = $('.st-intro'); if (lg && intro && lg.nextElementSibling !== intro) intro.before(lg); return !!lg; };
  if (!moveLang()) setTimeout(moveLang, 1500);

  const TITLES = { ice: 'Washington ICE', incidents: 'Incidents', circle: 'My Circle', alerts: 'Alerts' };
  let current = null;
  const go = (id, keepHash) => {
    if (!TITLES[id]) id = 'ice';
    if (current === id) return;
    current = id;
    document.documentElement.dataset.lf = id;
    nav.querySelectorAll('.lf-tab').forEach((b) => b.dataset.tab === id ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
    $('#lf-brand-t').textContent = TITLES[id];
    if (!keepHash) history.replaceState(null, '', id === 'ice' ? location.pathname + location.search : '#app-' + id);
    window.scrollTo(0, 0);
    requestAnimationFrame(() => { window.dispatchEvent(new Event('scroll')); window.dispatchEvent(new Event('resize')); if (id === 'ice' && window.ScrollTrigger) window.ScrollTrigger.refresh(); }); // lets the story intro and charts redraw after a screen change
    if (id === 'incidents') { renderIncidents(); store.set('inc-seen-at', Date.now()); updateBadge(); }
    if (id === 'circle') renderCircle();
    if (id === 'alerts') renderAlerts();
    if (id !== 'circle') stopCircleTimer();
  };
  // Links to sections of the old page (#towns, #report, the slide-out menu) switch back to the ICE screen first.
  window.addEventListener('hashchange', () => {
    const h = location.hash.slice(1);
    if (h.startsWith('app-')) go(h.slice(4), true);
    else if (h && current !== 'ice') { go('ice', true); const t = document.getElementById(h); if (t) setTimeout(() => t.scrollIntoView(), 50); }
  });
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    if (a && current !== 'ice' && !a.closest('.lf-screen') && document.getElementById(a.getAttribute('href').slice(1))) go('ice', true);
  }, true);

  /* ---------- Incidents screen ---------- */
  let reports = [], records = [], incMap = null, incLayer = null, filter = 'all', myPos = store.get('last-pos', null);
  /* Records: police shootings and stabbings (crime.json, refreshed daily) and the site's ICE reports (data.json),
     so the tab is not empty when there are no fresh community reports. Shown only in the list and map, never alerted on. */
  const RECORD_DAYS = 60;
  /* Social media links on confirmed ICE reports only (two-source rule: a post alone never puts a report on the site).
     data.json rows may carry social: [{ url }] or [{ platform, url }]; the platform name is taken from the address. */
  const PLATFORMS = [[/(^|\.)instagram\.com$/, 'Instagram'], [/(^|\.)(x|twitter)\.com$/, 'X'], [/(^|\.)reddit\.com$/, 'Reddit'],
    [/(^|\.)facebook\.com$/, 'Facebook'], [/(^|\.)tiktok\.com$/, 'TikTok'], [/(^|\.)threads\.(net|com)$/, 'Threads'], [/(^|\.)bsky\.app$/, 'Bluesky'], [/(^|\.)youtube\.com$|^youtu\.be$/, 'YouTube']];
  const platformOf = (u) => { try { const h = new URL(u).hostname; if (!/^https:/.test(u)) return ''; const m = PLATFORMS.find(([re]) => re.test(h)); return m ? m[1] : ''; } catch (e) { return ''; } };
  const socialLinks = (x) => (Array.isArray(x.social) ? x.social : []).map((v) => (typeof v === 'string' ? v : v && v.url)).filter(Boolean)
    .map((u) => ({ url: u, name: platformOf(u) })).filter((v) => v.name).slice(0, 6);
  const loadRecords = async () => {
    const cut = new Date(Date.now() - RECORD_DAYS * 864e5).toISOString().slice(0, 10);
    const get = (u) => fetch(u, { cache: 'no-cache' }).then((r) => r.json()).catch(() => null);
    const [crime, ice] = await Promise.all([get('crime.json'), get('data.json')]);
    const out = [], srcName = {};
    ((crime && crime.sources) || []).forEach((x) => { srcName[x.id] = x.name; });
    ((crime && crime.items) || []).forEach((x, i) => {
      if (!x.d || x.d < cut || x.lat == null) return;
      out.push({ id: 'rec-c' + i, rec: true, kind: x.t === 'stabbing' ? 'stabbing' : 'shooting', what: x.what, lat: x.lat, lng: x.lon, town: x.city,
        note: x.where + (srcName[x.src] ? '. Source: ' + srcName[x.src] + '.' : ''), ts: Date.parse(x.d + 'T12:00:00'), verified: true, chip: 'Police record' });
    });
    const rows = ice ? (Array.isArray(ice) ? ice : ice.incidents || []) : [];
    rows.forEach((x, i) => {
      if (!x.date || String(x.date) < cut) return;
      const p = geo()[x.town];
      out.push({ id: 'rec-i' + i, rec: true, kind: 'ice', what: x.title || 'ICE report', lat: p ? p[0] : null, lng: p ? p[1] : null, town: x.town,
        note: [x.place, x.source_kind].filter(Boolean).join('. '), url: x.url, social: x.evidence ? socialLinks(x) : [], ts: Date.parse(x.date + 'T12:00:00'), verified: !!x.evidence, chip: x.evidence ? 'Backed by proof' : 'Unconfirmed' });
    });
    return out;
  };
  let place = null, radius = 3, placeLayer = null, fitKey = '', recLoaded = MODE === 'demo'; // place: { lat, lng, label } picked from the places menu or typed address
  const near = (r) => !place || (r.lat != null && miles(place, r) <= radius);
  const visible = () => reports.concat(records).filter((r) => (filter === 'all' || r.kind === filter) && (r.flags || 0) < 3 && near(r)).sort((a, b) => b.ts - a.ts);
  const GEO_BOX = '&countrycodes=us&viewbox=-124.85,49.05,-116.9,45.5&bounded=1';
  const geocode = (q) => fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1' + GEO_BOX + '&q=' + encodeURIComponent(q), { referrerPolicy: 'no-referrer' })
    .then((r) => r.json()).then((a) => (a && a[0] ? { lat: +a[0].lat, lng: +a[0].lon } : null));
  const setPlace = (p, msg) => { place = p; $('#lf-where-msg').textContent = msg || ''; renderIncidents(); };
  const whereBox = () => {
    const sel = el('select', { class: 'lf-input', id: 'lf-place', 'aria-label': 'Place' },
      el('option', { value: '', text: 'Everywhere' }), el('option', { value: '@me', text: 'Near me' }));
    const fillTowns = () => { if (sel.options.length > 2) return; Object.keys(geo()).sort().forEach((t) => sel.append(el('option', { value: t, text: t }))); };
    fillTowns(); sel.addEventListener('focus', fillTowns); sel.addEventListener('pointerdown', fillTowns);
    const rad = el('select', { class: 'lf-input', 'aria-label': 'Distance' }, ...[1, 3, 5, 10, 25].map((n) => el('option', { value: n, text: 'within ' + n + ' mi', selected: n === radius })));
    rad.addEventListener('change', () => { radius = +rad.value; renderIncidents(); });
    sel.addEventListener('change', async () => {
      addr.value = '';
      const v = sel.value;
      if (!v) return setPlace(null);
      if (v === '@me') {
        $('#lf-where-msg').textContent = 'Finding you...';
        try { const p = await getPos(false); myPos = { lat: round(p.lat, 3), lng: round(p.lng, 3) }; store.set('last-pos', myPos); setPlace({ ...myPos, label: 'you' }); }
        catch (e) { sel.value = ''; setPlace(null, 'Could not get your location. Type an address instead.'); }
        return;
      }
      const g = geo()[v]; if (g) setPlace({ lat: g[0], lng: g[1], label: v });
    });
    const addr = el('input', { class: 'lf-input', type: 'search', id: 'lf-addr', placeholder: 'Type an address or place', autocomplete: 'street-address', 'aria-label': 'Address' });
    const form = el('form', { class: 'lf-where-addr', onsubmit: async (e) => {
      e.preventDefault();
      const q = addr.value.trim(); if (!q) return;
      $('#lf-where-msg').textContent = 'Looking up the address...';
      const p = await geocode(/\b(wa|washington)\b/i.test(q) ? q : q + ', Washington').catch(() => null);
      if (!p) return setPlace(place, 'Could not find that address in Washington. Try adding the town.');
      sel.value = ''; setPlace({ lat: round(p.lat, 4), lng: round(p.lng, 4), label: q });
    } }, addr, el('button', { type: 'submit', class: 'lf-btn small', text: 'Search' }));
    return el('div', { class: 'lf-where', role: 'search', 'aria-label': 'Search by place' },
      el('div', { class: 'lf-where-row' }, sel, rad), form, el('p', { class: 'lf-note', id: 'lf-where-msg', 'aria-live': 'polite' }));
  };
  scrInc.append(el('div', { class: 'lf-inc' },
    el('div', { id: 'lf-inc-map', role: 'region', 'aria-label': 'Map of recent incidents' }),
    el('div', { class: 'lf-inc-panel' },
      el('div', { class: 'lf-911' }, el('div', null, el('b', { text: 'Emergency happening now?' }), el('span', { text: 'This app does not contact police or medics. Call first, report after.' })), el('a', { href: 'tel:911', text: 'Call 911' })),
      whereBox(),
      el('div', { class: 'lf-filters', role: 'group', 'aria-label': 'Show' },
        ...[['all', 'All'], ['shooting', 'Shootings'], ['stabbing', 'Stabbings'], ['ice', 'ICE']].map(([k, l]) => el('button', { type: 'button', 'data-f': k, 'aria-pressed': String(k === 'all'), text: l, onclick: (e) => {
          filter = k; scrInc.querySelectorAll('.lf-filters button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.f === k))); renderIncidents();
        } }))),
      el('p', { class: 'lf-note', id: 'lf-inc-note' }),
      el('ol', { class: 'lf-feed', id: 'lf-feed', 'aria-live': 'polite' }))));
  const REC_NOTE = ' Also shows the last ' + RECORD_DAYS + ' days of police shootings and stabbings (Seattle and Tacoma only) and this site\'s ICE reports, marked with where they came from.';
  const NOTE = {
    live: 'Community reports appear right away and say Unverified until they are checked. Reports with 3 or more "not true" votes are hidden. Locations are rounded to about one block.',
    static: 'Shows reports after the site has checked them. New reports go to a review inbox first, so they do not show here right away.',
    demo: 'Demo mode: these reports are made up and saved only in this browser.'
  };
  const renderIncidents = async () => {
    $('#lf-inc-note').textContent = NOTE[MODE] + (MODE === 'demo' ? '' : REC_NOTE);
    const feed = $('#lf-feed'); feed.replaceChildren();
    const rows = visible();
    const from = place || myPos;
    if (place) $('#lf-where-msg').textContent = rows.length + (rows.length === 1 ? ' result' : ' results') + ' within ' + radius + ' mi of ' + place.label + ', last ' + RECORD_DAYS + ' days.';
    if (!rows.length) feed.append(el('li', { class: 'lf-empty', text: !recLoaded ? 'Loading reports...' : filter === 'stabbing' ? 'No stabbings in the last ' + RECORD_DAYS + ' days. Seattle police data does not mark stabbings, so only Tacoma ones show.' : 'Nothing in the last ' + RECORD_DAYS + ' days.' }));
    rows.slice(0, 60).forEach((r) => {
      const k = KINDS[r.kind] || KINDS.ice;
      const dist = from && r.lat ? miles(from, r) : null;
      const li = el('li', { class: 'lf-item ' + r.kind, tabindex: '0', onclick: (e) => { if (!e.target.closest('button,a') && incMap && r.lat) incMap.setView([r.lat, r.lng], 14); } },
        el('div', { class: 'lf-dot ' + r.kind, text: k.icon }),
        el('div', null,
          el('h3', null, (r.what || k.label) + (r.town ? ' · ' + r.town : ''), el('span', { class: 'lf-chip ' + (r.verified ? 'ok' : 'unv'), text: r.chip || (r.verified ? 'Confirmed' : 'Unverified') })),
          el('div', { class: 'meta', text: [r.rec ? new Date(r.ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : ago(r.ts), dist != null ? dist.toFixed(1) + ' mi away' : '', r.seen ? r.seen + ' saw it too' : ''].filter(Boolean).join(' · ') })),
        r.note ? el('p', { text: r.note }) : null,
        r.url && /^https:\/\//.test(r.url) ? el('p', null, el('a', { href: r.url, target: '_blank', rel: 'noopener', text: 'Read the source' })) : null,
        r.social && r.social.length ? el('p', { class: 'lf-social' }, 'Also posted on ', ...r.social.filter((v) => /^https:\/\//.test(v.url)).flatMap((v, i) => [i ? ', ' : '', el('a', { href: v.url, target: '_blank', rel: 'noopener nofollow', text: v.name })])) : null,
        VIOLENT(r.kind) && !r.rec ? el('div', { class: 'call' }, 'Emergency? ', el('a', { href: 'tel:911', text: 'Call 911' }), '. Stay away from the area.') : null,
        MODE !== 'static' && !r.rec ? el('div', { class: 'acts' },
          el('button', { type: 'button', class: 'lf-btn ghost small', text: 'I saw this too', disabled: !!store.get('voted-' + r.id), onclick: async (e) => { if (await Reports.vote(r.id, 'seen').catch(() => false)) { e.target.disabled = true; refresh(); } } }),
          el('button', { type: 'button', class: 'lf-btn ghost small', text: 'Not true', disabled: !!store.get('voted-' + r.id), onclick: async (e) => { if (await Reports.vote(r.id, 'flag').catch(() => false)) { e.target.disabled = true; refresh(); } } })) : null);
      feed.append(li);
    });
    try {
      const L = await leaflet();
      if (!incMap) {
        incMap = L.map('lf-inc-map', { zoomControl: false, attributionControl: true }).setView([47.45, -122.3], 9);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: ATTR, maxZoom: 19 }).addTo(incMap);
        L.control.zoom({ position: 'topright' }).addTo(incMap);
        incLayer = L.layerGroup().addTo(incMap);
      }
      setTimeout(() => incMap.invalidateSize(), 60);
      incLayer.clearLayers();
      if (placeLayer) { placeLayer.remove(); placeLayer = null; }
      if (!place) fitKey = '';
      if (place) {
        placeLayer = L.circle([place.lat, place.lng], { radius: radius * 1609.34, color: '#7aa7ff', weight: 2, fillOpacity: .06 }).addTo(incMap);
        const key = [place.lat, place.lng, radius].join();
        if (key !== fitKey) { fitKey = key; incMap.fitBounds(placeLayer.getBounds(), { padding: [10, 10] }); }
      }
      rows.forEach((r) => {
        if (!r.lat) return;
        const k = KINDS[r.kind] || KINDS.ice;
        const icon = L.divIcon({ className: '', html: '<div class="lf-mk' + (r.verified ? '' : ' unv') + '" style="color:' + k.color + '"></div>', iconSize: [18, 18] });
        const pop = el('div', null, el('b', { text: (r.what || k.label) + (r.town ? ', ' + r.town : '') }), el('br'), (r.chip || (r.verified ? 'Confirmed' : 'Unverified')) + ' · ' + (r.rec ? new Date(r.ts).toLocaleDateString() : ago(r.ts)));
        L.marker([r.lat, r.lng], { icon, title: k.label }).bindPopup(pop).addTo(incLayer);
      });
    } catch (e) { $('#lf-inc-map').textContent = 'The map could not load. The list below still works.'; }
  };
  const updateBadge = () => {
    const since = store.get('inc-seen-at', 0), n = reports.filter((r) => r.ts > since && VIOLENT(r.kind) && Date.now() - r.ts < FRESH_MS).length;
    const b = $('#lf-badge'); if (!b) return; b.hidden = !n || current === 'incidents'; b.textContent = n > 9 ? '9+' : String(n);
  };

  /* ---------- Report sheet ---------- */
  const dlg = el('dialog', { class: 'lf-dlg', 'aria-labelledby': 'lf-rep-h' });
  const repForm = el('form', { method: 'dialog', novalidate: true });
  let repPos = null;
  repForm.append(
    el('h2', { id: 'lf-rep-h', text: 'Report what you see' }),
    el('div', { class: 'lf-911' }, el('div', null, el('b', { text: 'Someone hurt or in danger?' }), el('span', { text: 'Call 911 first. This report does not reach police.' })), el('a', { href: 'tel:911', text: 'Call 911' })),
    el('div', { class: 'lf-kinds', role: 'radiogroup', 'aria-label': 'What happened' },
      ...Object.entries(KINDS).map(([k, v], i) => el('label', null, el('input', { type: 'radio', name: 'kind', value: k, checked: i === 0 }), el('span', null, el('i', { text: v.icon }), v.label)))),
    el('label', { class: 'lf-note', for: 'lf-rep-town', text: 'Town or nearby place' }),
    el('input', { class: 'lf-input', id: 'lf-rep-town', name: 'town', list: 'lf-towns', maxlength: '60', placeholder: 'e.g. Tacoma, near 38th St', autocomplete: 'off' }),
    el('datalist', { id: 'lf-towns' }),
    el('div', { class: 'lf-row' }, el('button', { type: 'button', class: 'lf-btn ghost small', id: 'lf-rep-loc', text: '📍 Add my location (rounded)' }), el('span', { class: 'lf-note', id: 'lf-rep-locnote' })),
    el('label', { class: 'lf-note', for: 'lf-rep-note', text: 'What did you see? Do not include names, faces or plate numbers of bystanders.' }),
    el('textarea', { class: 'lf-input', id: 'lf-rep-note', name: 'note', maxlength: '280', rows: '3', placeholder: 'Short description' }),
    el('input', { type: 'text', name: 'website', tabindex: '-1', autocomplete: 'off', style: 'position:absolute;left:-9999px', 'aria-hidden': 'true' }),
    el('p', { class: 'lf-note', id: 'lf-rep-policy' }),
    el('p', { class: 'lf-status', id: 'lf-rep-status', role: 'status' }),
    el('div', { class: 'lf-row' }, el('button', { type: 'submit', class: 'lf-btn', id: 'lf-rep-send', style: '--lf-accent:#ff3d5e;color:#fff', text: 'Send report' }), el('button', { type: 'button', class: 'lf-btn ghost', text: 'Cancel', onclick: () => dlg.close() })));
  dlg.append(repForm); document.body.append(dlg);
  const openReport = () => {
    const dl = $('#lf-towns'); if (!dl.children.length) Object.keys(geo()).sort().forEach((t) => dl.append(el('option', { value: t })));
    $('#lf-rep-policy').textContent = MODE === 'static'
      ? 'Your report goes to a review inbox and shows up after a quick check. Your location is rounded to about one block.'
      : 'Your report shows right away marked Unverified. Your location is rounded to about one block. One report every few minutes per person.';
    $('#lf-rep-status').textContent = ''; $('#lf-rep-status').className = 'lf-status';
    dlg.showModal();
  };
  $('#lf-rep-loc', repForm).addEventListener('click', async () => {
    $('#lf-rep-locnote', repForm).textContent = 'Finding you...';
    try {
      const p = await getPos(true); repPos = { lat: round(p.lat, 3), lng: round(p.lng, 3) }; myPos = repPos; store.set('last-pos', myPos);
      const t = nearestTown(repPos); if (t && !$('#lf-rep-town').value) $('#lf-rep-town').value = t;
      $('#lf-rep-locnote', repForm).textContent = 'Added, rounded to about one block' + (t ? ' near ' + t : '') + '.';
    } catch (e) { $('#lf-rep-locnote', repForm).textContent = 'Location is off or blocked. Type the town instead.'; }
  });
  repForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(repForm), st = $('#lf-rep-status');
    if (fd.get('website')) return dlg.close();
    const town = String(fd.get('town') || '').trim();
    let pos = repPos;
    if (!pos && geo()[town]) { const [lat, lng] = geo()[town]; pos = { lat: round(lat, 3), lng: round(lng, 3) }; }
    if (!town && !pos) { st.textContent = 'Add a town or your location so people know where.'; st.className = 'lf-status bad'; return; }
    const btn = $('#lf-rep-send'); btn.disabled = true; st.textContent = 'Sending...'; st.className = 'lf-status';
    try {
      const out = await Reports.create({ kind: fd.get('kind'), town: town.slice(0, 60), note: String(fd.get('note') || '').trim().slice(0, 280), lat: pos ? pos.lat : null, lng: pos ? pos.lng : null, website: '' });
      st.textContent = out.queued ? 'Sent. It will show after a quick check.' : 'Posted as Unverified. Thank you.'; st.className = 'lf-status ok';
      repForm.reset(); repPos = null; $('#lf-rep-locnote', repForm).textContent = '';
      await refresh(); setTimeout(() => { dlg.close(); go('incidents'); }, 1200);
    } catch (err) {
      st.textContent = err.status === 429 ? 'You just sent a report. Wait a few minutes before sending another.' : 'Could not send. Check your connection and try again.'; st.className = 'lf-status bad';
    } finally { btn.disabled = false; }
  });

  /* ---------- Circle screen ---------- */
  let circMap = null, circLayer = null, circTimer = null, watchId = null, lastSent = 0;
  const COLORS = ['#8f7dff', '#2fe3c3', '#ff7ab6', '#ffb020', '#4cc3ff', '#9be15d'];
  const initials = (n) => n.replace(/\(you\)/, '').trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || '?';
  const stopCircleTimer = () => { clearInterval(circTimer); circTimer = null; };
  const startSharing = () => {
    if (!navigator.geolocation || watchId != null) return;
    watchId = navigator.geolocation.watchPosition((p) => {
      if (Date.now() - lastSent < 60000) return; // send at most once a minute
      lastSent = Date.now(); Circle.update({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }).catch(() => {});
    }, () => {}, { enableHighAccuracy: true, maximumAge: 30000, timeout: 20000 });
  };
  const stopSharing = () => { if (watchId != null) navigator.geolocation.clearWatch(watchId); watchId = null; lastSent = 0; };
  if ((Circle.me() || {}).sharing) startSharing();

  scrCirc.append(el('div', { class: 'lf-circ' }, el('div', { id: 'lf-circ-map', role: 'region', 'aria-label': 'Map of your circle' }), el('div', { class: 'lf-sheet', id: 'lf-sheet' })));
  const renderCircle = async () => {
    const sheet = $('#lf-sheet'), c = Circle.me();
    try {
      const L = await leaflet();
      if (!circMap) {
        circMap = L.map('lf-circ-map', { zoomControl: false }).setView([47.61, -122.33], 11);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: ATTR, maxZoom: 19 }).addTo(circMap);
        circLayer = L.layerGroup().addTo(circMap);
      }
      setTimeout(() => circMap.invalidateSize(), 60);
    } catch (e) {}
    if (!c) return renderCircleOnboarding(sheet);
    const draw = async (fit) => {
      let data; try { data = await Circle.get(); } catch (e) {
        if (e.status === 401 || e.status === 404) { store.set('circle', null); stopSharing(); return renderCircle(); }
        return;
      }
      if (!data) return;
      const me = Circle.me();
      sheet.replaceChildren(
        el('h2', { text: data.circle || 'My circle' }),
        el('p', { class: 'lf-note', text: 'Only people in this circle can see each other. Locations update about once a minute while the app is open, and are deleted 12 hours after the last update.' }),
        el('div', { class: 'lf-share' }, el('div', null, el('b', { text: me.sharing ? 'Sharing my location' : 'Location sharing is off' }), el('span', { text: me.sharing ? 'Your circle sees where you are while this app is open.' : 'Your circle sees your name only.' })),
          el('input', { type: 'checkbox', class: 'lf-switch', role: 'switch', 'aria-label': 'Share my location with this circle', checked: !!me.sharing, onchange: async (e) => {
            if (e.target.checked) {
              try { const p = await getPos(true); const cc = Circle.me(); cc.sharing = true; store.set('circle', cc); await Circle.update(p); startSharing(); } catch (err) { e.target.checked = false; toast('Location is off', 'Allow location for this site in your browser settings to share it.', '📍'); }
            } else { await Circle.pause(); stopSharing(); }
            draw();
          } })));
      const list = el('ul', { class: 'lf-members' });
      const pts = [];
      circLayer && circLayer.clearLayers();
      data.members.forEach((m, i) => {
        const col = COLORS[i % COLORS.length];
        const has = m.sharing && m.lat != null;
        list.append(el('li', { class: 'lf-member', onclick: (e) => { if (has && circMap && !e.target.closest('button')) circMap.setView([m.lat, m.lng], 15); } },
          el('div', { class: 'lf-av', style: 'background:' + col, text: initials(m.name) }),
          el('div', null, el('b', { text: m.name }), el('span', { text: has ? 'Updated ' + ago(m.ts) : m.sharing ? 'Waiting for location' : 'Not sharing location' })),
          data.owner && !m.me ? el('button', { type: 'button', class: 'x', text: 'Remove', onclick: async () => { if (confirm('Remove ' + m.name + ' from this circle?')) { await Circle.remove(m.id).catch(() => {}); draw(); } } }) : el('span')));
        if (has && circLayer && window.L) {
          const icon = L.divIcon({ className: '', html: '<div class="lf-pin" style="background:' + col + '"><b>' + initials(m.name).replace(/[<>&]/g, '') + '</b></div>', iconSize: [40, 40], iconAnchor: [4, 40] });
          L.marker([m.lat, m.lng], { icon, title: m.name }).addTo(circLayer);
          if (m.acc) L.circle([m.lat, m.lng], { radius: m.acc, color: col, weight: 1, fillOpacity: .08 }).addTo(circLayer);
          pts.push([m.lat, m.lng]);
        }
      });
      if (fit && pts.length && circMap) circMap.invalidateSize(), circMap.fitBounds(pts, { padding: [60, 60], maxZoom: 15 });
      const shareText = 'Join my circle on WA Watch: open ' + location.origin + location.pathname + '#app-circle and enter code ' + me.code;
      sheet.append(list,
        el('div', { class: 'lf-block', style: 'background:transparent' },
          el('div', { class: 'lf-note', text: 'Invite code. Share it only with people you trust: anyone with it can join until you make a new one.' }),
          el('div', { class: 'lf-row', style: 'justify-content:space-between' }, el('span', { class: 'lf-code', text: me.code }),
            el('div', { class: 'lf-row' },
              el('button', { type: 'button', class: 'lf-btn small', style: '--lf-accent:#8f7dff;color:#fff', text: 'Invite', onclick: () => navigator.share ? navigator.share({ text: shareText }).catch(() => {}) : navigator.clipboard.writeText(shareText).then(() => toast('Invite copied', 'Paste it in a text to the person you want to add.', '💜')) }),
              data.owner ? el('button', { type: 'button', class: 'lf-btn ghost small', text: 'New code', onclick: async () => { await Circle.newCode().catch(() => {}); draw(); } }) : null))),
        el('button', { type: 'button', class: 'lf-btn ghost small', text: 'Leave circle and delete my data', onclick: async () => { if (confirm('Leave this circle? Your name and location are deleted from it.')) { stopSharing(); await Circle.leave(); circLayer && circLayer.clearLayers(); renderCircle(); } } }));
    };
    await draw(true);
    stopCircleTimer(); circTimer = setInterval(() => current === 'circle' && draw(false), 30000);
  };
  const renderCircleOnboarding = (sheet) => {
    circLayer && circLayer.clearLayers();
    if (MODE === 'static') {
      sheet.replaceChildren(el('h2', { text: 'Circles are coming' }),
        el('p', { class: 'lf-note', text: 'Sharing your location with family and friends needs the site\'s server, which is not switched on yet. Until then you can send your location once by text.' }),
        el('button', { type: 'button', class: 'lf-btn', style: '--lf-accent:#8f7dff;color:#fff;margin-top:12px', text: 'Text my location once', onclick: async () => {
          try { const p = await getPos(true); const link = 'https://maps.google.com/?q=' + round(p.lat, 5) + ',' + round(p.lng, 5); location.href = 'sms:?&body=' + encodeURIComponent('Here is where I am: ' + link); } catch (e) { toast('Location is off', 'Allow location for this site to send it.', '📍'); }
        } }));
      return;
    }
    const name = el('input', { class: 'lf-input', maxlength: '24', placeholder: 'Your first name or nickname', autocomplete: 'given-name', 'aria-label': 'Your name' });
    const cname = el('input', { class: 'lf-input', maxlength: '30', placeholder: 'Circle name, e.g. Family', 'aria-label': 'Circle name' });
    const code = el('input', { class: 'lf-input', maxlength: '10', placeholder: 'Invite code', 'aria-label': 'Invite code', style: 'text-transform:uppercase;letter-spacing:.15em' });
    const st = el('p', { class: 'lf-status', role: 'status' });
    const need = () => { if (!name.value.trim()) { st.textContent = 'Add your name first.'; st.className = 'lf-status bad'; name.focus(); return false; } return true; };
    sheet.replaceChildren(el('div', { class: 'lf-onb' },
      el('h2', { text: 'Keep your people close' }),
      el('ul', null, el('li', { text: 'Make a private circle and invite family or friends with a code.' }), el('li', { text: 'Location sharing is off until you turn it on, and you can pause or leave any time.' }),
        el('li', { text: 'Only your circle sees your location. It is never shown on the public map.' }), el('li', { text: 'Locations are deleted 12 hours after the last update.' })),
      name,
      el('div', { class: 'lf-row' }, cname, el('button', { type: 'button', class: 'lf-btn', style: '--lf-accent:#8f7dff;color:#fff', text: 'Create a circle', onclick: async () => { if (!need()) return; try { await Circle.create(name.value.trim(), cname.value.trim()); renderCircle(); } catch (e) { st.textContent = 'Could not create the circle. Try again.'; st.className = 'lf-status bad'; } } })),
      el('div', { class: 'lf-row' }, code, el('button', { type: 'button', class: 'lf-btn ghost', text: 'Join', onclick: async () => { if (!need()) return; try { await Circle.join(code.value, name.value.trim()); renderCircle(); } catch (e) { st.textContent = e.status === 404 ? 'That code did not work. Ask for a new one.' : 'Could not join. Try again.'; st.className = 'lf-status bad'; } } })),
      st));
    const hash = new URLSearchParams(location.hash.split('?')[1] || ''); if (hash.get('code')) code.value = hash.get('code');
  };

  /* ---------- Alerts ---------- */
  const DEF = { on: false, radius: 3, kinds: { ice: true, shooting: true, stabbing: true }, unverified: false, area: null, areaLabel: '' };
  const prefs = () => ({ ...DEF, ...store.get('alerts', {}) });
  const setPrefs = (p) => { store.set('alerts', p); tellSW(p); };
  const tellSW = (p) => {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.ready.then(async (r) => {
      if (r.active) r.active.postMessage({ type: 'safety-prefs', prefs: { ...p, api: API, mode: MODE } });
      if (p.on && r.periodicSync) { try { await r.periodicSync.register('check-reports', { minInterval: 60 * 60 * 1000 }); } catch (e) {} }
    }).catch(() => {});
  };
  const notifyLog = () => store.get('notify-log', []).filter((t) => Date.now() - t < 3600000);
  const fire = async (title, body, tag) => {
    const log = notifyLog();
    if (log.length >= MAX_ALERTS_PER_HOUR || (log.length && Date.now() - log[log.length - 1] < MIN_GAP_MS)) return false;
    store.set('notify-log', [...log, Date.now()]);
    toast(title, body, '🔔');
    if ('Notification' in window && Notification.permission === 'granted') {
      try { const r = await navigator.serviceWorker.ready; await r.showNotification(title, { body, icon: 'icon-192.png', badge: 'icon-192.png', tag, data: { url: './#app-incidents' } }); }
      catch (e) { try { new Notification(title, { body, icon: 'icon-192.png' }); } catch (er) {} }
    }
    return true;
  };
  const checkAlerts = async (list) => {
    const p = prefs();
    const seen = new Set(store.get('alert-seen', null) || []);
    const first = store.get('alert-seen', null) === null;
    store.set('alert-seen', list.map((r) => r.id).slice(0, 400));
    if (first || !p.on || !p.area) return;
    const hits = list.filter((r) => !seen.has(r.id) && r.lat != null && Date.now() - r.ts < FRESH_MS && p.kinds[r.kind] && (r.verified || p.unverified) && (r.flags || 0) < 3 && miles(p.area, r) <= p.radius);
    if (!hits.length) return;
    const hist = store.get('alert-hist', []);
    hits.forEach((r) => hist.unshift({ id: r.id, kind: r.kind, town: r.town, ts: r.ts, verified: r.verified, d: round(miles(p.area, r), 1) }));
    store.set('alert-hist', hist.slice(0, 30));
    const r = hits[0], k = KINDS[r.kind];
    const title = hits.length === 1 ? k.label + ' reported ' + round(miles(p.area, r), 1) + ' mi away' : hits.length + ' new reports near you';
    const body = hits.length === 1 ? [(r.town || ''), r.verified ? 'Confirmed' : 'Unverified', VIOLENT(r.kind) ? 'Avoid the area. Emergency? Call 911.' : ''].filter(Boolean).join(' · ') : hits.map((h) => KINDS[h.kind].label + (h.town ? ' in ' + h.town : '')).slice(0, 3).join(', ');
    await fire(title, body, 'lf-near');
    if (current === 'alerts') renderAlerts();
  };

  scrAl.append(el('div', { class: 'lf-al', id: 'lf-al' }));
  const renderAlerts = () => {
    const p = prefs(), box = $('#lf-al');
    const perm = 'Notification' in window ? Notification.permission : 'unsupported';
    const save = (patch) => { setPrefs({ ...prefs(), ...patch }); renderAlerts(); };
    const setArea = async () => {
      try { const pos = await getPos(false); const area = { lat: round(pos.lat, 2), lng: round(pos.lng, 2) }; myPos = area; store.set('last-pos', area); save({ area, areaLabel: nearestTown(area) || 'My area' }); }
      catch (e) { toast('Location is off', 'Pick a town below instead.', '📍'); }
    };
    const townSel = el('select', { class: 'lf-input', 'aria-label': 'Or pick a town', onchange: (e) => { const g = geo()[e.target.value]; if (g) save({ area: { lat: round(g[0], 2), lng: round(g[1], 2) }, areaLabel: e.target.value }); } },
      el('option', { value: '', text: 'Or pick a town' }), ...Object.keys(geo()).sort().map((t) => el('option', { value: t, text: t, selected: t === p.areaLabel })));
    box.replaceChildren(
      el('div', { class: 'lf-al-hero' },
        el('div', { class: 'big' }, el('h2', { text: p.on ? 'Alerts are on' : 'Get alerts near you' }),
          el('input', { type: 'checkbox', class: 'lf-switch', role: 'switch', 'aria-label': 'Alerts', checked: p.on, onchange: async (e) => {
            if (e.target.checked) {
              if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission();
              if (!p.area) await setArea();
              save({ on: true });
            } else save({ on: false });
          } })),
        el('p', { class: 'lf-note', style: 'color:#b9d8cb', text: p.area ? 'Watching ' + p.radius + ' miles around ' + (p.areaLabel || 'your area') + '.' : 'Choose your area to start.' }),
        perm === 'denied' ? el('p', { class: 'lf-note', style: 'color:#ffc85a', text: 'Phone notifications are blocked for this site, so alerts only show inside the app. Allow notifications in your browser settings to get them on your lock screen.' }) : null),
      el('div', { class: 'lf-block' }, el('h3', { text: 'How far' }),
        el('div', { class: 'lf-radius', role: 'group', 'aria-label': 'Alert distance' }, ...[1, 3, 5, 10].map((r) => el('button', { type: 'button', 'aria-pressed': String(p.radius === r), onclick: () => save({ radius: r }) }, String(r), el('small', { text: r === 1 ? 'mile' : 'miles' }))))),
      el('div', { class: 'lf-block' }, el('h3', { text: 'Where' }),
        el('div', { class: 'lf-row' }, el('button', { type: 'button', class: 'lf-btn small', style: '--lf-accent:#39d98a', text: '📍 Use where I am now', onclick: setArea }), el('span', { class: 'lf-note', text: p.areaLabel ? 'Now: ' + p.areaLabel : '' })),
        townSel,
        el('p', { class: 'lf-note', text: 'Your area is rounded to about half a mile and stays on this phone. Matching happens here, not on a server.' })),
      el('div', { class: 'lf-block' }, el('h3', { text: 'What to alert me about' }),
        ...Object.entries(KINDS).map(([k, v]) => el('label', { class: 'lf-toggle' }, el('div', null, el('b', { text: v.icon + ' ' + v.label })),
          el('input', { type: 'checkbox', class: 'lf-switch', role: 'switch', checked: !!p.kinds[k], onchange: (e) => save({ kinds: { ...p.kinds, [k]: e.target.checked } }) }))),
        el('label', { class: 'lf-toggle' }, el('div', null, el('b', { text: 'Include unverified reports' }), el('span', { text: 'Faster, but some may turn out to be wrong.' })),
          el('input', { type: 'checkbox', class: 'lf-switch', role: 'switch', checked: !!p.unverified, onchange: (e) => save({ unverified: e.target.checked }) })),
        el('p', { class: 'lf-note', text: 'To stop alert floods you get at most ' + MAX_ALERTS_PER_HOUR + ' alerts an hour, at least 3 minutes apart. Extra reports are grouped into one alert or shown in the Incidents tab.' })),
      el('div', { class: 'lf-block' }, el('h3', { text: 'Recent alerts' }), (() => {
        const h = store.get('alert-hist', []);
        if (!h.length) return el('p', { class: 'lf-note', text: 'Nothing yet.' });
        return el('ul', { class: 'lf-hist' }, ...h.slice(0, 12).map((x) => el('li', null, (KINDS[x.kind] || KINDS.ice).label + (x.town ? ' in ' + x.town : '') + ' · ' + x.d + ' mi', el('span', { text: ago(x.ts) + ' · ' + (x.verified ? 'Confirmed' : 'Unverified') }))));
      })()),
      MODE === 'demo' ? el('button', { type: 'button', class: 'lf-btn ghost', text: 'Demo: simulate a new report near my area', onclick: () => {
        const a = prefs().area || { lat: 47.6, lng: -122.33 };
        const list = demo.list(); list.unshift({ id: 's' + uid(), kind: 'shooting', lat: round(a.lat + .008, 3), lng: round(a.lng - .006, 3), town: nearestTown(a) || 'Nearby', note: 'Simulated report for the demo.', ts: Date.now(), verified: true, seen: 0, flags: 0 });
        demo.save(list); store.set('notify-log', []); refresh();
      } }) : null);
  };

  /* ---------- refresh loop ---------- */
  const refresh = async () => {
    if (MODE !== 'demo') { records = await loadRecords().catch(() => records); recLoaded = true; if (current === 'incidents') renderIncidents(); }
    try { reports = await Reports.list(); } catch (e) { reports = []; }
    if (current === 'incidents') renderIncidents();
    updateBadge();
    checkAlerts(reports);
  };
  const h = location.hash.slice(1);
  go(h.startsWith('app-') ? h.slice(4).split('?')[0] : 'ice', true);
  refresh();
  setInterval(() => { if (!document.hidden) refresh(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  tellSW(prefs());
})();
