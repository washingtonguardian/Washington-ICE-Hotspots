// Washington reports from the StopICE.net Alert Network, shown as posted, with credit.
// stopice.json is refreshed by .github/workflows/stopice.yml.
(function () {
  const es = (() => { try { return localStorage.getItem('site-lang') === 'es'; } catch { return false; } })();
  const L = es
    ? { h: 'Reportes de StopICE.net', p: 'Reportes de Washington de la red StopICE.net, tal como fueron publicados. Son anónimos y enviados por la comunidad; esta página no los revisa.', open: 'Ver en StopICE.net', none: 'No hay reportes recientes de Washington.', more: 'Ver más' }
    : { h: 'Reports from StopICE.net', p: 'Washington reports from the StopICE.net Alert Network, shown as posted. They are anonymous and crowd-sourced; this site does not review them.', open: 'View on StopICE.net', none: 'No recent Washington reports.', more: 'Show more' };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const safe = (u) => (/^https:\/\/(www\.)?stopice\.net\//.test(u || '') ? u : '');

  const st = document.createElement('style');
  st.textContent = `.si-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px;margin-bottom:20px}
  .si-card{background:#f7f7f7;border:1px solid #dbdbdb;border-radius:10px;padding:14px 16px;color:#000}
  .si-tag{display:inline-block;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#fff;background:#e0141e;border-radius:4px;padding:2px 8px}
  .si-tag.low{background:#555}.si-card time{display:block;color:#222;font-size:14px;margin:8px 0 2px}
  .si-loc{font-weight:700;margin:0 0 6px}.si-card p{margin:0 0 8px;white-space:pre-wrap}
  .si-card img{width:100%;max-height:220px;object-fit:cover;border-radius:8px;margin-bottom:8px}
  .si-card a{color:#e0141e;font-weight:600}.si-credit{font-size:14px;color:#222;margin:0 0 70px}.si-credit a{color:#e0141e}`;
  document.head.appendChild(st);

  const sec = document.createElement('section');
  sec.className = 'st-section'; sec.id = 'stopice';
  sec.innerHTML = `<div class="st-wrap"><div class="st-head"><h2>${L.h}</h2><p>${L.p}</p></div>
    <div class="si-list" id="siList"></div><div class="st-row" style="justify-content:flex-start;margin-bottom:16px"><button class="st-btn" id="siMore" hidden>${L.more}</button></div>
    <p class="si-credit">Source: <a href="https://www.stopice.net/" target="_blank" rel="noopener">StopICE.net Alert Network</a>. Data from <a href="https://www.stopice.net/?data=1" target="_blank" rel="noopener">stopice.net/?data=1</a>, updated nightly.</p></div>`;
  const after = document.getElementById('st-stories');
  if (after) after.after(sec); else (document.querySelector('footer.site') || document.body).before(sec);

  fetch('stopice.json?' + Date.now()).then((r) => r.json()).then((d) => {
    const list = document.getElementById('siList'), more = document.getElementById('siMore');
    const rows = d.reports || [];
    if (!rows.length) { list.textContent = L.none; return; }
    let shown = 0;
    const page = () => {
      list.insertAdjacentHTML('beforeend', rows.slice(shown, shown + 12).map((r) => {
        const low = /unconfirmed|prior/i.test(r.priority);
        return `<article class="si-card"><span class="si-tag${low ? ' low' : ''}">${esc(r.priority)}</span>
          <time>${esc(r.timestamp)}</time><p class="si-loc">${esc(r.location)}</p>
          ${safe(r.preview) ? `<img src="${esc(r.preview)}" alt="" loading="lazy">` : ''}
          ${r.comments ? `<p>${esc(r.comments)}</p>` : ''}
          ${safe(r.url) ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">${L.open}</a>` : ''}
          <small style="display:block;margin-top:6px;color:#222">${es ? 'Reporte de' : 'Report via'} StopICE.net</small></article>`;
      }).join(''));
      shown += 12; more.hidden = shown >= rows.length;
    };
    more.onclick = page; page();
  }).catch(() => {});
  fetch('stopice-plates-wa.json?' + Date.now()).then((r) => r.json()).then((d) => plates(d.plates || [], d.total || 0)).catch(() => {});

  // Starts with Washington only. The list for every state is about 2 MB, so it loads when someone asks for it.
  function plates(rows, total) {
    const P = es
      ? { h: 'Rastreador de placas', p: 'Vehículos reportados al StopICE Plate Tracker en todo el país, tal como fueron publicados. Washington aparece primero. Busca una placa, marca o ciudad.', wa: 'Washington', all: 'Todos los estados', s: 'Buscar placa, vehículo o ciudad', open: 'Ver en StopICE', none: 'No se encontraron placas.', wait: 'Cargando todos los estados…', fail: 'No se pudo cargar la lista. Inténtalo de nuevo.' }
      : { h: 'Plate tracker', p: 'Vehicles reported to the StopICE Plate Tracker nationwide, shown as posted. Washington comes first. Search by plate, make, or city.', wa: 'Washington', all: 'All states', s: 'Search plate, vehicle, or city', open: 'View on StopICE', none: 'No plates found.', wait: 'Loading every state…', fail: 'The list could not load. Try again.' };
    const ps = document.createElement('section');
    ps.className = 'st-section'; ps.id = 'stopice-plates';
    ps.innerHTML = `<div class="st-wrap"><div class="st-head"><h2>${P.h}</h2><p>${P.p}</p></div>
      <input type="search" id="ptQ" placeholder="${P.s}" style="font:inherit;font-size:18px;width:100%;max-width:520px;padding:12px 14px;border:1px solid #dbdbdb;border-radius:8px;margin-bottom:18px;box-sizing:border-box">
      <div class="st-row" style="justify-content:flex-start;margin-bottom:16px"><button class="st-btn primary" id="ptWa" aria-pressed="true">${P.wa} (${rows.filter((r) => r.wa).length})</button><button class="st-btn" id="ptAll" aria-pressed="false">${P.all} (${total || rows.length})</button></div>
      <div class="si-list" id="ptList"></div>
      <p class="si-credit">Source: <a href="https://www.stopice.net/platetracker/" target="_blank" rel="noopener">StopICE Plate Tracker</a>, part of the StopICE.net Alert Network. Data from <a href="https://www.stopice.net/platetracker/?data=1" target="_blank" rel="noopener">stopice.net/platetracker/?data=1</a>, updated nightly.</p></div>`;
    (document.getElementById('stopice') || document.body).after(ps);
    const list = ps.querySelector('#ptList');
    let waOnly = rows.some((r) => r.wa);
    const draw = (q) => {
      q = q.trim().toLowerCase().replace(/\s+/g, '');
      const hit = rows.filter((r) => (!waOnly || r.wa) && (!q || (r.plate + r.vehicle + r.address).toLowerCase().replace(/\s+/g, '').includes(q))).slice(0, 24);
      list.innerHTML = hit.length ? hit.map((r) => `<article class="si-card"><span class="si-tag" style="font-size:18px;font-family:monospace">${esc(r.plate)}</span>
        <time>${esc(r.date)}</time><p class="si-loc">${esc(r.vehicle)}</p><p>${esc(r.address)}</p>
        ${safe(r.preview) ? `<img src="${esc(r.preview)}" alt="" loading="lazy" onerror="this.remove()">` : ''}
        ${r.comments ? `<p>${esc(r.comments)}</p>` : ''}
        ${safe(r.url) ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">${P.open}</a>` : ''}
        <small style="display:block;margin-top:6px;color:#222">${es ? 'Reporte de' : 'Report via'} StopICE Plate Tracker</small></article>`).join('') : P.none;
    };
    const q = ps.querySelector('#ptQ'), bw = ps.querySelector('#ptWa'), ba = ps.querySelector('#ptAll');
    const pick = (w) => { waOnly = w; bw.className = 'st-btn' + (w ? ' primary' : ''); ba.className = 'st-btn' + (w ? '' : ' primary'); bw.setAttribute('aria-pressed', w); ba.setAttribute('aria-pressed', !w); draw(q.value); };
    let full = false, asked = false;
    bw.onclick = () => { asked = false; pick(true); };
    ba.onclick = async () => {
      asked = true;
      if (!full) {
        list.textContent = P.wait;
        try {
          const r = await fetch('stopice-plates.json'); if (!r.ok) throw new Error(r.status);
          rows = (await r.json()).plates || rows; full = true;
        } catch { if (asked) list.textContent = P.fail; asked = false; return; }
      }
      if (asked) pick(false); // unless they went back to Washington while it loaded
    };
    q.addEventListener('input', () => { if (!asked || full) draw(q.value); }); // while loading, the search runs when the list arrives
    draw('');
  }
})();
