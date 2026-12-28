// Washington ICE chat room: live posts with optional photo. Backend: chat-worker.js on Cloudflare.
(function () {
  const CHAT_API = ''; // paste the Worker address here, e.g. https://wa-ice-chat.YOURNAME.workers.dev
  const lang = (() => { try { return localStorage.getItem('site-lang') === 'es' ? 1 : 0; } catch { return 0; } })();
  const T = {
    h: ['Chat room', 'Sala de chat'],
    p: ['Share what you saw or what happened to your family. Posts show up right away and anyone can read them.', 'Comparte lo que viste o lo que le pasó a tu familia. Las publicaciones aparecen al instante y cualquiera puede leerlas.'],
    warn: ['Anyone can see this, including agents. Think before posting faces, names, or home addresses.', 'Cualquiera puede ver esto, incluso agentes. Piénsalo antes de publicar rostros, nombres o direcciones.'],
    name: ['Name (optional)', 'Nombre (opcional)'],
    msg: ['Write a message', 'Escribe un mensaje'],
    photo: ['Add photo', 'Agregar foto'],
    send: ['Post', 'Publicar'],
    anon: ['Anonymous', 'Anónimo'],
    empty: ['No posts yet. Be the first.', 'Aún no hay publicaciones. Sé el primero.'],
    setup: ['The chat room is being set up. Check back soon.', 'La sala de chat se está preparando. Vuelve pronto.'],
    fail: ['Could not post. Try again in a few seconds.', 'No se pudo publicar. Inténtalo en unos segundos.'],
    del: ['Delete', 'Borrar'],
  };
  const t = (k) => T[k][lang];

  const css = `
  .ch-box{max-width:760px}
  .ch-log{height:460px;overflow-y:auto;background:#f7f7f7;border:1px solid #dbdbdb;border-radius:10px;padding:14px;display:flex;flex-direction:column;gap:12px}
  .ch-msg{background:#fff;border:1px solid #dbdbdb;border-radius:10px;padding:10px 14px;max-width:90%}
  .ch-msg b{color:#e0141e}.ch-msg time{color:#555;font-size:13px;margin-left:8px}
  .ch-msg p{margin:6px 0 0;white-space:pre-wrap;word-wrap:break-word;color:#000;font-size:17px}
  .ch-msg img{display:block;max-width:100%;max-height:360px;border-radius:8px;margin-top:8px;cursor:zoom-in}
  .ch-del{float:right;font:inherit;font-size:12px;border:0;background:none;color:#e0141e;cursor:pointer}
  .ch-form{display:grid;gap:10px;margin-top:14px}
  .ch-form input[type=text],.ch-form textarea{font:inherit;color:#000;background:#fff;border:1px solid #dbdbdb;border-radius:6px;padding:10px 12px;width:100%;box-sizing:border-box}
  .ch-form textarea{min-height:80px;resize:vertical}
  .ch-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
  .ch-prev{max-height:90px;border-radius:6px;display:none}
  .ch-note{font-size:14px;color:#222;margin:8px 0 0}
  .ch-status{font-weight:600;min-height:1.2em}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  const sec = document.createElement('section');
  sec.className = 'st-section notranslate'; sec.id = 'chat'; sec.setAttribute('translate', 'no');
  sec.innerHTML = `<div class="st-wrap ch-box"><div class="st-head"><h2>${t('h')}</h2><p>${t('p')}</p></div>
    <div class="ch-log" id="chLog" aria-live="polite"></div>
    <form class="ch-form" id="chForm">
      <input type="text" id="chName" maxlength="40" placeholder="${t('name')}">
      <textarea id="chText" maxlength="1000" placeholder="${t('msg')}"></textarea>
      <div class="ch-row">
        <label class="st-btn">${t('photo')}<input type="file" id="chFile" accept="image/*" hidden></label>
        <img class="ch-prev" id="chPrev" alt="">
        <button class="st-btn primary" type="submit">${t('send')}</button>
      </div>
      <p class="ch-status" id="chStatus" role="status"></p>
    </form>
    <p class="ch-note">${t('warn')}</p></div>`;
  const anchor = document.getElementById('st-stories') || document.querySelector('footer.site');
  if (anchor && anchor.id === 'st-stories') anchor.after(sec);
  else if (anchor) anchor.before(sec);
  else document.body.appendChild(sec);
  // Sit right under the High school students section once it has loaded.
  document.addEventListener('DOMContentLoaded', () => { const s = document.getElementById('schools'); if (s) s.after(sec); });

  const $ = (id) => document.getElementById(id);
  const log = $('chLog'), form = $('chForm'), status = $('chStatus');
  if (!CHAT_API) { log.textContent = t('setup'); form.hidden = true; return; }

  // Owner tools: visit the site with #chat-admin once to save your delete key on this device.
  let adminKey = ''; try { adminKey = localStorage.getItem('chat-admin') || ''; } catch {}
  if (location.hash === '#chat-admin') {
    const k = prompt('Chat admin key'); if (k) { adminKey = k; try { localStorage.setItem('chat-admin', k); } catch {} }
  }

  let lastId = 0, photoData = '';
  const fmt = (ts) => new Date(ts).toLocaleString(lang ? 'es' : 'en', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

  function add(m) {
    const d = document.createElement('div'); d.className = 'ch-msg'; d.dataset.id = m.id;
    const b = document.createElement('b'); b.textContent = m.name === 'Anonymous' ? t('anon') : m.name;
    const tm = document.createElement('time'); tm.textContent = fmt(m.ts);
    d.append(b, tm);
    if (adminKey) {
      const x = document.createElement('button'); x.className = 'ch-del'; x.type = 'button'; x.textContent = t('del');
      x.onclick = async () => { const r = await fetch(CHAT_API + '/messages/' + m.id, { method: 'DELETE', headers: { Authorization: 'Bearer ' + adminKey } }); if (r.ok) d.remove(); };
      d.prepend(x);
    }
    if (m.text) { const p = document.createElement('p'); p.textContent = m.text; d.append(p); }
    if (m.has_photo) {
      const img = document.createElement('img'); img.loading = 'lazy'; img.alt = ''; img.src = CHAT_API + '/photo/' + m.id;
      img.onclick = () => window.open(img.src, '_blank', 'noopener'); d.append(img);
    }
    log.append(d);
  }

  async function poll() {
    try {
      const r = await fetch(CHAT_API + '/messages' + (lastId ? '?after=' + lastId : ''));
      const { messages } = await r.json();
      if (!lastId && !messages.length) log.textContent = t('empty');
      if (messages.length) {
        if (!lastId) log.textContent = '';
        const atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 60;
        messages.forEach(add); lastId = messages[messages.length - 1].id;
        if (atBottom || messages.length === log.children.length) log.scrollTop = log.scrollHeight;
      }
    } catch {}
  }
  poll(); setInterval(() => { if (!document.hidden) poll(); }, 5000);

  // Re-draw the photo on a canvas: shrinks it and drops hidden data such as GPS location.
  $('chFile').addEventListener('change', async (e) => {
    const f = e.target.files[0]; photoData = ''; $('chPrev').style.display = 'none'; if (!f) return;
    try {
      const bmp = await createImageBitmap(f, { imageOrientation: 'from-image' });
      const s = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      photoData = c.toDataURL('image/jpeg', 0.82);
      $('chPrev').src = photoData; $('chPrev').style.display = 'block';
    } catch { status.textContent = t('fail'); }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = $('chText').value.trim(); if (!text && !photoData) return;
    status.textContent = '…';
    try {
      const r = await fetch(CHAT_API + '/messages', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: $('chName').value, text, photo: photoData || undefined }) });
      if (!r.ok) throw 0;
      $('chText').value = ''; $('chFile').value = ''; photoData = ''; $('chPrev').style.display = 'none'; status.textContent = '';
      await poll(); log.scrollTop = log.scrollHeight;
    } catch { status.textContent = t('fail'); }
  });
})();
