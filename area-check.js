/* area-check.js: "Check an address" card above "Every report".
   Pick a place from the menu or type an address, and it lists shootings, stabbings and shots fired
   from police open data (crime.json, refreshed daily by crime_pull.py) plus this site's ICE reports (data.json) nearby.
   Typed addresses are never saved. They are sent to OpenStreetMap (Nominatim) to find the spot; picking a place from the menu sends nothing.
   Fills <section id="area"> in index.html. Remove that section and the <script src="area-check.js"> line to take it off. */
(() => {
  const box = document.getElementById('area');
  if (!box) return;
  const L = () => { try { return localStorage.getItem('site-lang') === 'es' ? 'es' : 'en'; } catch (e) { return 'en'; } };
  const TX = {
    title: ['Check an address', 'Revisar una dirección'],
    intro: ['See shootings, stabbings and ICE reports near a place in the last 12 months.', 'Mira tiroteos, apuñalamientos y reportes de ICE cerca de un lugar en los últimos 12 meses.'],
    place: ['Pick a place', 'Elige un lugar'],
    placeNone: ['Choose a town...', 'Elige una ciudad...'],
    grpData: ['Shooting and stabbing data', 'Datos de tiroteos y apuñalamientos'],
    grpIce: ['Towns with ICE reports', 'Ciudades con reportes de ICE'],
    or: ['or type an address', 'o escribe una dirección'],
    ph: ['Street address, ZIP code or place in Washington', 'Dirección, código postal o lugar en Washington'],
    go: ['Search', 'Buscar'],
    within: ['Within', 'Dentro de'],
    mi: ['miles', 'millas'],
    privacy: ['What you type is not saved. To find the spot, it is sent to OpenStreetMap. Picking a place from the menu sends nothing.', 'Lo que escribes no se guarda. Para encontrar el lugar se envía a OpenStreetMap. Elegir un lugar del menú no envía nada.'],
    looking: ['Looking up the address...', 'Buscando la dirección...'],
    notfound: ['Could not find that in Washington. Try adding the city or ZIP code.', 'No lo encontramos en Washington. Agrega la ciudad o el código postal.'],
    offline: ['Could not look up the address. Check your connection and try again.', 'No se pudo buscar la dirección. Revisa tu conexión e intenta otra vez.'],
    shooting: ['Shootings', 'Tiroteos'],
    stabbing: ['Stabbings', 'Apuñalamientos'],
    shots: ['Shots fired', 'Disparos'],
    ice: ['ICE reports', 'Reportes de ICE'],
    none: ['Nothing found within this distance.', 'No se encontró nada a esta distancia.'],
    more: ['Show more', 'Ver más'],
    gap: ['Shooting and stabbing data covers Seattle and Tacoma only. Auburn, Kent, Federal Way and most other Washington police departments do not publish it as open data, so this spot shows ICE reports only.', 'Los datos de tiroteos y apuñalamientos solo cubren Seattle y Tacoma. Auburn, Kent, Federal Way y la mayoría de las policías de Washington no los publican como datos abiertos, así que aquí solo se muestran reportes de ICE.'],
    noStab: ['Seattle police data does not mark stabbings, so Seattle shows shootings and shots fired only.', 'Los datos de la policía de Seattle no marcan apuñalamientos, así que en Seattle solo hay tiroteos y disparos.'],
    iceNote: ['ICE reports are placed at the center of their town, since most reports give no exact spot. Unconfirmed reports are labeled.', 'Los reportes de ICE se ubican en el centro de su ciudad, porque la mayoría no da un lugar exacto. Los no confirmados están marcados.'],
    sources: ['Where this comes from', 'De dónde vienen los datos'],
    through: ['data through', 'datos hasta'],
    unplaced: ['calls at street corners could not be placed on the map and are left out.', 'llamadas en esquinas no se pudieron ubicar y no se muestran.'],
    daily: ['Police data is checked once a day. Locations are block level only, and no names are shown.', 'Los datos de la policía se revisan una vez al día. Los lugares son solo por cuadra y no se muestran nombres.'],
    away: ['mi away', 'mi de distancia']
  };
  const t = (k) => TX[k][L() === 'es' ? 1 : 0];

  // Areas with police data (rough city limits)
  const COVER = { Seattle: [47.48, 47.74, -122.44, -122.23], Tacoma: [47.16, 47.33, -122.57, -122.34] };
  const covered = (p) => Object.keys(COVER).filter((c) => { const b = COVER[c]; return p[0] > b[0] && p[0] < b[1] && p[1] > b[2] && p[1] < b[3]; });

  const miles = (a, b) => {
    const R = 3958.8, rad = Math.PI / 180;
    const dLat = (b[0] - a[0]) * rad, dLon = (b[1] - a[1]) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  };
  const BOX = '&countrycodes=us&viewbox=-124.85,49.05,-116.9,45.5&bounded=1';
  const geocode = (q) => fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1' + BOX + '&q=' + encodeURIComponent(q), { referrerPolicy: 'no-referrer' })
    .then((r) => r.json()).then((a) => (a && a[0] ? [parseFloat(a[0].lat), parseFloat(a[0].lon)] : null));

  const get = (f) => fetch(f, { cache: 'no-cache' }).then((r) => r.json());
  let CRIME = null, ICE = null;
  const loadCrime = () => CRIME || (CRIME = get('crime.json').catch(() => { CRIME = null; return { items: [], sources: [] }; }));
  const loadIce = () => ICE || (ICE = get('data.json').then((d) => (Array.isArray(d) ? d : d.incidents || [])).catch(() => { ICE = null; return []; }));

  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const fmtDate = (d) => { try { return new Date(d + 'T12:00:00').toLocaleDateString(L() === 'es' ? 'es-US' : 'en-US', { month: 'short', day: 'numeric', year: 'numeric' }); } catch (e) { return d; } };

  const css = el('style');
  css.textContent =
    '#area form{display:flex;flex-wrap:wrap;gap:8px;align-items:center}' +
    '#area select,#area input[type=search]{font:inherit;padding:10px 12px;border:1px solid var(--color-border-line);border-radius:var(--cds-radius);background:var(--color-bg);color:var(--color-fg)}' +
    '#area input[type=search]{flex:1 1 16rem;min-width:0}' +
    '#area .ac-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}' +
    '#area .ac-or{font-size:var(--cds-font-size-caption);color:var(--color-fg-muted)}' +
    '#area .ac-types{display:flex;flex-wrap:wrap;gap:6px}' +
    '#area .ac-types label{display:inline-flex;gap:6px;align-items:center;padding:6px 10px;border:1px solid var(--color-border-line);border-radius:999px;cursor:pointer;font-size:var(--cds-font-size-caption)}' +
    '#area .ac-types b{font-variant-numeric:tabular-nums}' +
    '#area .ac-dot{width:10px;height:10px;border-radius:50%;display:inline-block;flex:none}' +
    '#area .k-shooting{background:#c8102e}#area .k-stabbing{background:#7a3fb5}#area .k-shots{background:#e08a00}#area .k-ice{background:#1f5fbf}' +
    '#area .ac-list{list-style:none;margin:0;padding:0}' +
    '#area .ac-list li{display:grid;grid-template-columns:auto 1fr;gap:2px 10px;padding:9px 0;border-top:1px solid var(--color-border-line)}' +
    '#area .ac-list .ac-dot{margin-top:6px;grid-row:span 2}' +
    '#area .ac-list small{color:var(--color-fg-muted);font-size:var(--cds-font-size-caption)}' +
    '#area .ac-warn{margin:0;padding:8px 10px;border-left:3px solid #e08a00;background:var(--color-bg);font-size:var(--cds-font-size-caption)}' +
    '#area details{font-size:var(--cds-font-size-caption)}#area details ul{margin:6px 0;padding-left:18px}';
  document.head.appendChild(css);

  // Build the card
  const h = el('h2'), intro = el('p', 'note');
  const form = el('form'); form.setAttribute('role', 'search');
  const row1 = el('div', 'ac-row'), row2 = el('div', 'ac-row');
  const placeLbl = el('label', 'hs-label'), place = el('select');
  const orTxt = el('span', 'ac-or');
  const inp = el('input'); inp.type = 'search'; inp.autocomplete = 'off'; inp.name = 'ac-q'; inp.setAttribute('enterkeyhint', 'search');
  const go = el('button', 'hs-btn'); go.type = 'submit';
  const radTxt = el('span', 'hs-label'), rad = el('select'), radMi = el('span', 'hs-label');
  [0.5, 1, 2, 5, 10].forEach((n) => { const o = el('option', null, n); o.value = n; if (n === 1) o.selected = true; rad.appendChild(o); });
  const types = el('div', 'ac-types');
  const KINDS = ['shooting', 'stabbing', 'shots', 'ice'];
  const tbox = {};
  KINDS.forEach((k) => {
    const lb = el('label'), cb = el('input'); cb.type = 'checkbox'; cb.checked = true; tbox[k] = { cb, name: el('span'), n: el('b') };
    lb.append(cb, el('span', 'ac-dot k-' + k), tbox[k].name, tbox[k].n);
    types.appendChild(lb);
  });
  const privacy = el('p', 'note');
  const out = el('div'); out.setAttribute('aria-live', 'polite');
  const src = el('details');
  placeLbl.append(place);
  row1.append(placeLbl, orTxt);
  row2.append(inp, go);
  form.append(row1, row2);
  const radRow = el('div', 'ac-row'); radRow.append(radTxt, rad, radMi);
  rad.setAttribute('aria-label', L() === 'es' ? 'Distancia en millas' : 'Distance in miles');
  box.append(h, intro, form, privacy, radRow, types, out, src);

  const fillPlaces = async () => {
    const keep = place.value;
    const ice = await loadIce();
    const geo = window.WA_GEO || {};
    place.innerHTML = '';
    const first = el('option', null, t('placeNone')); first.value = ''; place.appendChild(first);
    const g1 = el('optgroup'); g1.label = t('grpData');
    Object.keys(COVER).forEach((c) => { const o = el('option', null, c); o.value = c; g1.appendChild(o); });
    const g2 = el('optgroup'); g2.label = t('grpIce');
    [...new Set(ice.map((x) => x.town).filter((n) => n && geo[n] && !COVER[n]))].sort().forEach((n) => { const o = el('option', null, n); o.value = n; g2.appendChild(o); });
    place.append(g1, g2);
    place.value = keep;
  };
  const CENTER = { Seattle: [47.6062, -122.3321], Tacoma: [47.2529, -122.4443] };

  const label = () => {
    h.textContent = t('title'); intro.textContent = t('intro');
    place.setAttribute('aria-label', t('place')); orTxt.textContent = t('or');
    inp.placeholder = t('ph'); inp.setAttribute('aria-label', t('ph')); go.textContent = t('go');
    radTxt.textContent = t('within'); radMi.textContent = t('mi'); privacy.textContent = t('privacy');
    KINDS.forEach((k) => { tbox[k].name.textContent = t(k); });
    fillPlaces();
    if (last) show(last);
  };

  let last = null, limit = 25;
  const msg = (s) => { out.innerHTML = ''; out.appendChild(el('p', 'note', s)); };

  const drawSources = (c) => {
    src.innerHTML = '';
    src.appendChild(el('summary', null, t('sources')));
    const ul = el('ul');
    (c.sources || []).forEach((s) => {
      const li = el('li'), a = el('a', null, s.name);
      if (/^https:\/\//.test(s.url || '')) a.href = s.url; a.target = '_blank'; a.rel = 'noopener';
      li.append(a, ' (' + s.city + ', ' + t('through') + ' ' + (s.latest ? fmtDate(s.latest) : '?') + '). ' + s.note);
      if (s.unplaced) li.append(' ' + s.unplaced + ' ' + t('unplaced'));
      ul.appendChild(li);
    });
    const li = el('li'); li.append(t('iceNote')); ul.appendChild(li);
    src.append(ul, el('p', null, t('daily')));
  };

  const show = async (pt) => {
    last = pt;
    const r = +rad.value;
    const [c, ice] = await Promise.all([loadCrime(), loadIce()]);
    drawSources(c);
    const geo = window.WA_GEO || {};
    const rows = [];
    (c.items || []).forEach((x) => { const d = miles(pt, [x.lat, x.lon]); if (d <= r) rows.push({ k: x.t, what: x.what, d: x.d, where: x.where + ', ' + x.city, mi: d }); });
    const cut = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10);
    ice.forEach((x) => {
      const p = geo[x.town]; if (!p || String(x.date) < cut) return;
      const d = miles(pt, p); if (d > r) return;
      rows.push({ k: 'ice', what: x.title || 'ICE report', d: x.date, where: [x.place, x.town].filter(Boolean).join(', '), mi: d, url: x.url, kind: x.source_kind });
    });
    const counts = {}; KINDS.forEach((k) => { counts[k] = 0; });
    rows.forEach((x) => { counts[x.k]++; });
    KINDS.forEach((k) => { tbox[k].n.textContent = counts[k]; });
    const on = rows.filter((x) => tbox[x.k].cb.checked).sort((a, b) => String(b.d).localeCompare(String(a.d)));
    out.innerHTML = '';
    const cov = covered(pt);
    if (!cov.length) out.appendChild(el('p', 'ac-warn', t('gap')));
    else if (cov.includes('Seattle')) out.appendChild(el('p', 'note', t('noStab')));
    if (!on.length) { out.appendChild(el('p', 'note', t('none'))); return; }
    const ul = el('ul', 'ac-list');
    on.slice(0, limit).forEach((x) => {
      const li = el('li');
      const top = el('span');
      if (/^https:\/\//.test(x.url || '')) { const a = el('a', null, x.what); a.href = x.url; a.target = '_blank'; a.rel = 'noopener'; top.appendChild(a); } else top.textContent = x.what;
      const sub = [fmtDate(x.d), x.where, (x.mi < 0.1 ? '<0.1' : x.mi.toFixed(1)) + ' ' + t('away')];
      if (x.kind) sub.push(x.kind);
      li.append(el('span', 'ac-dot k-' + x.k), top, el('small', null, sub.join(' \u00b7 ')));
      ul.appendChild(li);
    });
    out.appendChild(ul);
    if (on.length > limit) {
      const b = el('button', 'hs-btn', t('more') + ' (' + (on.length - limit) + ')'); b.type = 'button';
      b.addEventListener('click', () => { limit += 50; show(pt); });
      out.appendChild(b);
    }
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = inp.value.trim();
    if (!q) return;
    place.value = ''; limit = 25;
    msg(t('looking'));
    try {
      const p = await geocode(/\b(wa|washington)\b/i.test(q) ? q : q + ', Washington');
      if (!p) return msg(t('notfound'));
      show(p);
    } catch (err) { msg(t('offline')); }
  });
  place.addEventListener('change', () => {
    const n = place.value; if (!n) return;
    inp.value = ''; limit = 25;
    const p = CENTER[n] || (window.WA_GEO || {})[n];
    if (p) show(p);
  });
  rad.addEventListener('change', () => { if (last) { limit = 25; show(last); } });
  KINDS.forEach((k) => tbox[k].cb.addEventListener('change', () => { if (last) show(last); }));

  label();
  loadCrime().then(drawSources);
  new MutationObserver(label).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
})();
