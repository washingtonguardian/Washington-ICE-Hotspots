// Voice: ask the site a question out loud (or type it) and hear the answer read back.
// Uses only the browser's own speech features. Answers come only from this site's files.
(function () {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const TTS = 'speechSynthesis' in window ? window.speechSynthesis : null;
  const ES = (() => { try { return localStorage.getItem('site-lang') === 'es'; } catch (e) { return false; } })();
  const LANG = ES ? 'es-US' : 'en-US';
  const T = {
    btn: ['Ask out loud', 'Pregunta en voz alta'],
    head: ['Talk to this site', 'Habla con este sitio'],
    priv: ['When you tap the mic, your browser turns your words into text. Chrome and Edge send the sound to Google or Microsoft to do that, and Safari may send it to Apple. This site never receives or saves your voice. Typing a question works too, and it stays on your device.',
      'Cuando tocas el micrófono, tu navegador convierte tus palabras en texto. Chrome y Edge envían el sonido a Google o Microsoft para hacerlo, y Safari puede enviarlo a Apple. Este sitio nunca recibe ni guarda tu voz. También puedes escribir tu pregunta, y se queda en tu dispositivo.'],
    noMic: ['This browser can\'t listen, but you can type a question and hear the answer.', 'Este navegador no puede escuchar, pero puedes escribir una pregunta y oír la respuesta.'],
    noTts: ['This browser can\'t read aloud. Answers show as text.', 'Este navegador no puede leer en voz alta. Las respuestas se muestran como texto.'],
    talk: ['Tap and talk', 'Toca y habla'],
    listening: ['Listening… tap to stop', 'Escuchando… toca para parar'],
    type: ['Or type a question', 'O escribe una pregunta'],
    ask: ['Ask', 'Preguntar'],
    stop: ['Stop reading', 'Dejar de leer'],
    close: ['Close', 'Cerrar'],
    you: ['You said', 'Dijiste'],
    try: ['Try saying', 'Prueba a decir'],
    micErr: ['The mic didn\'t work. Check that this site may use the microphone, or type instead.', 'El micrófono no funcionó. Revisa que este sitio pueda usar el micrófono, o escribe.'],
    heard: ['I didn\'t hear anything. Tap the mic and try again.', 'No escuché nada. Toca el micrófono e inténtalo otra vez.'],
  };
  const SUGG = ES
    ? ['¿Cuál es el último reporte?', '¿Cuántos reportes hay en Kent?', '¿Cuáles son mis derechos?', 'Lee esta sección', 'Ayuda']
    : ['What\'s the latest sighting?', 'How many reports in Kent?', 'What are my rights?', 'Read this section', 'What can I say?'];
  const t = (k) => T[k][ES ? 1 : 0];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  // ---------- Data (the site's own files only) ----------
  // combine.js hands every reader of data.json the same merged list the rest of the page counts
  // (site reports + StopICE + plate tracker + confirmed whistle alerts), so the numbers match the page.
  let data = [];
  const ready = fetch('data.json').then((r) => r.json()).then((d) => { data = Array.isArray(d) ? d : []; }).catch(() => {});
  const fold = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const day = (iso) => { const d = new Date(iso + 'T12:00:00Z'); return isNaN(d) ? iso : d.toLocaleDateString(LANG, { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }); };
  const byDate = () => data.slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const towns = () => [...new Set(data.map((x) => x.town).filter(Boolean))].sort((a, b) => b.length - a.length);
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  const isUnconf = (x) => /unconfirmed|^stopice/i.test(x.source_kind || '');
  const kind = (x) => {
    const k = x.source_kind || '';
    if (k === 'StopICE report') return ES ? 'StopICE, no confirmado' : 'StopICE, not confirmed';
    if (k === 'StopICE plate sighting') return ES ? 'rastreador de placas de StopICE, no confirmado' : 'StopICE plate tracker, not confirmed';
    if (k === 'Whistle alert') return ES ? 'alerta del silbato, confirmada' : 'whistle alert, confirmed';
    if (!ES) return (x.source_kind || '').replace(/\s*\(unconfirmed\)/i, ', not confirmed').toLowerCase();
    const m = { 'community alert (unconfirmed)': 'alerta comunitaria, no confirmada', 'news report': 'noticia', 'eyewitness report': 'reporte de testigo', 'court record': 'registro judicial', 'listing only (unconfirmed)': 'solo listado, no confirmado', 'video by attorney': 'video de un abogado' };
    return m[fold(x.source_kind)] || x.source_kind || '';
  };
  const what = (x) => {
    if (x.source_kind === 'StopICE report') return (ES ? 'avistamiento reportado' : 'sighting reported') + (x.place ? (ES ? ' en ' : ' at ') + x.place : '');
    if (x.source_kind === 'StopICE plate sighting') return (ES ? 'vehículo visto' : 'vehicle sighted') + (x.place ? (ES ? ' en ' : ' at ') + x.place : '');
    if (x.source_kind === 'Whistle alert') return ES ? 'alguien usó el silbato' : 'someone used the whistle';
    if (!ES) return (x.title || 'Report').toLowerCase();
    const m = { 'arrest reported': 'arresto reportado', 'raid reported': 'redada reportada', 'enforcement action': 'operativo', 'detention reported': 'detención reportada' };
    return m[fold(x.title)] || x.title || 'reporte';
  };
  const placeOf = (x) => (x.place_type && x.place_type !== 'Not given' && !ES ? ' at a ' + x.place_type.toLowerCase() : '');
  const say1 = (x) => ES
    ? `${day(x.date)}, en ${x.town}: ${what(x)}. Fuente: ${kind(x)}.`
    : `${day(x.date)}, in ${x.town}: ${what(x)}${placeOf(x)}. Source: ${kind(x)}.`;

  // ---------- Answers ----------
  function latest() {
    const d = byDate()[0];
    return d ? (ES ? 'El reporte más reciente: ' : 'The newest report: ') + say1(d) : (ES ? 'Todavía no hay reportes.' : 'There are no reports yet.');
  }
  function town(name, q) {
    const list = byDate().filter((x) => x.town === name);
    if (!list.length) return ES ? `No hay reportes de ${name} en este sitio.` : `This site has no reports for ${name}.`;
    let out = ES
      ? `${name} tiene ${plural(list.length, 'reporte', 'reportes')} en este sitio.`
      : `${name} has ${plural(list.length, 'report', 'reports')} on this site.`;
    const un = list.filter(isUnconf).length;
    if (list.length && un) out += ES ? ` ${un} de ellos no están confirmados.` : ` ${un} of them ${un === 1 ? 'is' : 'are'} not confirmed.`;
    out += (ES ? ' El más reciente: ' : ' The newest: ') + say1(list[0]);
    return out;
  }
  function recent(days) {
    const cut = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
    const list = byDate().filter((x) => x.date >= cut);
    let out = ES
      ? `En los últimos ${days} días hay ${plural(list.length, 'reporte', 'reportes')} en este sitio.`
      : `In the last ${days} days there ${list.length === 1 ? 'is' : 'are'} ${plural(list.length, 'report', 'reports')} on this site.`;
    list.slice(0, 3).forEach((x) => { out += ' ' + say1(x); });
    if (!list.length && data.length) out += (ES ? ' El más reciente es del ' : ' The newest one is from ') + day(byDate()[0].date) + '.';
    return out;
  }
  function top() {
    const c = {}; data.forEach((x) => { c[x.town] = (c[x.town] || 0) + 1; });
    const r = Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 3);
    if (!r.length) return ES ? 'Todavía no hay reportes.' : 'There are no reports yet.';
    return (ES ? 'Los pueblos con más reportes son ' : 'The towns with the most reports are ') +
      r.map(([n, k]) => `${n}, ${k}`).join('; ') + (ES ? '. Son reportes pasados, no una predicción.' : '. These are past reports, not a prediction.');
  }
  function total() {
    const un = data.filter(isUnconf).length;
    return ES
      ? `El sitio tiene ${data.length} reportes de ${towns().length} pueblos de Washington. ${un} no están confirmados.`
      : `The site has ${data.length} reports from ${towns().length} Washington towns. ${un} of them are not confirmed.`;
  }
  const RIGHTS = ES
    ? 'Tus derechos. Mantén la calma y deja tus manos a la vista. Di: elijo guardar silencio, y pide un abogado. No abras la puerta a menos que te muestren una orden firmada por un juez. No firmes nada ni contestes preguntas sobre tu estatus migratorio. No corras, no te resistas y no mientas. Si eres testigo, graba desde una distancia segura. Para ayuda, llama a la línea de WAISN al 1 8 4 4, 7 2 4, 3 7 3 7. Si alguien está herido, llama al 911.'
    : 'Your rights. Stay calm and keep your hands where agents can see them. Say: I choose to remain silent, and ask for a lawyer. Don\'t open your door unless agents show a warrant signed by a judge. Don\'t sign anything or answer questions about immigration status. Don\'t run, resist, or lie. If you are a bystander, film from a safe distance. For help, call the WAISN hotline at 1 8 4 4, 7 2 4, 3 7 3 7. Call 911 if anyone is hurt.';
  const HELP = ES
    ? 'Puedes preguntar: cuál es el último reporte; cuántos reportes hay en un pueblo, por ejemplo Auburn; qué pasó esta semana; dónde hay más reportes; cuáles son mis derechos; qué hace el silbato. También puedes decir: ve a las cámaras, ve al mapa, ve a reportar, lee esta sección, o para.'
    : 'You can ask: what\'s the latest sighting; how many reports in a town, like Auburn; what happened this week; where are the most reports; what are my rights; what does the whistle do. You can also say: go to cameras, go to the map, go to report a sighting, read this section, or stop.';

  const SECTIONS = [
    [/camera|camara/, 'cameras'], [/\bmap|mapa/, 'map3d', 'towns'], [/report a|reportar|report form|submit/, 'report'],
    [/every report|all reports|list|lista|todos los reportes/, 'list'], [/find someone|detained|locat|detenid|buscar a/, 'locate'],
    [/plate|placa|car\b|carro/, 'plates'], [/stor(y|ies)|historia/, 'st-stories'], [/help|ayuda legal|lawyer|abogado/, 'help'],
    [/whistle|silbato/, 'whistle'], [/pattern|patron/, 'patterns'], [/outlook|pronostico/, 'outlook'], [/top|inicio|beginning/, 'top'],
  ];
  const hText = (h) => [...h.childNodes].filter((n) => !(n.nodeType === 1 && n.matches('button, .hs-x, [aria-hidden="true"]'))).map((n) => n.textContent).join('').trim();
  function go(q) {
    for (const [re, ...ids] of SECTIONS) {
      if (!re.test(q)) continue;
      const el = ids.map((i) => document.getElementById(i)).find((e) => e && !e.hidden);
      if (!el) continue;
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      const h = el.querySelector('h2');
      return (ES ? 'Abriendo ' : 'Going to ') + (h ? hText(h) : (ES ? 'esa sección' : 'that section')) + '.';
    }
    return null;
  }
  function readHere() {
    const secs = [...document.querySelectorAll('main section, .st-section')].filter((s) => !s.hidden && s.offsetParent && s.querySelector('h2'));
    let best = null, bd = 1e9;
    secs.forEach((s) => { const r = s.getBoundingClientRect(); if (r.bottom < 80 || r.top > innerHeight) return; const d = Math.abs(r.top - 80); if (d < bd) { bd = d; best = s; } });
    if (!best) return ES ? 'No encuentro una sección para leer aquí.' : 'I can\'t find a section to read here.';
    const parts = [...best.querySelectorAll('h2, h3, p, li')].filter((e) => e.offsetParent && !e.closest('.vo-panel')).map((e) => (e.tagName === 'H2' ? hText(e) : e.innerText).trim()).filter(Boolean);
    let txt = parts.join('. ').replace(/\.\s*\./g, '.');
    if (txt.length > 1500) txt = txt.slice(0, 1500).replace(/\s\S*$/, '') + '…';
    return txt;
  }

  function answer(raw) {
    const q = fold(raw).replace(/[¿?¡!.,]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!q) return HELP;
    if (/^(stop|para|parar|callate|quiet|silence|enough|basta)\b/.test(q)) return '';
    if (/what can i (say|ask)|^help$|^ayuda$|que puedo (decir|preguntar)|commands|comandos/.test(q)) return HELP;
    if (/right|derecho|what do i do|que hago|warrant|orden judicial|remain silent|silencio/.test(q)) return RIGHTS;
    if (/what does the whistle|whistle do|que hace el silbato/.test(q)) {
      const el = document.getElementById('whistle'); const p = el && el.querySelector('p');
      return p ? p.innerText.trim() : RIGHTS;
    }
    if (/^(go to|open|show|take me|scroll|abre|ve a|ir a|muestra|llevame)/.test(q)) { const g = go(q); if (g) return g; }
    if (/read (this|the|it|aloud|out)|lee (esta|esto|la)|leer/.test(q)) return readHere();
    const tw = towns().find((n) => new RegExp('\\b' + fold(n) + '\\b').test(q));
    if (tw) return town(tw, q);
    if (/today|this week|past week|last week|recent|hoy|esta semana|ultima semana|recientes/.test(q)) return recent(7);
    if (/this month|este mes/.test(q)) return recent(30);
    if (/latest|newest|last (sighting|report)|most recent|new sighting|any (ice|sighting)|ultimo|mas reciente|nuevo/.test(q)) return latest();
    if (/most|where|top|worst|hotspot|mas reportes|donde/.test(q)) return top();
    if (/how many|total|count|number|cuantos|cuantas/.test(q)) return total();
    const g = go(q); if (g) return g;
    return (ES ? 'No entendí eso. ' : 'I didn\'t understand that. ') + HELP;
  }

  // ---------- Speaking ----------
  let voice = null;
  function pickVoice() {
    if (!TTS) return;
    const vs = TTS.getVoices().filter((v) => v.lang && v.lang.toLowerCase().startsWith(ES ? 'es' : 'en'));
    voice = vs.find((v) => v.localService && /us/i.test(v.lang)) || vs.find((v) => v.localService) || vs.find((v) => /us/i.test(v.lang)) || vs[0] || null;
  }
  if (TTS) { pickVoice(); TTS.addEventListener && TTS.addEventListener('voiceschanged', pickVoice); }
  function speak(text) {
    if (!TTS) return;
    TTS.cancel();
    if (!text) return;
    // Chrome cuts off long utterances, so queue one sentence at a time.
    const chunks = text.match(/[^.!?;:]+[.!?;:]*\s*/g) || [text];
    chunks.forEach((c) => {
      const u = new SpeechSynthesisUtterance(c.trim());
      u.lang = LANG; if (voice) u.voice = voice; u.rate = 1;
      TTS.speak(u);
    });
  }

  // Shared with schools-widget.js so its read-aloud buttons use this same voice.
  window.siteVoice = { speak: speak, stop: () => { if (TTS) TTS.cancel(); } };

  // ---------- UI ----------
  const RED = '#e0141e';
  const css = document.createElement('style');
  css.textContent = `
.vo-fab{position:fixed;left:16px;bottom:90px;z-index:2500;display:flex;align-items:center;gap:8px;font:inherit;font-weight:800;font-size:.9rem;color:#fff;background:#111;border:2px solid #fff;border-radius:999px;padding:10px 16px 10px 12px;cursor:pointer;box-shadow:0 10px 28px -10px rgba(0,0,0,.6)}
.vo-fab svg{width:22px;height:22px;flex:none}
html.lf .vo-fab{bottom:calc(var(--lf-tabs-h) + 90px + env(safe-area-inset-bottom, 0px))}
html.lf:not([data-lf="ice"]) .vo-fab,html.lf:not([data-lf="ice"]) .vo-panel{display:none!important}
.vo-panel{position:fixed;left:16px;bottom:16px;z-index:3500;width:min(400px,calc(100vw - 32px));max-height:calc(100dvh - 32px);overflow:auto;background:#fff;color:#111;border:1px solid #dbdbdb;border-radius:18px;box-shadow:0 20px 60px rgba(0,0,0,.35);padding:16px 16px 14px;font-size:16px;line-height:1.4;box-sizing:border-box}
html.lf .vo-panel{bottom:calc(var(--lf-tabs-h) + 16px + env(safe-area-inset-bottom, 0px));max-height:calc(100dvh - var(--lf-tabs-h) - 32px)}
.vo-panel[hidden],.vo-fab[hidden]{display:none}
.vo-top{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:8px}
.vo-top h2{font-size:1.15rem;margin:0}
.vo-x{font:inherit;font-size:.85rem;border:1px solid #ddd;background:#fff;border-radius:999px;padding:4px 10px;cursor:pointer;color:#333}
.vo-priv{font-size:.86rem;color:#333;background:#f5f5f5;border-radius:10px;padding:10px 12px;margin:0 0 12px}
.vo-mic{width:100%;display:flex;align-items:center;justify-content:center;gap:10px;font:inherit;font-weight:800;font-size:1.05rem;color:#fff;background:${RED};border:0;border-radius:14px;padding:14px;cursor:pointer}
.vo-mic svg{width:24px;height:24px}
.vo-mic.on{background:#111;animation:voPulse 1.2s ease-in-out infinite}
@keyframes voPulse{50%{box-shadow:0 0 0 8px rgba(224,20,30,.25)}}
.vo-form{display:flex;gap:8px;margin-top:10px}
.vo-form input{flex:1;min-width:0;font:inherit;color:#111;background:#fff;border:1px solid #ccc;border-radius:10px;padding:10px 12px}
.vo-form button,.vo-stop{font:inherit;font-weight:700;border:1px solid #111;background:#111;color:#fff;border-radius:10px;padding:10px 14px;cursor:pointer}
.vo-stop{background:#fff;color:#111;margin-top:10px}
.vo-chips{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 0}
.vo-chips span{font-size:.8rem;color:#555;width:100%}
.vo-chips button{font:inherit;font-size:.85rem;border:1px solid #ddd;background:#fafafa;color:#111;border-radius:999px;padding:5px 10px;cursor:pointer}
.vo-q{font-size:.85rem;color:#555;margin:12px 0 2px}
.vo-a{margin:0;white-space:pre-wrap}
.vo-note{font-size:.82rem;color:#555;margin:8px 0 0}
html:not(.vo-past) .vo-fab{display:none}
html.lf .vo-fab{background:var(--lf-surface2);border-color:var(--lf-line);color:var(--lf-text);font-family:var(--lf-font)}
html.lf .vo-panel{background:var(--lf-surface);color:var(--lf-text);border-color:var(--lf-line);font-family:var(--lf-font)}
html.lf .vo-priv{background:var(--lf-bg2);color:var(--lf-muted)}
html.lf .vo-x,html.lf .vo-chips button,html.lf .vo-stop{background:var(--lf-bg2);color:var(--lf-text);border-color:var(--lf-line)}
html.lf .vo-form input{background:var(--lf-bg2);color:var(--lf-text);border-color:var(--lf-line)}
html.lf .vo-form button{background:var(--lf-accent);border-color:var(--lf-accent);color:#0b0f1d}
html.lf .vo-chips span,html.lf .vo-q,html.lf .vo-note{color:var(--lf-muted)}
@media (prefers-reduced-motion: reduce){.vo-mic.on{animation:none}}`;
  document.head.appendChild(css);

  const MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8"/></svg>';
  const fab = document.createElement('button');
  fab.type = 'button'; fab.className = 'vo-fab'; fab.innerHTML = MIC + '<span>' + esc(t('btn')) + '</span>';
  fab.setAttribute('aria-haspopup', 'dialog');

  const panel = document.createElement('div');
  panel.className = 'vo-panel'; panel.hidden = true;
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', t('head'));
  panel.setAttribute('data-lenis-prevent', '');
  panel.innerHTML = `
  <div class="vo-top"><h2>${esc(t('head'))}</h2><button type="button" class="vo-x">${esc(t('close'))}</button></div>
  ${SR ? `<p class="vo-priv">${esc(t('priv'))}</p><button type="button" class="vo-mic">${MIC}<span>${esc(t('talk'))}</span></button>` : `<p class="vo-priv">${esc(t('noMic'))}</p>`}
  <form class="vo-form"><input type="text" maxlength="200" placeholder="${esc(t('type'))}" aria-label="${esc(t('type'))}" enterkeyhint="send"><button type="submit">${esc(t('ask'))}</button></form>
  <div class="vo-chips"><span>${esc(t('try'))}:</span>${SUGG.map((s) => `<button type="button">${esc(s)}</button>`).join('')}</div>
  <p class="vo-q" hidden></p>
  <p class="vo-a" aria-live="polite"></p>
  ${TTS ? `<button type="button" class="vo-stop" hidden>${esc(t('stop'))}</button>` : `<p class="vo-note">${esc(t('noTts'))}</p>`}`;
  document.body.appendChild(fab); document.body.appendChild(panel);
  // Keep the first screen clear, like the app button: the voice button shows once the visitor scrolls past the opening.
  const past = () => document.documentElement.classList.toggle('vo-past', scrollY > innerHeight * 0.6);
  addEventListener('scroll', past, { passive: true }); past();

  const $ = (s) => panel.querySelector(s);
  const qEl = $('.vo-q'), aEl = $('.vo-a'), stopBtn = $('.vo-stop'), mic = $('.vo-mic'), input = $('.vo-form input');

  function show(open) {
    panel.hidden = !open; fab.hidden = open;
    if (open) (mic || input).focus(); else { if (TTS) TTS.cancel(); listenStop(); fab.focus(); }
  }
  function run(text) {
    ready.then(() => {
      qEl.hidden = false; qEl.textContent = t('you') + ': “' + text + '”';
      const a = answer(text);
      aEl.textContent = a || '';
      speak(a);
      if (stopBtn) stopBtn.hidden = !a;
    });
  }

  fab.addEventListener('click', () => show(true));
  $('.vo-x').addEventListener('click', () => show(false));
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') show(false); });
  $('.vo-form').addEventListener('submit', (e) => { e.preventDefault(); const v = input.value.trim(); if (v) { run(v); input.value = ''; } });
  $('.vo-chips').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) run(b.textContent); });
  if (stopBtn) stopBtn.addEventListener('click', () => { TTS.cancel(); stopBtn.hidden = true; });

  // ---------- Listening ----------
  let rec = null, got = false;
  function listenStop() { if (rec) { try { rec.abort(); } catch (e) {} rec = null; } if (mic) { mic.classList.remove('on'); mic.querySelector('span').textContent = t('talk'); } }
  if (mic) mic.addEventListener('click', () => {
    if (rec) { try { rec.stop(); } catch (e) {} return; }
    if (TTS) TTS.cancel();
    got = false;
    rec = new SR();
    rec.lang = LANG; rec.interimResults = true; rec.maxAlternatives = 1; rec.continuous = false;
    rec.onresult = (e) => {
      const r = e.results[e.results.length - 1];
      const txt = r[0].transcript;
      qEl.hidden = false; qEl.textContent = t('you') + ': “' + txt + '”';
      if (r.isFinal) { got = true; run(txt); }
    };
    rec.onerror = (e) => { if (e.error !== 'aborted' && e.error !== 'no-speech') { aEl.textContent = t('micErr'); } };
    rec.onend = () => { if (!got && rec) aEl.textContent = aEl.textContent || t('heard'); rec = null; listenStop(); };
    try { rec.start(); mic.classList.add('on'); mic.querySelector('span').textContent = t('listening'); }
    catch (e) { rec = null; aEl.textContent = t('micErr'); }
  });
})();
