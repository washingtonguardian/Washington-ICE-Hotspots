// safety-worker.js: backend for the Incidents feed and Circles (life.js). A Cloudflare Worker with a D1 database bound as DB.
// Secrets: ADMIN_KEY (lets the site owner confirm or delete reports), SALT (any long random string, used to hash IPs for rate limits).
// Changes here do nothing until this file is deployed to Cloudflare. Its address is window.SAFETY_API in index.html.
//
// What it stores, and for how long:
//   reports   kind, town, short note, location rounded to ~100 m, time, counts. Hidden after 3 "not true" votes. Deleted after 7 days.
//   circles   circle name, invite code. Deleted 30 days after the last member activity.
//   members   nickname, a random secret token, and ONLY the latest location (rounded to ~11 m). Location is wiped 12 hours
//             after the last update, or right away when the person pauses sharing or leaves.
//   limits    a salted hash of IP + action + time window, for rate limits. Never the IP itself. Cleared about a day after the window ends (votes: about 8 days).
const ORIGINS = ['https://washingtonguardian.github.io', 'http://localhost:8000', 'http://127.0.0.1:8000'];
const KINDS = ['ice', 'shooting', 'stabbing'];
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const WA = { latMin: 45.4, latMax: 49.1, lngMin: -124.9, lngMax: -116.8 }; // reports must be in or near Washington
const H = 3600e3, DAY = 24 * H;
let ready = false;

const cors = (req) => {
  const o = req.headers.get('Origin') || '';
  return { 'Access-Control-Allow-Origin': ORIGINS.includes(o) ? o : ORIGINS[0], 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', Vary: 'Origin' };
};
const json = (req, body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...cors(req) } });
const rand = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => ALPHA[b % 32]).join('');
const token = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, '0')).join('');
const r = (n, d) => Math.round(n * 10 ** d) / 10 ** d;
const clean = (s, n) => String(s || '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const sha = async (s) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), (b) => b.toString(16).padStart(2, '0')).join('');

async function setup(env) {
  if (ready) return;
  await env.DB.batch([
    env.DB.prepare('CREATE TABLE IF NOT EXISTS reports (id TEXT PRIMARY KEY, ts INTEGER NOT NULL, kind TEXT NOT NULL, town TEXT, note TEXT, lat REAL, lng REAL, verified INTEGER DEFAULT 0, seen INTEGER DEFAULT 0, flags INTEGER DEFAULT 0)'),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS reports_ts ON reports(ts)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS circles (id TEXT PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT, created INTEGER, active INTEGER)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS members (id TEXT PRIMARY KEY, circle TEXT NOT NULL, token_hash TEXT UNIQUE NOT NULL, name TEXT, owner INTEGER DEFAULT 0, sharing INTEGER DEFAULT 0, lat REAL, lng REAL, acc INTEGER, ts INTEGER DEFAULT 0, joined INTEGER)'),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS members_circle ON members(circle)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS limits (k TEXT PRIMARY KEY, n INTEGER, exp INTEGER)')
  ]);
  ready = true;
}

// Allows `max` actions per `win` ms per IP for each action name. Returns true if over the limit.
// One home IPv6 connection owns billions of addresses, so IPv6 is counted by its /64 network, not by address.
const network = (ip) => {
  if (!ip.includes(':') || ip.includes('.')) return ip;
  const [a, b] = ip.split('::'), head = a ? a.split(':') : [], tail = b ? b.split(':') : [];
  const full = b === undefined ? head : [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail];
  return full.slice(0, 4).map((x) => (parseInt(x, 16) || 0).toString(16)).join(':');
};
async function limited(env, req, action, max, win) {
  const ip = network(req.headers.get('CF-Connecting-IP') || 'none');
  const slot = Math.floor(Date.now() / win);
  const k = await sha((env.SALT || 'change-me') + '|' + ip + '|' + action + '|' + slot);
  const row = await env.DB.prepare('INSERT INTO limits (k, n, exp) VALUES (?, 1, ?) ON CONFLICT(k) DO UPDATE SET n = n + 1 RETURNING n').bind(k, Date.now() + win + DAY).first();
  return row.n > max;
}

async function member(env, req, code) {
  const auth = req.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) return null;
  const th = await sha(auth.slice(7));
  // The token decides membership. The code in the URL may be an old one if the owner made a new invite code.
  return env.DB.prepare('SELECT m.*, c.code, c.name AS circle_name FROM members m JOIN circles c ON c.id = m.circle WHERE m.token_hash = ?').bind(th).first();
}

async function sweep(env) {
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM reports WHERE ts < ?').bind(now - 7 * DAY),
    env.DB.prepare('UPDATE members SET lat = NULL, lng = NULL, acc = NULL WHERE ts < ? AND lat IS NOT NULL').bind(now - 12 * H),
    env.DB.prepare('DELETE FROM members WHERE circle IN (SELECT id FROM circles WHERE active < ?)').bind(now - 30 * DAY),
    env.DB.prepare('DELETE FROM circles WHERE active < ?').bind(now - 30 * DAY),
    env.DB.prepare('DELETE FROM limits WHERE exp < ?').bind(now)
  ]);
}

