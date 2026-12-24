/* combine.js: makes the site cumulative.
   Every part of the site that reads data.json (Totals, Map, Outlook, Patterns, Towns, Types of places,
   When, Every report, Near me) gets one combined list:
     - the site's own reports (data.json)
     - StopICE.net reports inside Washington (stopice.json)
     - StopICE.net plate tracker sightings in Washington (stopice-plates-wa.json)
     - confirmed whistle alerts (whistle.json)
   A StopICE or whistle report is skipped if a report from the same town on the same day is already
   in the list, so one event is not counted twice. Reports with no Washington town that can be
   recognized are left out of the numbers (they still show in the StopICE lists).
   The "Sources" buttons let visitors choose which sources to count. The choice is saved on their device.
   This file must load before every other script (it is the first <script> in index.html). */
(function () {
  var realFetch = window.fetch.bind(window);

  // Areas the site already uses, by town (from data.json), plus more towns StopICE reports name.
  var TOWNS = {
    'Union Gap': [46.557, -120.475], 'Bremerton': [47.567, -122.633], 'SeaTac': [47.443, -122.296],
    'Burlington': [48.476, -122.325], 'Marysville': [48.052, -122.177], 'Edmonds': [47.811, -122.377],
    'Kirkland': [47.681, -122.209], 'Des Moines': [47.402, -122.324], 'University Place': [47.236, -122.550],
    'Spanaway': [47.104, -122.435], 'Parkland': [47.155, -122.434], 'Kennewick': [46.211, -119.137],
    'Richland': [46.286, -119.284], 'Moses Lake': [47.130, -119.278], 'Ellensburg': [46.996, -120.548],
    'Arlington': [48.199, -122.125], 'Lake Stevens': [48.015, -122.064], 'Ferndale': [48.847, -122.591],
    'Sedro-Woolley': [48.504, -122.236], 'Anacortes': [48.513, -122.613], 'Oak Harbor': [48.293, -122.643],
    'Silverdale': [47.645, -122.695], 'Gig Harbor': [47.329, -122.580], 'Sumner': [47.203, -122.240],
    'Bonney Lake': [47.177, -122.186], 'Maple Valley': [47.393, -122.047], 'Covington': [47.358, -122.122],
    'Issaquah': [47.530, -122.033], 'Sammamish': [47.616, -122.036], 'Woodinville': [47.754, -122.163],
    'Kenmore': [47.757, -122.244], 'Monroe': [47.855, -121.971], 'Snohomish': [47.913, -122.098],
    'Mukilteo': [47.945, -122.304], 'Tumwater': [47.007, -122.909], 'Centralia': [46.716, -122.954],
    'Chehalis': [46.662, -122.964], 'Aberdeen': [46.975, -123.816], 'Camas': [45.587, -122.400],
    'Battle Ground': [45.781, -122.533], 'Walla Walla': [46.065, -118.343], 'Pullman': [46.731, -117.180],
    'Grandview': [46.251, -119.902], 'Quincy': [47.234, -119.853], 'East Wenatchee': [47.416, -120.293],
    'Port Angeles': [48.118, -123.430], 'Milton': [47.248, -122.313], 'Pacific': [47.264, -122.250],
    'Edgewood': [47.250, -122.294], 'Lake Forest Park': [47.757, -122.281], 'Newcastle': [47.539, -122.156],
    'Mercer Island': [47.571, -122.222], 'Puyallup': [47.185, -122.292]
  };

  function areaOf(lat, lon) {
    if (lon > -118.3) return 'east';
    if (lon > -121.2) return 'central';
    if (lat < 46.5) return 'southwest';
    if (lat >= 47.78) return 'north';
    if (lat >= 47.26 && lon > -122.55) return 'king';
    return 'south';
  }

  var MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  // "nov 18, 2026 (16:00:22) PST" or "TUE NOV 17 2026 09:09:54 PST"
  function parseWhen(s) {
    var m = /([a-z]{3})\w*\s+(\d{1,2}),?\s+(\d{4})\D+(\d{1,2}):(\d{2})/i.exec(s || '');
    if (!m || !MON[m[1].toLowerCase()]) return null;
    return { date: m[3] + '-' + pad(MON[m[1].toLowerCase()]) + '-' + pad(+m[2]), time: pad(+m[4]) + ':' + m[5] };
  }
  function pacific(iso) {
    var d = new Date(iso); if (isNaN(d)) return null;
    var date = d.toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });
    var time = d.toLocaleTimeString('en-GB', { timeZone: 'America/Los_Angeles', hour: '2-digit', minute: '2-digit' });
    return { date: date, time: time };
  }
  function clip(s, n) { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  function nearest(lat, lon, geo) {
    var best = null, bd = 1e9;
    Object.keys(geo).forEach(function (t) {
      var g = geo[t], dy = (g[0] - lat) * 111, dx = (g[1] - lon) * 75, d = Math.sqrt(dx * dx + dy * dy);
      if (d < bd) { bd = d; best = t; }
    });
    return bd <= 6 ? best : null;
  }

  function src() { try { return localStorage.getItem('wa-src') || 'all'; } catch (e) { return 'all'; } }
  var getJSON = function (u) { return realFetch(u + '?x=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); };

  var combined = null;
  function build() {
    if (combined) return combined;
    combined = Promise.all([getJSON('data.json'), getJSON('stopice.json'), getJSON('stopice-plates-wa.json'), getJSON('whistle.json')]).then(function (res) {
      var base = Array.isArray(res[0]) ? res[0] : [];
      var geo = {}, areaByTown = {};
      Object.keys(TOWNS).forEach(function (t) { geo[t] = TOWNS[t]; });
      if (window.WA_GEO) Object.keys(window.WA_GEO).forEach(function (t) { geo[t] = window.WA_GEO[t]; });
      base.forEach(function (r) { if (r.town && r.area && !areaByTown[r.town]) areaByTown[r.town] = r.area; });
      Object.keys(geo).forEach(function (t) { if (!areaByTown[t]) areaByTown[t] = areaOf(geo[t][0], geo[t][1]); });
      var names = Object.keys(geo).sort(function (a, b) { return b.length - a.length; });
      function townIn(text) {
        var s = ' ' + String(text || '').toLowerCase().replace(/[^a-z\s-]/g, ' ').replace(/\s+/g, ' ') + ' ';
        // Prefer the town written right before "WA"/"Washington"; otherwise any town named in the address.
        var tail = /\s([a-z\s-]{2,40}?)\s(wa|washington)\b/.exec(s);
        var pick = function (str) { for (var i = 0; i < names.length; i++) { if (str.indexOf(' ' + names[i].toLowerCase() + ' ') >= 0) return names[i]; } return null; };
        return (tail && pick(' ' + tail[1] + ' ')) || pick(s);
      }

      var seen = {};
      base.forEach(function (r) { seen[r.date + '|' + r.town] = 1; });
      var extra = [];
      function add(r) {
        if (!r.town || !r.date) return;
        var k = r.date + '|' + r.town;
        if (seen[k]) return;
        seen[k] = 1;
        r.area = areaByTown[r.town] || '';
        extra.push(r);
      }

      (res[1] && res[1].reports || []).forEach(function (x) {
        if (/prior incident/i.test(x.priority || '')) return; // posted later about an older event: date would be wrong
        if (!/\bWA\b|washington/i.test(x.location || '')) return;
        var w = parseWhen(x.timestamp); if (!w) return;
        var town = townIn(x.location) || (x.lat && x.long ? nearest(+x.lat, +x.long, geo) : null);
        add({ id: 'stopice-' + x.id, date: w.date, time: w.time, town: town, source_kind: 'StopICE report', evidence: false,
          title: clip(x.comments, 70) || 'ICE sighting', place_type: 'Not given', place: clip(x.location, 90), date_is_filed: false, url: x.url });
      });
      (res[2] && res[2].plates || []).forEach(function (x) {
        if (!x.wa) return;
        var w = parseWhen(x.date); if (!w) return;
        add({ id: 'stopice-plate-' + x.plate + '-' + w.date, date: w.date, time: w.time, town: townIn(x.address), source_kind: 'StopICE plate sighting', evidence: false,
          title: clip((x.vehicle ? x.vehicle + ' (' + x.plate + ')' : 'Plate ' + x.plate), 70), place_type: 'Street or vehicle stop', place: clip(x.address, 90), date_is_filed: false, url: x.url });
      });
      (Array.isArray(res[3]) ? res[3] : []).forEach(function (x) {
        var w = pacific(x.time); if (!w) return;
        var town = (x.town && geo[x.town] ? x.town : null) || townIn(x.town) || (x.lat && x.lng ? nearest(+x.lat, +x.lng, geo) : null);
        add({ id: 'whistle-' + x.id, date: w.date, time: w.time, town: town, source_kind: 'Whistle alert', evidence: false,
          title: clip(x.note, 70) || 'Whistle alert', place_type: 'Not given', place: '', date_is_filed: false, url: '' });
      });

      // Teach the map where the new towns are.
      if (window.WA_GEO) extra.forEach(function (r) { if (!window.WA_GEO[r.town] && geo[r.town]) window.WA_GEO[r.town] = geo[r.town]; });

      var all = base.concat(extra);
      var s = src();
      if (s === 'site') return base;
      if (s === 'stopice') return all.filter(function (r) { return /^StopICE/.test(r.source_kind); });
      if (s === 'whistle') return all.filter(function (r) { return r.source_kind === 'Whistle alert'; });
      return all;
    });
    return combined;
  }

  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    var path = url.split('?')[0].split('#')[0];
    if (/(^|\/)data\.json$/.test(path) && (path.indexOf('://') < 0 || path.indexOf(location.host) >= 0)) {
      return build().then(function (rows) {
        return new Response(JSON.stringify(rows), { status: 200, headers: { 'Content-Type': 'application/json' } });
      });
    }
    return realFetch(input, init);
  };

  // "Sources" buttons under the Area and Reports filters.
  function addButtons() {
    var box = document.getElementById('filters');
    if (!box || document.getElementById('hs-src')) return;
    var es = (function () { try { return localStorage.getItem('site-lang') === 'es'; } catch (e) { return false; } })();
    var opts = [['all', es ? 'Todas las fuentes' : 'All sources'], ['site', es ? 'Solo reportes del sitio' : 'Site reports only'],
      ['stopice', 'StopICE'], ['whistle', es ? 'Alertas de silbato' : 'Whistle alerts']];
    var br = document.createElement('span'); br.setAttribute('aria-hidden', 'true'); br.style.cssText = 'flex-basis:100%;height:0';
    var lab = document.createElement('span'); lab.className = 'hs-label'; lab.textContent = es ? 'Fuentes' : 'Sources';
    var seg = document.createElement('div'); seg.className = 'hs-seg many'; seg.id = 'hs-src'; seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', lab.textContent);
    var cur = src();
    opts.forEach(function (o) {
      var b = document.createElement('button'); b.type = 'button'; b.dataset.v = o[0]; b.textContent = o[1];
      b.setAttribute('aria-pressed', String(o[0] === cur));
      b.addEventListener('click', function () {
        if (o[0] === src()) return;
        try { localStorage.setItem('wa-src', o[0]); } catch (e) {}
        var y = window.scrollY; try { sessionStorage.setItem('wa-src-y', String(y)); } catch (e) {}
        location.reload();
      });
      seg.appendChild(b);
    });
    box.appendChild(br); box.appendChild(lab); box.appendChild(seg);
    try { var y = sessionStorage.getItem('wa-src-y'); if (y) { sessionStorage.removeItem('wa-src-y'); window.addEventListener('load', function () { setTimeout(function () { window.scrollTo(0, +y); }, 400); }); } } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addButtons); else addButtons();
})();
