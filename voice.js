// Voice: ask the site a question out loud (or type it) and hear the answer read back.
// Answers come only from this site's files. Published English and Spanish text is read by a natural voice (Cloudflare) through the wa-voice Worker.
// Chat, stories, address checks and other personal sections always use the device's own voice, and so does everything if the Worker is down.
(function () {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const TTS = 'speechSynthesis' in window ? window.speechSynthesis : null;
  const VOICE_API = 'https://wa-voice.wa-guardian.workers.dev'; // '' turns the natural voice off
  const ES = (() => { try { return localStorage.getItem('site-lang') === 'es'; } catch (e) { return false; } })();
  const LANG = ES ? 'es-US' : 'en-US';
  const T = {
    btn: ['Ask', 'Preguntar'],
    read: ['Listen', 'Escuchar'],
    silent: ['No sound came out. Turn up the volume and take the phone off silent. If it stays quiet, this device has no reading voice installed.', 'No salió sonido. Sube el volumen y quita el modo silencio. Si sigue sin sonar, este dispositivo no tiene una voz de lectura instalada.'],
    allow: ['If your browser asks, allow the microphone.', 'Si tu navegador lo pide, permite el micrófono.'],
    blocked: ['The microphone is blocked for this site. Allow it in your browser settings, or type your question.', 'El micrófono está bloqueado para este sitio. Permítelo en los ajustes del navegador, o escribe tu pregunta.'],
    net: ['Your browser could not reach its speech service. Check your connection, or type your question.', 'Tu navegador no pudo conectar con su servicio de voz. Revisa tu conexión, o escribe tu pregunta.'],
    noDev: ['No microphone was found. Plug one in, or type your question.', 'No se encontró un micrófono. Conecta uno, o escribe tu pregunta.'],
    head: ['Talk to this site', 'Habla con este sitio'],
    priv: ['When you tap the mic, your browser turns your words into text. Chrome and Edge send the sound to Google or Microsoft to do that, and Safari may send it to Apple. This site never receives or saves your voice. Typing a question works too, and your question stays on your device. To read answers and public sections aloud, their English or Spanish text goes to this site\'s server at Cloudflare, which turns it into speech. Chat, stories and address checks are read by your own device.',
      'Cuando tocas el micrófono, tu navegador convierte tus palabras en texto. Chrome y Edge envían el sonido a Google o Microsoft para hacerlo, y Safari puede enviarlo a Apple. Este sitio nunca recibe ni guarda tu voz. También puedes escribir tu pregunta, y tu pregunta se queda en tu dispositivo. Para leer en voz alta las respuestas y las secciones públicas, su texto pasa por el servidor de este sitio en Cloudflare, que lo convierte en voz. El chat, las historias y las búsquedas de direcciones los lee tu propio dispositivo.'],
    noMic: ['This browser can\'t listen, but you can type a question and hear the answer.', 'Este navegador no puede escuchar, pero puedes escribir una pregunta y oír la respuesta.'],
    noTts: ['This browser can\'t read aloud. Answers show as text.', 'Este navegador no puede leer en voz alta. Las respuestas se muestran como texto.'],
    talk: ['Tap and talk', 'Toca y habla'],
    listening: ['Listening… tap when done', 'Escuchando… toca al terminar'],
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
  // (site reports + StopICE + confirmed whistle alerts), so the numbers match the page.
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
    if (k === 'Whistle alert') return ES ? 'alerta del silbato, confirmada' : 'whistle alert, confirmed';
    if (!ES) return (x.source_kind || '').replace(/\s*\(unconfirmed\)/i, ', not confirmed').toLowerCase();
    const m = { 'community alert (unconfirmed)': 'alerta comunitaria, no confirmada', 'news report': 'noticia', 'eyewitness report': 'reporte de testigo', 'court record': 'registro judicial', 'listing only (unconfirmed)': 'solo listado, no confirmado', 'video by attorney': 'video de un abogado' };
    return m[fold(x.source_kind)] || x.source_kind || '';
  };
  const what = (x) => {
    if (x.source_kind === 'StopICE report') return (ES ? 'avistamiento reportado' : 'sighting reported') + (x.place ? (ES ? ' en ' : ' at ') + x.place : '');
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
    ? 'Tus derechos. Mantén la calma y deja tus manos a la vista. Di: elijo guardar silencio, y pide un abogado. No abras la puerta a menos que te muestren una orden firmada por un juez. No firmes nada ni contestes preguntas sobre tu estatus migratorio. No corras, no te resistas y no mientas. Si eres testigo, graba desde una distancia segura. Para ayuda, manda un mensaje a la línea de WAISN al 1 8 4 4, 7 2 4, 3 7 3 7, de lunes a viernes de 7 a 2. Si alguien está herido, llama al 911.'
    : 'Your rights. Stay calm and keep your hands where agents can see them. Say: I choose to remain silent, and ask for a lawyer. Don\'t open your door unless agents show a warrant signed by a judge. Don\'t sign anything or answer questions about immigration status. Don\'t run, resist, or lie. If you are a bystander, film from a safe distance. For help, text the WAISN hotline at 1 8 4 4, 7 2 4, 3 7 3 7, weekdays from 7 to 2. Call 911 if anyone is hurt.';
  const HELP = ES
    ? 'Puedes preguntar: cuál es el último reporte; cuántos reportes hay en un pueblo, por ejemplo Auburn; qué pasó esta semana; dónde hay más reportes; cuáles son mis derechos; dónde hay ayuda en un pueblo, por ejemplo Yakima; qué hace el silbato. También puedes decir: ve a las cámaras, ve al mapa, ve a reportar, busca un agente, lee esta sección, más despacio, repite, o para.'
    : 'You can ask: what\'s the latest sighting; how many reports in a town, like Auburn; what happened this week; where are the most reports; what are my rights; where can I get help in a town, like Yakima; what does the whistle do. You can also say: go to cameras, go to the map, go to report a sighting, open the officer check, read this section, slower, repeat, or stop.';

  // [what was said, the section ids to try]. A value ending in .html is its own page; app-... is one of the app's screens.
  const SECTIONS = [
    [/officer|police misconduct|badge|\bagente|policia/, 'officer-check.html'],
    [/\bincidents?\b|incidentes/, 'app-incidents'], [/\bcircle\b|circulo/, 'app-circle'], [/\balerts?\b|alertas/, 'app-alerts'],
    [/stop ?ice|stop eyes/, 'stopice'],
    [/camera|camara/, 'cameras'], [/\bmap\b|\bmapa\b/, 'map3d', 'towns'], [/report (a|an|ice|it)\b|reportar|report form|submit/, 'report'],
    [/every report|all (the )?reports|\blist\b|\blista\b|todos los reportes/, 'list'], [/find someone|detained|\blocat|detenid|buscar a/, 'locate'],
    [/plate|placa|\bcar\b|\bcarro|\bauto\b/, 'plates'], [/\bstor(y|ies)\b|historia/, 'st-stories'], [/school|student|escuela|estudiante/, 'schools'],
    [/\bchat\b/, 'chat'], [/\baddress\b|direccion/, 'area'], [/near me|cerca de mi/, 'near-me'],
    [/\brights\b|derechos/, 'rights'], [/where.*help|help near|office|oficina|donde.*ayuda|lawyer|abogado/, 'help-near', 'help'], [/\bhelp\b|hotline|\bayuda\b/, 'help'], [/whistle|silbato/, 'whistle'], [/pattern|patron/, 'patterns'],
    [/outlook|forecast|pronostico/, 'outlook'], [/\btowns?\b|\bcities\b|ciudades|pueblos/, 'towns'], [/\btotals?\b|totales/, 'totals'],
    [/\btop\b|\bhome\b|inicio|beginning/, 'top'],
  ];
  const hText = (h) => [...h.childNodes].filter((n) => !(n.nodeType === 1 && n.matches('button, .hs-x, [aria-hidden="true"]'))).map((n) => n.textContent).join('').trim();
  const screenNow = () => (document.documentElement.classList.contains('lf') ? document.documentElement.dataset.lf || 'ice' : 'ice');
  const tab = (id) => document.querySelector('.lf-tab[data-tab="' + id + '"]');
  function jump(el) {
    const x = document.querySelector('.xp-close'), other = screenNow() !== 'ice';
    if (x) x.click();                       // a section is open full screen: close it first
    if (other && tab('ice')) tab('ice').click();
    setTimeout(() => {
      const root = document.documentElement, was = root.style.scrollBehavior;
      root.style.scrollBehavior = 'auto';
      if (el.id === 'top') scrollTo(0, 0); else el.scrollIntoView({ behavior: 'instant', block: 'start' });
      root.style.scrollBehavior = was;
      if (el.classList.contains('mo-in')) el.classList.add('mo-show');
    }, x ? 380 : other ? 120 : 0);
  }
  function go(q) {
    for (const [re, ...ids] of SECTIONS) {
      if (!re.test(q)) continue;
      if (/\.html$/.test(ids[0])) { setTimeout(() => { location.href = ids[0]; }, 900); return ES ? 'Abriendo la búsqueda de agentes.' : 'Opening the officer check.'; }
      if (ids[0].startsWith('app-')) {
        const b = tab(ids[0].slice(4)); if (!b) continue;
        b.click(); return (ES ? 'Abriendo ' : 'Opening ') + b.textContent.replace(/\d+/g, '').trim() + '.';
      }
      const el = ids.map((i) => document.getElementById(i)).find((e) => e && !e.hidden);
      if (!el) continue;
      jump(el);
      const h = el.querySelector('h2');
      return (ES ? 'Abriendo ' : 'Going to ') + (h && el.id !== 'top' ? hText(h) : el.id === 'top' ? (ES ? 'el inicio' : 'the top') : (ES ? 'esa sección' : 'that section')) + '.';
    }
    return null;
  }

  // The words of the section on screen: the one open full screen, the current app screen, or the one a third of the way down.
  const READ = 'h1, h2, h3, h4, p, li, blockquote, dt, dd, label';
  function sectionHere() {
    const open = document.querySelector('.xp-box > section'); if (open) return open;
    const scr = screenNow(); if (scr !== 'ice') return document.getElementById('lf-' + scr);
    const secs = [...document.querySelectorAll('.st-intro, main section, .st-section, section[id]')]
      .filter((s) => !s.hidden && s.getClientRects().length && !s.closest('.lf-screen') && s.querySelector('h1, h2'));
    const y = innerHeight / 3; let best = null, bd = 1e9;
    // The opening photo stays put behind the page, so ask what is actually on top at that spot first.
    for (const e of document.elementsFromPoint(innerWidth / 2, y)) {
      if (e.closest('.vo-panel, .lf-top')) continue;
      const s = secs.filter((x) => x.contains(e)).pop(); if (s) return s;
    }
    secs.forEach((s) => {
      const r = s.getBoundingClientRect(); if (r.height < 20 || r.bottom < 70 || r.top > innerHeight) return;
      const d = r.top <= y && r.bottom >= y ? 0 : Math.min(Math.abs(r.top - y), Math.abs(r.bottom - y));
      if (d < bd || (d === bd && best && best.contains(s))) { bd = d; best = s; }
    });
    return best;
  }
  function wordsOf(sec) {
    const all = [...sec.querySelectorAll(READ)].filter((e) => e.getClientRects().length && !e.closest('.vo-panel, button, form, svg, [aria-hidden="true"], .leaflet-container') && getComputedStyle(e).visibility !== 'hidden');
    const set = new Set(all), out = [];
    let len = 0;
    for (const e of all) {
      let p = e.parentElement; while (p && p !== sec && !set.has(p)) p = p.parentElement;
      if (p && p !== sec) continue;         // its words were read with the item around it
      const head = /^H\d$/.test(e.tagName);
      let w = e.innerText;
      e.querySelectorAll('button, .hs-x').forEach((x) => { if (x.innerText) w = w.replace(x.innerText, ''); });
      w = w.replace(/\s*\n+\s*/g, head ? ' ' : '. ').replace(/\s+/g, ' ').trim();
      if (!w) continue;
      out.push(/[.!?:]$/.test(w) ? w : w + '.');
      if ((len += w.length) > 6000) break;
    }
    return out.join(' ').replace(/([.!?:])(\s*\.)+/g, '$1');
  }
  // Only these sections, all published text, may be sent out to be read by the natural voice.
  const PUBLIC = ['top', 'help', 'rights', 'whistle', 'active', 'totals', 'outlook', 'patterns', 'towns', 'places', 'kinds', 'weekdays', 'hours', 'months', 'laws'];
  let pub = true; // may the last answer be sent out?
  function readHere() {
    const sec = sectionHere(), w = sec && wordsOf(sec);
    pub = !!sec && PUBLIC.includes(sec.id);
    return w || (ES ? 'No encuentro nada para leer aquí.' : 'I can\'t find anything to read here.');
  }

  // ---------- Understanding ----------
  const clean = (raw) => fold(raw).replace(/[’']/g, '').replace(/[^a-z0-9ñ ]/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/^((hey|hi|ok|okay|please|um|uh|so|can you|could you|will you|i want to|i want you to|id like to|lets|por favor|oye|puedes|quiero)\s+)+/, '');
  const dist = (a, b) => { // how many letters differ
    let p = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; }
    return p[b.length];
  };
  // What browsers often write when someone says these town names.
  const SOUNDS = { kent: ['cant', 'can', 'kant', 'kants', 'cent', 'ken'], seatac: ['sea tack', 'see tack', 'c tac', 'see tac'], auburn: ['a burn', 'all burn', 'oh burn'], everett: ['ever it', 'ever at'],
    renton: ['rent in', 'rent an', 'rented'], yakima: ['yak ima', 'jacket ma'], tukwila: ['tuck willa', 'to quila', 'tequila'], puyallup: ['pew all up', 'pull up', 'you all up'], tacoma: ['to coma', 'the coma'], lacey: ['lazy', 'lacy'], pasco: ['pascoe', 'pasta'], burien: ['berrien', 'burying'], spokane: ['spoken', 'spoke can'] };
  const exactTown = (q) => towns().find((n) => new RegExp('\\b' + clean(n) + '\\b').test(q));
  function findTown(q) {
    const hit = exactTown(q); if (hit) return hit;
    const m = q.match(/\b(?:in|near|around|about|for|en|de|cerca de)\s+(?!the\b|this\b|last\b|my\b|la\b|el\b|esta\b)(.+)$/); // only guess right after "in ...", so other words don't turn into towns
    if (!m) return null;
    const w = m[1].split(' ').slice(0, 3);
    for (let n = w.length; n; n--) {
      const said = w.slice(0, n).join(' '), tight = said.replace(/ /g, '');
      const t1 = towns().find((x) => (SOUNDS[clean(x)] || []).includes(said)); if (t1) return t1;
      const near = towns().map((x) => [x, clean(x).replace(/ /g, '')]).filter(([, k]) => k.length > 4 && k[0] === tight[0]).map(([x, k]) => [x, dist(k, tight), k.length >= 7 ? 2 : 1]).filter(([, d, max]) => d <= max).sort((a, b) => a[1] - b[1])[0];
      if (near) return near[0];
    }
    return null;
  }

  let lastAnswer = '', lastPub = true;
  // Returns the answer, '' for "stop", or null when it did not understand.
  function answer(raw) {
    const q = clean(raw);
    pub = true;
    if (!q) return null;
    if (/^(stop|para|parar|pare|callate|quiet|be quiet|silence|enough|basta|cancel|cancelar|shut up|never ?mind)\b(?! ?ice)/.test(q)) return '';
    if (/^(repeat|say (that|it) again|again|what was that|repite|otra vez)\b/.test(q)) { pub = lastPub; return lastAnswer || HELP; }
    if (/\b(slower|slow down|mas despacio|mas lento)\b/.test(q)) { setRate(rate - 0.2); return ES ? 'Más despacio.' : 'Reading slower.'; }
    if (/\b(faster|speed up|mas rapido)\b/.test(q)) { setRate(rate + 0.2); return ES ? 'Más rápido.' : 'Reading faster.'; }
    if (/^(scroll |go |page |move )?(down|abajo)\b|^baja/.test(q)) { scrollBy({ top: innerHeight * 0.8, behavior: 'smooth' }); return ES ? 'Bajando.' : 'Scrolling down.'; }
    if (/^(scroll |go |page |move )?(up|arriba)\b|^sube/.test(q)) { scrollBy({ top: -innerHeight * 0.8, behavior: 'smooth' }); return ES ? 'Subiendo.' : 'Scrolling up.'; }
    if (/what can (i|you) (say|ask|do)|^help( me)?$|^ayuda$|que puedo (decir|preguntar)|\bcommands\b|comandos/.test(q)) return HELP;
    if (/^(go to|go|open|show|take me|bring me|scroll to|abre|abrir|ve a|ir a|muestra|muestrame|llevame)\b/.test(q)) { const g = go(q); if (g) return g; }
    if (/\bread\b(?! their)|\blee\b|\bleer\b|\bleeme\b|read aloud/.test(q)) return readHere();
    if (/\brights\b|my right\b|derecho|what do i do|what should i do|que hago|\bwarrant|orden judicial|remain silent|silencio/.test(q)) return RIGHTS;
    if (/what does the whistle|whistle (do|for|work)|(que hace|para que sirve) el silbato/.test(q)) {
      const el = document.getElementById('whistle'), p = el && el.querySelector('p');
      return p ? (p.innerText || p.textContent).trim() : RIGHTS;
    }
    const tw = findTown(q);
    // Where to get help. The town stays on this device, so the device's own voice reads this one.
    if (window.siteHelp && /\b(help|lawyers?|legal|attorney|ayuda|abogados?)\b/.test(q) && (tw || /where|near|close|find|donde|cerca|busca/.test(q))) {
      const say = window.siteHelp.near(tw || ''), box = document.getElementById('help-near'); pub = false; if (box) jump(box); return say;
    }
    if (tw) return town(tw, q);
    if (/today|this week|past week|last week|recent|\bhoy\b|esta semana|ultima semana|recientes/.test(q)) return recent(7);
    if (/this month|last month|este mes/.test(q)) return recent(30);
    if (/latest|newest|last (sighting|report)|most recent|new (sighting|report)|any (ice|sighting|report)|ultimo|mas reciente|\bnuevo/.test(q)) return latest();
    if (/how many|\btotal\b|\bcount\b|number of|cuantos|cuantas/.test(q) && !/\bmost\b/.test(q)) return total();
    if (/\bmost\b|where (is|are|was|has)|\bworst\b|hot ?spots?|mas reportes|\bdonde\b/.test(q) && !/find|report a|lawyer|abogado/.test(q)) return top();
    return go(q);
  }
  // The browser offers several guesses at what was said. Take the first one that means something here,
  // but let a guess that names a town win over one that doesn't.
  function best(guesses) {
    const g = [...new Set(guesses.map((s) => String(s || '').trim()).filter(Boolean))];
    if (g.length > 1 && !exactTown(clean(g[0])) && /\b(in|near|around|en)\b/.test(clean(g[0]))) {
      const t1 = g.find((s) => exactTown(clean(s))); if (t1) return [t1, answer(t1)];
    }
    for (const s of g) { const a = answer(s); if (a !== null) return [s, a]; }
    return [g[0] || '', (ES ? 'No entendí eso. ' : 'I didn\'t understand that. ') + HELP];
  }

  // ---------- Speaking ----------
  let rate = 1; try { rate = Math.min(1.6, Math.max(0.6, +localStorage.getItem('voice-rate') || 1)); } catch (e) {}
  function setRate(r) { rate = Math.min(1.6, Math.max(0.6, Math.round(r * 10) / 10)); try { localStorage.setItem('voice-rate', rate); } catch (e) {} }
  const PAGE_LANG = (() => { try { return { es: 'es-US', ar: 'ar-SA', fa: 'fa-IR' }[localStorage.getItem('site-lang')] || 'en-US'; } catch (e) { return 'en-US'; } })();
  const voices = () => { try { return TTS.getVoices() || []; } catch (e) { return []; } };
  const voiceFor = (lang) => {
    const vs = voices().filter((v) => v.lang && v.lang.toLowerCase().replace('_', '-').startsWith(lang.slice(0, 2)));
    const us = (v) => /[-_]us/i.test(v.lang);
    return vs.find((v) => v.localService && us(v)) || vs.find((v) => v.localService) || vs.find(us) || vs[0] || null;
  };
  if (TTS) voices(); // some browsers only start loading their voices when first asked
  // Short pieces: Chrome goes silent partway through long ones.
  function pieces(text) {
    const out = [];
    (text.match(/[^.!?;:؟؛]+[.!?;:؟؛]*\s*/g) || [text]).forEach((s) => {
      s = s.trim(); if (!/[\p{L}\p{N}]/u.test(s)) return;
      while (s.length > 200) { let i = s.lastIndexOf(' ', 200); if (i < 60) i = 200; out.push(s.slice(0, i)); s = s.slice(i).trim(); }
      const l = out.length - 1;
      if (l > 0 && out[l].length + s.length < 160) out[l] += ' ' + s; else out.push(s);
    });
    return out;
  }
  let turn = 0, live = null, timer = 0, cutAt = 0, reading = false, opened = false;
  const onState = [];
  const setReading = (on) => { if (reading !== on) { reading = on; onState.forEach((f) => f(on)); } };
  // iPhones only allow speech that starts from a tap. Speaking nothing during the first tap lets the answer speak later.
  // iPhones and iPads (and Safari on a Mac) lose speech that starts outside the tap, so on those we never wait before speaking.
  const APPLE = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    || (/Safari/.test(navigator.userAgent) && !/Chrome|Chromium|CriOS|Edg|Firefox|FxiOS/.test(navigator.userAgent));
  // Safari 17+: play speech like media, so the iPhone's silent switch doesn't mute it.
  const loud = () => { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {} };
  function openSound() { openAudio(); if (!TTS) return; loud(); if (opened) return; opened = true; try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; TTS.speak(u); } catch (e) {} }
  const cut = () => { cutAt = Date.now(); try { TTS.cancel(); } catch (e) {} };
  function hush() { turn++; clearTimeout(timer); if (player) { player.onended = player.onerror = null; player.pause(); } live = null; if (TTS && (reading || TTS.speaking || TTS.pending)) cut(); setReading(false); }
  // ---------- Natural voice ----------
  // One player, unlocked during the tap: iPhones only let a player make sound later if it was started by a tap.
  const SILENCE = 'data:audio/wav;base64,UklGRjQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YRAAAAAAAAAAAAAAAAAAAAAAAAAA';
  let player = null, unlocked = false, apiDown = 0;
  const clips = new Map();
  function openAudio() {
    if (!VOICE_API || unlocked) return;
    loud(); unlocked = true;
    try { player = new Audio(SILENCE); const p = player.play(); if (p) p.catch(() => {}); } catch (e) { player = null; }
  }
  // Making a clip takes a little less time than playing it, so keep pieces short and ask for the next two early. The first is shortest so it starts fast.
  function parts(text) {
    const out = [];
    pieces(text).forEach((s) => { const l = out.length - 1; if (l >= 0 && out[l].length + s.length < (l ? 200 : 90)) out[l] += ' ' + s; else out.push(s); });
    return out;
  }
  function clip(text, lang) {
    const k = lang + '|' + text;
    if (clips.has(k)) return clips.get(k);
    const stop = new AbortController(), t0 = setTimeout(() => stop.abort(), 15000);
    const p = fetch(VOICE_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, lang }), signal: stop.signal })
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then((b) => URL.createObjectURL(b)).finally(() => clearTimeout(t0));
    clips.set(k, p); p.catch(() => clips.delete(k));
    if (clips.size > 40) { const [old, u] = clips.entries().next().value; clips.delete(old); u.then((x) => URL.revokeObjectURL(x)).catch(() => {}); }
    return p;
  }
  // Call this from a tap. "open" = the words are published text, so they may be sent out.
  function say(text, lang, open, failed) {
    lang = lang || LANG;
    if (!open || !VOICE_API || !/^(en|es)/.test(lang) || !player || Date.now() < apiDown || navigator.onLine === false) return speak(text, lang, failed);
    hush();
    const list = parts(String(text || '')), l2 = lang.slice(0, 2); if (!list.length) return;
    const my = turn; setReading(true); loud();
    const next = (i) => {
      if (my !== turn) return;
      if (i >= list.length) return setReading(false);
      // Anything wrong: the device's own voice picks up from this piece.
      let gone = false;
      // 429 = the free daily amount is used up, so don't ask again for a while.
      const giveUp = (e) => { if (gone || my !== turn) return; gone = true; apiDown = Date.now() + (e && e.message === '429' ? 1800000 : 60000); speak(list.slice(i).join(' '), lang, failed); };
      clip(list[i], l2).then((url) => {
        if (my !== turn) return;
        player.onended = () => next(i + 1); player.onerror = giveUp;
        player.src = url; player.defaultPlaybackRate = player.playbackRate = rate;
        const p = player.play(); if (p) p.catch(giveUp);
        }, giveUp);
      [1, 2].forEach((n) => { if (list[i + n]) clip(list[i + n], l2).catch(() => {}); });
    };
    next(0);
  }

  function speak(text, lang, failed) {
    if (!TTS) { hush(); if (failed) failed(); return; }
    hush();
    const list = pieces(String(text || '')); if (!list.length) return;
    const my = turn; lang = lang || LANG;
    let plain = false; // true = let the browser choose the voice
    setReading(true);
    const fail = () => { if (my !== turn) return; hush(); if (failed) failed(); };
    const next = (i) => {
      if (my !== turn) return;
      if (i >= list.length) { live = null; return setReading(false); }
      const u = live = new SpeechSynthesisUtterance(list[i]); // "live" keeps it: Chrome drops ones nothing points to
      const v = plain ? null : voiceFor(lang);
      u.lang = v ? v.lang : lang; if (v) u.voice = v; u.rate = rate;
      let started = false, done = false;
      const t0 = Date.now();
      const finish = () => { if (done || my !== turn) return; done = true; clearInterval(timer); next(i + 1); };
      const again = () => { // nothing came out: try once more with the browser's own choice of voice
        if (done || my !== turn) return; done = true; clearInterval(timer);
        if (plain) return fail();
        plain = true; cut(); setTimeout(() => next(i), 150);
      };
      // iPhones (above all the installed app) often skip the start and end events, or send them late.
      // So also watch speechSynthesis.speaking, and never cut off speech that is actually playing.
      u.onstart = () => { if (my === turn) started = true; };
      u.onend = () => (started || Date.now() - t0 > 400 ? finish() : again());
      u.onerror = (e) => { if (e && (e.error === 'interrupted' || e.error === 'canceled')) return; started ? finish() : again(); };
      clearInterval(timer);
      timer = setInterval(() => {
        if (my !== turn || done) return clearInterval(timer);
        const el = Date.now() - t0;
        if (TTS.speaking) started = true;
        if (!started && el > 9000) return again();
        if (started && !TTS.speaking && !TTS.pending && el > 800) return finish(); // the end event never came
        if (el > 30000 + (list[i].length * 200) / rate) finish();
      }, 300);
      try { if (TTS.paused) TTS.resume(); TTS.speak(u); } catch (e) { again(); }
    };
    loud();
    // Speech asked for right after a cancel() is lost in Chrome, so leave a short gap there.
    // Not on Apple devices: a wait there means the speech no longer counts as coming from the tap, and is blocked.
    const gap = APPLE ? 0 : 140 - (Date.now() - cutAt);
    if (gap > 0) timer = setTimeout(() => next(0), gap); else next(0);
  }

  // Shared with schools-widget.js so its read-aloud buttons use this same voice.
  window.siteVoice = { speak: (text) => speak(text, /[\u0600-\u06ff]/.test(text) ? PAGE_LANG : null, () => { show(true); note(t('silent')); }), stop: hush, busy: () => reading };

  // ---------- UI ----------
  const RED = '#e0141e';
  const css = document.createElement('style');
  css.textContent = `
.vo-bar{display:flex;gap:8px;z-index:2500}
.vo-bar button{display:flex;align-items:center;justify-content:center;gap:7px;min-width:44px;height:42px;font:inherit;font-weight:700;font-size:.9rem;line-height:1;border-radius:999px;padding:0 14px;cursor:pointer;color:#fff;background:#111;border:1px solid #fff}
.vo-bar svg{width:21px;height:21px;flex:none}
.vo-bar .vo-ask{background:${RED};border-color:${RED}}
.vo-bar .vo-read[aria-pressed="true"]{background:#fff;color:#111;border-color:#fff}
.vo-bar button:focus-visible,.vo-panel button:focus-visible{outline:3px solid #ffb020;outline-offset:2px}
.vo-bar.vo-float{position:fixed;right:16px;top:64px}
.lf-top .vo-bar{margin-left:auto;font-family:var(--lf-font)}
.lf-top .lf-where:not(:empty) + .vo-bar{margin-left:0}
.lf-top .lf-where{min-width:0}
.lf-top .vo-read{background:var(--lf-surface2);border-color:var(--lf-line)}
@media (max-width:699px){.vo-bar button{padding:0;width:44px;height:44px}.vo-bar button span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}}
@media (max-width:359px){.lf-top{padding:0 8px 0 110px}.lf-brand{font-size:.85rem}.lf-brand i{display:none}}
.vo-panel{position:fixed;right:12px;top:66px;z-index:3500;width:min(400px,calc(100vw - 24px));max-height:calc(100dvh - 82px);overflow:auto;background:#fff;color:#111;border:1px solid #dbdbdb;border-radius:18px;box-shadow:0 20px 60px rgba(0,0,0,.35);padding:16px 16px 14px;font-size:16px;line-height:1.4;box-sizing:border-box}
html.lf .vo-panel{max-height:calc(100dvh - 82px - var(--lf-tabs-h) - env(safe-area-inset-bottom, 0px))}
.vo-panel[hidden]{display:none!important}
.vo-top{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px}
.vo-top h2{font-size:1.15rem;margin:0}
.vo-x{font:inherit;font-size:.9rem;border:1px solid #ddd;background:#fff;border-radius:999px;padding:8px 14px;cursor:pointer;color:#333}
.vo-priv{font-size:.86rem;color:#333;margin:10px 0 0}
.vo-mic{width:100%;display:flex;align-items:center;justify-content:center;gap:10px;font:inherit;font-weight:800;font-size:1.05rem;color:#fff;background:${RED};border:0;border-radius:14px;padding:14px;cursor:pointer}
.vo-mic svg{width:24px;height:24px}
.vo-mic.on{background:#111;animation:voPulse 1.2s ease-in-out infinite}
@keyframes voPulse{50%{box-shadow:0 0 0 8px rgba(224,20,30,.25)}}
.vo-form{display:flex;gap:8px;margin-top:10px}
.vo-form input{flex:1;min-width:0;font:inherit;color:#111;background:#fff;border:1px solid #ccc;border-radius:10px;padding:10px 12px}
.vo-form button,.vo-stop{font:inherit;font-weight:700;border:1px solid #111;background:#111;color:#fff;border-radius:10px;padding:10px 14px;cursor:pointer}
.vo-stop{background:#fff;color:#111;margin-top:10px}
.vo-chips{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0 0}
.vo-chips span{font-size:.85rem;color:#555;width:100%}
.vo-chips button{font:inherit;font-size:.9rem;border:1px solid #ddd;background:#fafafa;color:#111;border-radius:999px;padding:7px 12px;cursor:pointer}
.vo-q{font-size:.9rem;color:#555;margin:12px 0 2px}
.vo-a{margin:0;white-space:pre-wrap}
.vo-note{font-size:.9rem;font-weight:700;margin:10px 0 0}
.vo-note[hidden]{display:none}
html.lf .vo-panel{background:var(--lf-surface);color:var(--lf-text);border-color:var(--lf-line);font-family:var(--lf-font)}
html.lf .vo-priv{color:var(--lf-muted)}
html.lf .vo-x,html.lf .vo-chips button,html.lf .vo-stop{background:var(--lf-bg2);color:var(--lf-text);border-color:var(--lf-line)}
html.lf .vo-form input{background:var(--lf-bg2);color:var(--lf-text);border-color:var(--lf-line)}
html.lf .vo-form button{background:var(--lf-accent);border-color:var(--lf-accent);color:#0b0f1d}
html.lf .vo-mic.on{background:#fff;color:#111}
html.lf .vo-chips span,html.lf .vo-q{color:var(--lf-muted)}
@media (prefers-reduced-motion: reduce){.vo-mic.on{animation:none}}`;
  document.head.appendChild(css);

  const svg = (p) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  const MIC = svg('<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8"/>');
  const SOUND = svg('<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>');
  const STOP = svg('<rect x="6" y="6" width="12" height="12" rx="2"/>');

  const bar = document.createElement('div');
  bar.className = 'vo-bar vo-float';
  bar.innerHTML = (TTS || VOICE_API ? `<button type="button" class="vo-read" aria-pressed="false"></button>` : '') +
    `<button type="button" class="vo-ask" aria-haspopup="dialog" aria-expanded="false">${MIC}<span>${esc(t('btn'))}</span></button>`;
  const readBtn = bar.querySelector('.vo-read'), askBtn = bar.querySelector('.vo-ask');

  const panel = document.createElement('div');
  panel.className = 'vo-panel'; panel.hidden = true;
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', t('head'));
  panel.setAttribute('data-lenis-prevent', '');
  panel.innerHTML = `
  <div class="vo-top"><h2>${esc(t('head'))}</h2><button type="button" class="vo-x">${esc(t('close'))}</button></div>
  ${SR ? `<button type="button" class="vo-mic">${MIC}<span>${esc(t('talk'))}</span></button>` : `<p class="vo-priv">${esc(t('noMic'))}</p>`}
  <p class="vo-note" role="status" hidden></p>
  <p class="vo-q" hidden></p>
  <p class="vo-a" aria-live="polite"></p>
  <button type="button" class="vo-stop" hidden>${esc(t('stop'))}</button>
  <form class="vo-form"><input type="text" maxlength="200" placeholder="${esc(t('type'))}" aria-label="${esc(t('type'))}" enterkeyhint="send"><button type="submit">${esc(t('ask'))}</button></form>
  <div class="vo-chips"><span>${esc(t('try'))}:</span>${SUGG.map((s) => `<button type="button" data-q="${esc(s)}">${esc(s)}</button>`).join('')}</div>
  ${SR ? `<p class="vo-priv">${esc(t('priv'))}</p>` : ''}`;
  document.body.appendChild(panel);
  // The buttons live in the app's top bar, on every screen, so they never cover the page.
  const place = () => { const top = document.querySelector('.lf-top'); if (top && bar.parentNode !== top) { bar.classList.remove('vo-float'); top.appendChild(bar); } else if (!bar.parentNode) document.body.appendChild(bar); };
  place(); if (document.readyState !== 'complete') addEventListener('load', place);

  const $ = (s) => panel.querySelector(s);
  const qEl = $('.vo-q'), aEl = $('.vo-a'), stopBtn = $('.vo-stop'), mic = $('.vo-mic'), input = $('.vo-form input'), noteEl = $('.vo-note');
  const note = (s) => { noteEl.textContent = s || ''; noteEl.hidden = !s; };
  onState.push((on) => {
    stopBtn.hidden = !on;
    if (readBtn) { readBtn.setAttribute('aria-pressed', on); readBtn.innerHTML = (on ? STOP : SOUND) + '<span>' + esc(t(on ? 'stop' : 'read')) + '</span>'; }
  });
  onState.forEach((f) => f(false));

  function show(open) {
    if (panel.hidden === !open) return;
    panel.hidden = !open; askBtn.setAttribute('aria-expanded', open);
    if (open) (mic || input).focus({ preventScroll: true }); else { hush(); listenStop(); note(''); askBtn.focus({ preventScroll: true }); }
  }
  function run(guesses) {
    return ready.then(() => {
      const [said, a] = best([].concat(guesses));
      note(TTS || VOICE_API ? '' : t('noTts'));
      qEl.hidden = false; qEl.textContent = t('you') + ': “' + said + '”';
      aEl.textContent = a.length > 900 ? a.slice(0, 900).replace(/\s\S*$/, '') + '…' : a;
      if (!a) return hush();
      if (!/^(repeat|say|again|repite|otra)/.test(clean(said))) { lastAnswer = a; lastPub = pub; }
      // Arabic and Persian: the page translator rewrites the answer on screen, so wait for that and read the translation.
      if (/^(ar|fa)/.test(PAGE_LANG) && !/[\u0600-\u06ff]/.test(a)) {
        const my = turn, open = pub, shown = aEl.textContent, t0 = Date.now();
        return new Promise((done) => {
          const look = () => {
            if (my !== turn || panel.hidden) return done();
            const now = aEl.textContent, ok = now !== shown && /[\u0600-\u06ff]/.test(now);
            if (!ok && Date.now() - t0 < 3000) return setTimeout(look, 150);
            say(ok ? now : a, ok ? PAGE_LANG : LANG, open, () => note(t('silent'))); done();
          };
          setTimeout(look, 300);
        });
      }
      say(a, /\bread\b|\blee|\bleer/.test(clean(said)) ? PAGE_LANG : LANG, pub, () => note(t('silent')));
    });
  }

  if (readBtn) readBtn.addEventListener('click', () => {
    if (reading) return hush();
    listenStop(); const w = readHere();
    if (pub) openSound(); else opened = true;
    say(w, PAGE_LANG, pub, () => { show(true); note(t('silent')); });
  });
  // One tap on Ask opens the panel and starts listening.
  askBtn.addEventListener('click', () => { if (!panel.hidden) return show(false); openSound(); show(true); if (mic) listen(); });
  $('.vo-x').addEventListener('click', () => show(false));
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') show(false); });
  $('.vo-form').addEventListener('submit', (e) => { e.preventDefault(); openSound(); listenStop(); const v = input.value.trim(); if (v) { run(v); input.value = ''; } });
  $('.vo-chips').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { openSound(); listenStop(); run(b.dataset.q); } });
  stopBtn.addEventListener('click', hush);

  // ---------- Listening ----------
  let rec = null;
  const PHONE = /android|iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /mac/i.test(navigator.platform || ''));
  const micLook = (on) => { if (mic) { mic.classList.toggle('on', on); mic.querySelector('span').textContent = t(on ? 'listening' : 'talk'); } };
  function listenStop() { const r = rec; rec = null; if (r) { try { r.abort(); } catch (e) {} } micLook(false); }
  function listen() {
    listenStop(); hush(); note('');
    qEl.hidden = true; aEl.textContent = '';
    const r = rec = new SR();
    let guesses = [], err = '', quiet = 0;
    r.lang = LANG; r.interimResults = true; r.maxAlternatives = 5;
    r.continuous = !PHONE; // on a computer, a short pause no longer cuts you off; phones handle this themselves
    const asks = setTimeout(() => { if (rec === r) note(t('allow')); }, 2500);
    const hurry = () => { clearTimeout(quiet); quiet = setTimeout(() => { try { r.stop(); } catch (e) {} }, 1600); };
    r.onstart = () => { clearTimeout(asks); if (rec === r) { note(''); micLook(true); } };
    r.onresult = (e) => {
      if (rec !== r) return;
      const parts = [...e.results], firsts = parts.map((x) => x[0].transcript.trim());
      // Android can send the same words again as a longer part: keep the longer one.
      const joined = firsts.reduce((s, x) => (!s ? x : x.toLowerCase().startsWith(s.toLowerCase()) ? x : s + ' ' + x), '');
      guesses = parts.length === 1 ? [...parts[0]].map((x) => x.transcript) : [joined];
      qEl.hidden = false; qEl.textContent = t('you') + ': “' + joined + '”';
      if (r.continuous) hurry();
    };
    r.onerror = (e) => { err = e.error || 'error'; };
    r.onend = () => {
      clearTimeout(asks); clearTimeout(quiet);
      if (rec !== r) return;
      rec = null; micLook(false);
      // Answer only once the mic is closed: phones mute speech while it is open.
      if (guesses.length) return setTimeout(() => { if (!rec && !panel.hidden) run(guesses); }, PHONE ? 300 : 60);
      note(t(/not-allowed|service/.test(err) ? 'blocked' : err === 'network' ? 'net' : err === 'audio-capture' ? 'noDev' : !err || err === 'no-speech' ? 'heard' : 'micErr'));
    };
    try { r.start(); micLook(true); } catch (e) { rec = null; clearTimeout(asks); micLook(false); note(t('micErr')); }
  }
  if (mic) mic.addEventListener('click', () => { openSound(); if (rec) { try { rec.stop(); } catch (e) {} } else listen(); });
})();