export default {
  async scheduled(_e, env) { await setup(env); await sweep(env); }, // add a cron trigger, e.g. every hour
  async fetch(req, env, ctx) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors(req) });
    await setup(env);
    if (Math.random() < 0.02) ctx.waitUntil(sweep(env));
    const url = new URL(req.url);
    const p = url.pathname.split('/').filter(Boolean);
    const body = async () => { try { const j = await req.json(); return j && typeof j === 'object' ? j : {}; } catch { return {}; } };
    const admin = env.ADMIN_KEY && req.headers.get('Authorization') === 'Bearer ' + env.ADMIN_KEY;

    /* ----- reports ----- */
    if (p[0] === 'reports' && !p[1] && req.method === 'GET') {
      const { results } = await env.DB.prepare('SELECT id, ts, kind, town, note, lat, lng, verified, seen, flags FROM reports WHERE ts > ? AND flags < 3 ORDER BY ts DESC LIMIT 200').bind(Date.now() - 2 * DAY).all();
      return json(req, { reports: results.map((x) => ({ ...x, verified: !!x.verified })) });
    }
    if (p[0] === 'reports' && !p[1] && req.method === 'POST') {
      if (await limited(env, req, 'report-3m', 1, 3 * 60e3) || await limited(env, req, 'report-day', 6, DAY)) return json(req, { error: 'slow_down' }, 429);
      const b = await body();
      if (b.website) return json(req, { ok: true }); // honeypot
      const kind = KINDS.includes(b.kind) ? b.kind : null;
      if (!kind) return json(req, { error: 'bad_kind' }, 400);
      let lat = Number(b.lat), lng = Number(b.lng);
      if (b.lat == null || !isFinite(lat) || !isFinite(lng)) { lat = null; lng = null; }
      else if (lat < WA.latMin || lat > WA.latMax || lng < WA.lngMin || lng > WA.lngMax) return json(req, { error: 'outside_area' }, 400);
      else { lat = r(lat, 3); lng = r(lng, 3); }
      const town = clean(b.town, 60), note = clean(b.note, 280);
      if (!town && lat == null) return json(req, { error: 'need_place' }, 400);
      // Flood brake per area: at most 8 reports an hour in the same ~5 km cell, from everyone combined.
      if (lat != null) {
        const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM reports WHERE ts > ? AND ABS(lat - ?) < 0.05 AND ABS(lng - ?) < 0.07').bind(Date.now() - H, lat, lng).first();
        if (n.n >= 8) return json(req, { error: 'area_busy' }, 429);
      } else { // same brake for reports that give only a town
        const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM reports WHERE ts > ? AND lat IS NULL AND town = ?').bind(Date.now() - H, town).first();
        if (n.n >= 8) return json(req, { error: 'area_busy' }, 429);
      }
      const id = rand(10);
      await env.DB.prepare('INSERT INTO reports (id, ts, kind, town, note, lat, lng) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id, Date.now(), kind, town, note, lat, lng).run();
      return json(req, { id });
    }
    if (p[0] === 'reports' && p[1] && (p[2] === 'seen' || p[2] === 'flag') && req.method === 'POST') {
      if (await limited(env, req, 'vote-' + p[1], 1, 7 * DAY) || await limited(env, req, 'votes-h', 30, H)) return json(req, { error: 'already' }, 429);
      await env.DB.prepare(p[2] === 'seen' ? 'UPDATE reports SET seen = seen + 1 WHERE id = ?' : 'UPDATE reports SET flags = flags + 1 WHERE id = ?').bind(p[1]).run();
      return json(req, { ok: true });
    }
    if (p[0] === 'reports' && p[1] && admin && req.method === 'PUT') { // { verified: true } confirms a report
      const b = await body();
      await env.DB.prepare('UPDATE reports SET verified = ? WHERE id = ?').bind(b.verified ? 1 : 0, p[1]).run();
      return json(req, { ok: true });
    }
    if (p[0] === 'reports' && p[1] && admin && req.method === 'DELETE') {
      await env.DB.prepare('DELETE FROM reports WHERE id = ?').bind(p[1]).run();
      return json(req, { ok: true });
    }

    /* ----- circles ----- */
    if (p[0] === 'circles' && !p[1] && req.method === 'POST') {
      if (await limited(env, req, 'circle-new', 5, DAY)) return json(req, { error: 'slow_down' }, 429);
      const b = await body();
      const name = clean(b.name, 24) || 'Me', cname = clean(b.circle, 30) || 'My circle';
      const cid = rand(12), code = rand(8), mid = rand(10), tok = token(), now = Date.now();
      await env.DB.batch([
        env.DB.prepare('INSERT INTO circles (id, code, name, created, active) VALUES (?, ?, ?, ?, ?)').bind(cid, code, cname, now, now),
        env.DB.prepare('INSERT INTO members (id, circle, token_hash, name, owner, joined) VALUES (?, ?, ?, ?, 1, ?)').bind(mid, cid, await sha(tok), name, now)
      ]);
      return json(req, { code, token: tok, member: mid, owner: true, circleName: cname });
    }
    if (p[0] === 'circles' && p[1] && p[2] === 'join' && req.method === 'POST') {
      if (await limited(env, req, 'circle-join', 10, H)) return json(req, { error: 'slow_down' }, 429); // also slows code guessing
      const c = await env.DB.prepare('SELECT * FROM circles WHERE code = ?').bind(p[1]).first();
      if (!c) return json(req, { error: 'not_found' }, 404);
      const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM members WHERE circle = ?').bind(c.id).first();
      if (n.n >= 20) return json(req, { error: 'full' }, 409);
      const b = await body();
      const mid = rand(10), tok = token();
      await env.DB.prepare('INSERT INTO members (id, circle, token_hash, name, joined) VALUES (?, ?, ?, ?, ?)').bind(mid, c.id, await sha(tok), clean(b.name, 24) || 'Friend', Date.now()).run();
      return json(req, { token: tok, member: mid, owner: false, circleName: c.name });
    }
    if (p[0] === 'circles' && p[1]) {
      const me = await member(env, req, p[1]);
      if (!me) return json(req, { error: 'forbidden' }, 401);
      const now = Date.now();
      ctx.waitUntil(env.DB.prepare('UPDATE circles SET active = ? WHERE id = ?').bind(now, me.circle).run());
      if (!p[2] && req.method === 'GET') {
        const { results } = await env.DB.prepare('SELECT id, name, sharing, lat, lng, acc, ts, owner FROM members WHERE circle = ? ORDER BY joined').bind(me.circle).all();
        return json(req, { circle: me.circle_name, code: me.code, owner: !!me.owner, members: results.map((m) => ({ id: m.id, name: m.name + (m.id === me.id ? ' (you)' : ''), me: m.id === me.id, sharing: !!m.sharing,
          lat: m.sharing && m.ts > now - 12 * H ? m.lat : null, lng: m.sharing && m.ts > now - 12 * H ? m.lng : null, acc: m.acc, ts: m.ts })) });
      }
      if (p[2] === 'me' && req.method === 'PUT') {
        if (await limited(env, req, 'loc', 4, 60e3)) return json(req, { error: 'slow_down' }, 429);
        const b = await body(); const lat = Number(b.lat), lng = Number(b.lng);
        if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return json(req, { error: 'bad_location' }, 400);
        await env.DB.prepare('UPDATE members SET sharing = 1, lat = ?, lng = ?, acc = ?, ts = ? WHERE id = ?').bind(r(lat, 4), r(lng, 4), Math.min(5000, Math.max(11, Math.round(Number(b.acc) || 0))), now, me.id).run();
        return json(req, { ok: true });
      }
      if (p[2] === 'me' && req.method === 'DELETE') { // pause sharing: wipe the location now
        await env.DB.prepare('UPDATE members SET sharing = 0, lat = NULL, lng = NULL, acc = NULL WHERE id = ?').bind(me.id).run();
        return json(req, { ok: true });
      }
      if (p[2] === 'leave' && req.method === 'POST') {
        await env.DB.prepare('DELETE FROM members WHERE id = ?').bind(me.id).run();
        const left = await env.DB.prepare('SELECT COUNT(*) AS n FROM members WHERE circle = ?').bind(me.circle).first();
        if (!left.n) await env.DB.prepare('DELETE FROM circles WHERE id = ?').bind(me.circle).run();
        else if (me.owner) await env.DB.prepare('UPDATE members SET owner = 1 WHERE id = (SELECT id FROM members WHERE circle = ? ORDER BY joined LIMIT 1)').bind(me.circle).run();
        return json(req, { ok: true });
      }
      if (p[2] === 'members' && p[3] && req.method === 'DELETE') {
        if (!me.owner) return json(req, { error: 'forbidden' }, 403);
        await env.DB.prepare('DELETE FROM members WHERE id = ? AND circle = ? AND id != ?').bind(p[3], me.circle, me.id).run();
        // New invite code, so the removed person can't rejoin with the old one. Members' apps pick it up on their next refresh.
        const code = rand(8);
        await env.DB.prepare('UPDATE circles SET code = ? WHERE id = ?').bind(code, me.circle).run();
        return json(req, { ok: true, code });
      }
      if (p[2] === 'rotate' && req.method === 'POST') {
        if (!me.owner) return json(req, { error: 'forbidden' }, 403);
        const code = rand(8);
        await env.DB.prepare('UPDATE circles SET code = ? WHERE id = ?').bind(code, me.circle).run();
        return json(req, { code });
      }
    }
    return json(req, { error: 'not_found' }, 404);
  }
};
