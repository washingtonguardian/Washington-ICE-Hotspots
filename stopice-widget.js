// Washington reports from the StopICE.net Alert Network, shown as posted, with credit.
// stopice.json is refreshed by .github/workflows/stopice.yml.
(function () {
  const es = (() => { try { return localStorage.getItem('site-lang') === 'es'; } catch { return false; } })();
  const L = es
    ? { h: 'Reportes de StopICE.net', p: 'Reportes de Washington de la red StopICE.net, tal como fueron publicados, sin números de placas. Son anónimos, esta página no los verifica y algunos pueden estar equivocados. No sigas, confrontes ni acoses a nadie.', open: 'Ver en StopICE.net', none: 'No hay reportes recientes de Washington.', more: 'Ver más' }
    : { h: 'Reports from StopICE.net', p: 'Washington reports from the StopICE.net Alert Network, shown as posted with license plates taken out. They are anonymous, this site does not check them, and some may be wrong. Do not follow, confront or harass anyone.', open: 'View on StopICE.net', none: 'No recent Washington reports.', more: 'Show more' };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const safe = (u) => (/^https:\/\/(www\.)?stopice\.net\//.test(u || '') ? u : '');

  const st = document.createElement('style');
  st.textContent = `.si-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px;margin-bottom:20px}
  .si-card{background:#f7f7f7;border:1px solid #dbdbdb;border-radius:10px;padding:14px 16px;color:#000}
  .si-tag{display:inline-block;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#fff;background:#e0141e;border-radius:4px;padding:2px 8px}
  .si-tag.low{background:#555}.si-card time{display:block;color:#222;font-size:14px;margin:8px 0 2px}
  .si-loc{font-weight:700;margin:0 0 6px}.si-card p{margin:0 0 8px;white-space:pre-wrap}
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
          ${r.comments ? `<p>${esc(r.comments)}</p>` : ''}
          ${safe(r.url) ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">${L.open}</a>` : ''}
          <small style="display:block;margin-top:6px;color:#222">${es ? 'Reporte de' : 'Report via'} StopICE.net</small></article>`;
      }).join(''));
      shown += 12; more.hidden = shown >= rows.length;
    };
    more.onclick = page; page();
  }).catch(() => {});
})();
