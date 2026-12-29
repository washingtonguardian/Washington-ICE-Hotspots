/* whistle.js: the digital whistle.
   One tap (then a 3-second countdown you can cancel) does this:
   1. Gets your location, rounded to about one block, and the nearest town.
   2. Sends a whistle alert to the site (Formspree) for a quick check. Once it's confirmed it goes into
      whistle.json: a red banner on the page, and a notification (sw.js) the next time each phone checks for updates.
   3. Opens a help screen: share to Instagram, TikTok, Snapchat, WhatsApp or anything on your phone,
      text your saved contacts, play a loud whistle sound, call 911 or the WAISN hotline, and know-your-rights lines.
   Saved contacts stay on your phone only. */
(() => {
  const RED = '#e0141e';
  const FORM = () => window.HS_FORM_ENDPOINT || 'https://formspree.io/f/maeoqrdp';
  const SITE = 'https://washingtonguardian.github.io/Washington-ICE-Hotspots/';
  const HOTLINE = '18447243737', HOTLINE_SHOW = '1-844-724-3737';
  const L = () => { try { return localStorage.getItem('site-lang') || 'en'; } catch (e) { return 'en'; } };
  const TX = {
    btn: { en: 'Whistle', es: 'Silbato', ar: 'الصافرة', fa: 'سوت' },
    sub: { en: 'Tap if ICE is stopping you or someone near you', es: 'Tócalo si ICE te detiene a ti o a alguien cerca', ar: 'اضغط إذا أوقفتك ICE أو أوقفت شخصاً قريباً منك', fa: 'اگر ICE شما یا کسی نزدیک شما را متوقف کرده، بزنید' },
    head: { en: 'ICE ENCOUNTER – NEED HELP', es: 'ENCUENTRO CON ICE – NECESITO AYUDA', ar: 'مواجهة مع ICE – أحتاج مساعدة', fa: 'برخورد با ICE – کمک لازم است' },
    count: { en: 'Sending alert in', es: 'Enviando alerta en', ar: 'إرسال التنبيه خلال', fa: 'ارسال هشدار تا' },
    cancel: { en: 'Cancel', es: 'Cancelar', ar: 'إلغاء', fa: 'لغو' },
    sending: { en: 'Sending...', es: 'Enviando...', ar: 'جارٍ الإرسال...', fa: 'در حال ارسال...' },
    sent: { en: 'Alert sent to the site for a check. This can take time, so also use Share, Text or Call below.', es: 'Alerta enviada al sitio para revisión. Puede tardar, así que usa también Compartir, Mensaje o Llamar abajo.', ar: 'تم إرسال التنبيه إلى الموقع للمراجعة. قد يستغرق ذلك وقتاً، لذا استخدم أيضاً المشاركة أو الرسائل أو الاتصال أدناه.', fa: 'هشدار برای بررسی به سایت فرستاده شد. ممکن است طول بکشد، پس از اشتراک، پیامک یا تماس پایین هم استفاده کنید.' },
    failed: { en: "The alert didn't send (no connection). Use Share or Text below, they work without the site.", es: 'La alerta no se envió (sin conexión). Usa Compartir o Mensaje abajo, funcionan sin el sitio.', ar: 'لم يُرسل التنبيه (لا اتصال). استخدم المشاركة أو الرسائل أدناه.', fa: 'هشدار ارسال نشد (اتصال نیست). از اشتراک یا پیامک پایین استفاده کنید.' },
    wait: { en: 'You just sent one. Use Share or Text to reach more people.', es: 'Acabas de enviar una. Usa Compartir o Mensaje para llegar a más personas.', ar: 'أرسلت تنبيهاً للتو. استخدم المشاركة أو الرسائل للوصول إلى المزيد.', fa: 'همین الان یکی فرستادید. برای رسیدن به افراد بیشتر از اشتراک یا پیامک استفاده کنید.' },
    noloc: { en: 'Location is off, so the alert has no map pin.', es: 'La ubicación está apagada, la alerta no tiene mapa.', ar: 'الموقع متوقف، لذلك لا يحتوي التنبيه على خريطة.', fa: 'موقعیت خاموش است، پس هشدار نقشه ندارد.' },
    near: { en: 'Near', es: 'Cerca de', ar: 'قرب', fa: 'نزدیک' },
    share: { en: 'Share to Instagram, TikTok, Snapchat...', es: 'Compartir en Instagram, TikTok, Snapchat...', ar: 'مشاركة على Instagram وTikTok وSnapchat...', fa: 'اشتراک در Instagram، TikTok، Snapchat...' },
    copied: { en: 'Alert copied. Paste it into any app.', es: 'Alerta copiada. Pégala en cualquier app.', ar: 'تم نسخ التنبيه. الصقه في أي تطبيق.', fa: 'هشدار کپی شد. در هر برنامه‌ای بچسبانید.' },
    text: { en: 'Text my contacts', es: 'Enviar mensaje a mis contactos', ar: 'راسل جهات اتصالي', fa: 'پیامک به مخاطبانم' },
    setup: { en: 'Trusted contacts', es: 'Contactos de confianza', ar: 'جهات اتصال موثوقة', fa: 'مخاطبان مورد اعتماد' },
    setupHelp: { en: 'Up to 5 phone numbers. Saved on this phone only, never sent to the site.', es: 'Hasta 5 números. Se guardan solo en este teléfono, nunca se envían al sitio.', ar: 'حتى 5 أرقام. تُحفظ على هذا الهاتف فقط ولا تُرسل إلى الموقع.', fa: 'تا ۵ شماره. فقط روی همین گوشی ذخیره می‌شود و به سایت فرستاده نمی‌شود.' },
    save: { en: 'Save', es: 'Guardar', ar: 'حفظ', fa: 'ذخیره' },
    saved: { en: 'Saved', es: 'Guardado', ar: 'تم الحفظ', fa: 'ذخیره شد' },
    sound: { en: 'Play whistle sound', es: 'Sonar silbato', ar: 'تشغيل صوت الصافرة', fa: 'پخش صدای سوت' },
    call911: { en: 'Call 911 (if someone is hurt)', es: 'Llamar al 911 (si alguien está herido)', ar: 'اتصل بـ 911 (إذا أُصيب أحد)', fa: 'تماس با ۹۱۱ (اگر کسی آسیب دیده)' },
    hotline: { en: 'WAISN hotline ' + HOTLINE_SHOW, es: 'Línea WAISN ' + HOTLINE_SHOW, ar: 'خط WAISN ' + HOTLINE_SHOW, fa: 'خط WAISN ' + HOTLINE_SHOW },
    hotlineText: { en: 'Text the WAISN hotline', es: 'Mandar mensaje a la línea WAISN', ar: 'أرسل رسالة إلى خط WAISN', fa: 'پیامک به خط WAISN' },
    hotlineNote: { en: 'Immigrant help line, Mon-Fri 7 a.m. to 2 p.m. Texting is best. English and Spanish, interpreters for other languages.', es: 'Línea de ayuda a inmigrantes, lun-vie de 7 a.m. a 2 p.m. Es mejor mandar mensaje. Inglés y español, intérpretes para otros idiomas.', ar: 'خط مساعدة للمهاجرين، من الاثنين إلى الجمعة، من 7 صباحاً إلى 2 ظهراً. الرسائل النصية أفضل. مترجمون متاحون.', fa: 'خط کمک به مهاجران، دوشنبه تا جمعه، ۷ صبح تا ۲ بعدازظهر. پیامک بهتر است. مترجم برای زبان‌های دیگر.' },
    rightsH: { en: 'Your rights', es: 'Tus derechos', ar: 'حقوقك', fa: 'حقوق شما' },
    rights: {
      en: ['You can stay silent. Say "I choose to remain silent."', "Don't open the door unless they show a warrant signed by a judge.", "Don't sign anything. Ask for a lawyer.", "Don't run. Keep your hands where they can be seen.", 'Anyone nearby can film from a safe distance.'],
      es: ['Puedes quedarte callado. Di "Elijo guardar silencio."', 'No abras la puerta si no muestran una orden firmada por un juez.', 'No firmes nada. Pide un abogado.', 'No corras. Mantén las manos a la vista.', 'Cualquiera cerca puede grabar desde una distancia segura.'],
      ar: ['يحق لك التزام الصمت. قل "أختار التزام الصمت."', 'لا تفتح الباب إلا إذا أظهروا مذكرة موقعة من قاضٍ.', 'لا توقّع على أي شيء. اطلب محامياً.', 'لا تركض. أبقِ يديك ظاهرتين.', 'يمكن لأي شخص قريب التصوير من مسافة آمنة.'],
      fa: ['حق دارید سکوت کنید. بگویید «سکوت را انتخاب می‌کنم.»', 'در را باز نکنید مگر حکمی با امضای قاضی نشان دهند.', 'چیزی امضا نکنید. وکیل بخواهید.', 'فرار نکنید. دست‌هایتان را در دید نگه دارید.', 'هر کسی در نزدیکی می‌تواند از فاصله امن فیلم بگیرد.']
    },
    close: { en: 'Close', es: 'Cerrar', ar: 'إغلاق', fa: 'بستن' },
    bannerH: { en: 'Whistle alert', es: 'Alerta de silbato', ar: 'تنبيه صافرة', fa: 'هشدار سوت' },
    ago: { en: 'min ago', es: 'min', ar: 'دقيقة مضت', fa: 'دقیقه پیش' },
    map: { en: 'Map', es: 'Mapa', ar: 'خريطة', fa: 'نقشه' },
    shareFoot: { en: 'Sent from the Washington ICE app', es: 'Enviado desde la app Washington ICE', ar: 'أُرسل من تطبيق Washington ICE', fa: 'ارسال‌شده از برنامه Washington ICE' }
  };
  const t = (k) => (TX[k][L()] || TX[k].en);

  const css = `
.wh-big{display:flex;align-items:center;justify-content:center;gap:12px;margin:14px auto 4px;width:min(100%,460px);font:inherit;font-weight:900;font-size:1.35rem;letter-spacing:.02em;color:#fff;background:${RED};border:0;border-radius:22px;padding:18px 20px;cursor:pointer;box-shadow:0 12px 30px -10px rgba(224,20,30,.7);animation:whPulse 2.4s ease-in-out infinite}
.wh-big svg{width:34px;height:34px;flex:none}
.wh-big small{display:block;font-size:.82rem;font-weight:600;letter-spacing:0}
.wh-big span{text-align:start;line-height:1.15}
.st-intro .wh-big{margin:0 auto 22px}
.st-intro.has-deck .wh-big{margin:0 0 22px}
@media (max-width:760px){.st-intro.has-deck .wh-big{margin:0 auto 18px}}
.wh-fab{position:fixed;left:16px;bottom:16px;z-index:2500;width:62px;height:62px;border-radius:50%;border:3px solid #fff;background:${RED};color:#fff;display:grid;place-items:center;cursor:pointer;box-shadow:0 10px 28px -8px rgba(224,20,30,.75)}
.wh-fab svg{width:32px;height:32px}
.wh-b[hidden],.wh-fab[hidden]{display:none}
@keyframes whPulse{0%,100%{box-shadow:0 12px 30px -10px rgba(224,20,30,.7)}50%{box-shadow:0 12px 40px -4px rgba(224,20,30,.95)}}
.wh-ov{position:fixed;inset:0;z-index:4000;background:#fff;color:#111;overflow:auto;-webkit-overflow-scrolling:touch}
.wh-in{max-width:520px;margin:0 auto;padding:22px 18px 40px;display:grid;gap:12px}
.wh-h{margin:0;font-size:1.6rem;font-weight:900;color:${RED};line-height:1.1}
.wh-n{font-size:6rem;font-weight:900;color:${RED};text-align:center;line-height:1}
.wh-msg{margin:0;font-size:1.05rem;line-height:1.4;font-weight:600}
.wh-msg.bad{color:${RED}}
.wh-loc{margin:0;font-size:.95rem;color:#444}
.wh-b{display:block;box-sizing:border-box;width:100%;font:inherit;font-weight:800;font-size:1.08rem;text-align:center;text-decoration:none;border-radius:16px;padding:15px 14px;cursor:pointer;border:2px solid ${RED};background:#fff;color:${RED}}
.wh-b.fill{background:${RED};color:#fff}
.wh-b.dark{background:#111;border-color:#111;color:#fff}
.wh-box{border:2px solid #111;border-radius:16px;padding:12px 14px}
.wh-box h3{margin:0 0 6px;font-size:1.1rem}
.wh-box ul{margin:0;padding-inline-start:20px;display:grid;gap:6px;font-size:1rem;line-height:1.35}
.wh-box p{margin:4px 0 0;font-size:.9rem;color:#444}
.wh-box input{width:100%;box-sizing:border-box;font:inherit;font-size:1rem;padding:10px;border:1px solid #bbb;border-radius:10px;margin-top:6px}
.wh-row{display:flex;gap:8px;align-items:center;margin-top:8px}
.wh-row .wh-b{padding:10px}
.wh-ban{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;background:${RED};color:#fff;border-radius:16px;padding:12px 14px;margin:0 0 12px;font-weight:700}
.wh-ban b{font-size:1.05rem}
.wh-ban a{color:#fff;text-decoration:underline}
.wh-ban button{margin-inline-start:auto;font:inherit;background:none;border:0;color:#fff;font-size:1.2rem;cursor:pointer}
@media (prefers-reduced-motion:reduce){.wh-big{animation:none}}`;
  const icon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="14" r="6"/><path d="M13.5 10H22v4h-4"/><path d="M9 8V4"/><path d="M5 5.5 6.5 8"/><path d="M13 5.5 11.5 8"/></svg>';
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

  // ---------- location ----------
  const getLoc = () => new Promise((res) => {
    if (!navigator.geolocation) return res(null);
    navigator.geolocation.getCurrentPosition((p) => res({ lat: +p.coords.latitude.toFixed(3), lng: +p.coords.longitude.toFixed(3), acc: Math.round(p.coords.accuracy) }),
      () => res(null), { enableHighAccuracy: true, timeout: 9000, maximumAge: 60000 });
  });
  const miles = (a, b) => { const R = 3959, r = Math.PI / 180, dLa = (b[0] - a[0]) * r, dLo = (b[1] - a[1]) * r; const h = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
  const nearestTown = (loc) => {
    const g = window.WA_GEO || {}; let best = null, bd = 1e9;
    Object.keys(g).forEach((tn) => { const p = g[tn]; if (!Array.isArray(p)) return; const d = miles([loc.lat, loc.lng], p); if (d < bd) { bd = d; best = tn; } });
    return bd < 25 ? best : null;
  };
  const mapLink = (loc) => 'https://maps.google.com/?q=' + loc.lat + ',' + loc.lng;

  // ---------- alert text + image card ----------
  const when = (d) => d.toLocaleString(L() === 'en' ? 'en-US' : L(), { timeZone: 'America/Los_Angeles', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const alertText = (a) => ['🚨 ' + t('head'), when(a.at) + ' (Pacific)', a.town ? t('near') + ' ' + a.town : '', a.loc ? mapLink(a.loc) : '', '', t('shareFoot') + ': ' + SITE].filter((x, i) => x || i === 4).join('\n');
  const card = (a) => new Promise((res) => {
    try {
      const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const x = c.getContext('2d');
      x.fillStyle = RED; x.fillRect(0, 0, 1080, 1350);
      x.fillStyle = '#fff'; x.textAlign = 'center';
      const wrap = (txt, y, size, max) => { x.font = '900 ' + size + 'px system-ui, -apple-system, Segoe UI, Arial, sans-serif'; const words = txt.split(' '); let line = ''; const lines = []; words.forEach((w) => { const tr = line ? line + ' ' + w : w; if (x.measureText(tr).width > max && line) { lines.push(line); line = w; } else line = tr; }); lines.push(line); lines.forEach((ln, i) => x.fillText(ln, 540, y + i * size * 1.1)); return y + lines.length * size * 1.1; };
      x.font = '900 200px system-ui, sans-serif'; x.fillText('🚨', 540, 300);
      let y = wrap(t('head'), 480, 104, 940);
      x.fillRect(240, y + 10, 600, 8);
      y = wrap(when(a.at) + ' (Pacific)', y + 110, 56, 940);
      if (a.town) y = wrap(t('near') + ' ' + a.town, y + 20, 64, 940);
      if (a.loc) wrap(a.loc.lat + ', ' + a.loc.lng, y + 20, 44, 940);
      x.font = '700 40px system-ui, sans-serif'; x.fillText(t('shareFoot'), 540, 1270);
      c.toBlob((b) => res(b), 'image/png');
    } catch (e) { res(null); }
  });

  // ---------- whistle sound (3 loud blasts) ----------
  const blast = () => {
    try {
      const AC = window.AudioContext || window.webkitAudioContext; const ac = new AC();
      [0, 0.75, 1.5].forEach((s) => {
        const o = ac.createOscillator(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
        o.type = 'square'; o.frequency.value = 3100; lfo.frequency.value = 38; lg.gain.value = 120;
        lfo.connect(lg); lg.connect(o.frequency); o.connect(g); g.connect(ac.destination);
        const t0 = ac.currentTime + s; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.9, t0 + 0.03); g.gain.setValueAtTime(0.9, t0 + 0.55); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.62);
        o.start(t0); lfo.start(t0); o.stop(t0 + 0.65); lfo.stop(t0 + 0.65);
      });
      if (navigator.vibrate) navigator.vibrate([500, 250, 500, 250, 500]);
    } catch (e) {}
  };

  // ---------- trusted contacts (this phone only) ----------
  const getContacts = () => { try { return JSON.parse(localStorage.getItem('wh-contacts') || '[]'); } catch (e) { return []; } };
  const setContacts = (a) => { try { localStorage.setItem('wh-contacts', JSON.stringify(a)); } catch (e) {} };
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const smsHref = (nums, body) => ios ? 'sms:/open?addresses=' + nums.join(',') + '&body=' + encodeURIComponent(body) : 'sms:' + nums.join(',') + '?body=' + encodeURIComponent(body);

  // ---------- the flow ----------
  let ov = null;
  const closeOv = () => { if (ov) { ov.remove(); ov = null; document.documentElement.style.overflow = ''; } };
  const openOv = () => { closeOv(); ov = el('div', 'wh-ov'); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); const inner = el('div', 'wh-in'); ov.appendChild(inner); document.body.appendChild(ov); document.documentElement.style.overflow = 'hidden'; return inner; };

  function start() {
    const inner = openOv();
    inner.appendChild(el('h2', 'wh-h', t('head')));
    inner.appendChild(el('p', 'wh-msg', t('count')));
    const n = el('div', 'wh-n', '3'); inner.appendChild(n);
    const cancel = el('button', 'wh-b dark', t('cancel')); cancel.type = 'button'; inner.appendChild(cancel);
    const locP = getLoc(); // ask for location during the countdown
    let left = 3, stopped = false;
    const timer = setInterval(() => { left--; if (left > 0) { n.textContent = left; return; } clearInterval(timer); if (!stopped) send(locP); }, 1000);
    cancel.addEventListener('click', () => { stopped = true; clearInterval(timer); closeOv(); });
    cancel.focus();
  }

  async function send(locP) {
    const inner = openOv();
    inner.appendChild(el('h2', 'wh-h', t('head')));
    const status = el('p', 'wh-msg', t('sending')); inner.appendChild(status);
    const loc = await locP;
    const a = { at: new Date(), loc, town: loc ? nearestTown(loc) : null };
    const locLine = el('p', 'wh-loc', loc ? (a.town ? t('near') + ' ' + a.town + ' · ' : '') + loc.lat + ', ' + loc.lng : t('noloc'));
    inner.appendChild(locLine);
    help(inner, a);

    let last = 0; try { last = +localStorage.getItem('wh-last') || 0; } catch (e) {}
    if (Date.now() - last < 2 * 60 * 1000) { status.textContent = t('wait'); return; }
    const fd = new FormData();
    fd.append('_subject', 'WHISTLE ALERT: ' + (a.town || 'unknown town') + ' ' + when(a.at));
    fd.append('type', 'whistle');
    fd.append('time', a.at.toISOString());
    fd.append('town', a.town || '');
    fd.append('lat', loc ? loc.lat : ''); fd.append('lng', loc ? loc.lng : '');
    fd.append('accuracy_m', loc ? loc.acc : '');
    fd.append('map', loc ? mapLink(loc) : '');
    fd.append('lang', L());
    try {
      const r = await fetch(FORM(), { method: 'POST', body: fd, headers: { Accept: 'application/json' } });
      if (!r.ok) throw new Error('status');
      try { localStorage.setItem('wh-last', String(Date.now())); } catch (e) {}
      status.textContent = t('sent');
    } catch (e) { status.textContent = t('failed'); status.classList.add('bad'); }
  }

  function help(inner, a) {
    const text = alertText(a);
    const share = el('button', 'wh-b fill', t('share')); share.type = 'button';
    share.addEventListener('click', async () => {
      try {
        const blob = await card(a);
        const file = blob && new File([blob], 'ice-alert.png', { type: 'image/png' });
        if (file && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text }); return; }
        if (navigator.share) { await navigator.share({ text }); return; }
      } catch (e) { if (e && e.name === 'AbortError') return; }
      try { await navigator.clipboard.writeText(text); share.textContent = t('copied'); } catch (e) {}
    });
    inner.appendChild(share);

    const contacts = getContacts();
    const txt = el('a', 'wh-b fill', t('text'));
    const setTxt = () => { const c = getContacts(); txt.href = smsHref(c, text); txt.hidden = !c.length; };
    setTxt(); inner.appendChild(txt);

    const snd = el('button', 'wh-b', t('sound')); snd.type = 'button'; snd.addEventListener('click', blast); inner.appendChild(snd);
    const c911 = el('a', 'wh-b dark', t('call911')); c911.href = 'tel:911'; inner.appendChild(c911);
    const hs = el('a', 'wh-b', t('hotlineText')); hs.href = 'sms:+' + HOTLINE; inner.appendChild(hs);
    const hl = el('a', 'wh-b', t('hotline')); hl.href = 'tel:' + HOTLINE; inner.appendChild(hl);
    inner.appendChild(el('p', 'wh-loc', t('hotlineNote')));

    const rb = el('div', 'wh-box'); rb.appendChild(el('h3', null, t('rightsH')));
    const ul = el('ul'); (TX.rights[L()] || TX.rights.en).forEach((s) => ul.appendChild(el('li', null, s))); rb.appendChild(ul); inner.appendChild(rb);

    inner.appendChild(contactsBox(setTxt, !contacts.length));
    const cl = el('button', 'wh-b dark', t('close')); cl.type = 'button'; cl.addEventListener('click', closeOv); inner.appendChild(cl);
  }

  function contactsBox(onSave) {
    const box = el('div', 'wh-box'); box.appendChild(el('h3', null, t('setup'))); box.appendChild(el('p', null, t('setupHelp')));
    const cur = getContacts(); const ins = [];
    for (let i = 0; i < 5; i++) { const inp = el('input'); inp.type = 'tel'; inp.autocomplete = 'off'; inp.inputMode = 'tel'; inp.value = cur[i] || ''; inp.setAttribute('aria-label', t('setup') + ' ' + (i + 1)); ins.push(inp); box.appendChild(inp); }
    const row = el('div', 'wh-row'); const sv = el('button', 'wh-b fill', t('save')); sv.type = 'button'; row.appendChild(sv); box.appendChild(row);
    sv.addEventListener('click', () => { const nums = ins.map((i) => i.value.replace(/[^\d+]/g, '')).filter((v) => v.length >= 7).slice(0, 5); setContacts(nums); sv.textContent = t('saved'); setTimeout(() => (sv.textContent = t('save')), 2000); if (onSave) onSave(); });
    return box;
  }

  // ---------- confirmed alerts for everyone (whistle.json) ----------
  const seenBan = () => { try { return JSON.parse(localStorage.getItem('wh-dismissed') || '[]'); } catch (e) { return []; } };
  async function poll() {
    let rows; try { rows = await (await fetch('whistle.json', { cache: 'no-cache' })).json(); } catch (e) { return; }
    if (!Array.isArray(rows)) return;
    const now = Date.now(), gone = new Set(seenBan());
    const live = rows.filter((r) => r && r.id && r.time && now - Date.parse(r.time) < 3 * 3600 * 1000 && !gone.has(r.id));
    document.querySelectorAll('.wh-ban').forEach((b) => b.remove());
    const head = document.getElementById('top'); if (!head || !live.length) return;
    live.sort((x, y) => Date.parse(y.time) - Date.parse(x.time)).slice(0, 3).reverse().forEach((r) => {
      const b = el('div', 'wh-ban'); b.setAttribute('role', 'alert');
      b.appendChild(el('b', null, '🚨 ' + t('bannerH') + (r.town ? ' · ' + r.town : '')));
      b.appendChild(el('span', null, Math.max(1, Math.round((now - Date.parse(r.time)) / 60000)) + ' ' + t('ago')));
      if (r.note) b.appendChild(el('span', null, r.note));
      if (r.lat && r.lng) { const m = el('a', null, t('map')); m.href = 'https://maps.google.com/?q=' + r.lat + ',' + r.lng; m.target = '_blank'; m.rel = 'noopener'; b.appendChild(m); }
      const x = el('button', null, '×'); x.type = 'button'; x.setAttribute('aria-label', t('close'));
      x.addEventListener('click', () => { const s = seenBan(); s.push(r.id); try { localStorage.setItem('wh-dismissed', JSON.stringify(s.slice(-50))); } catch (e) {} b.remove(); });
      b.appendChild(x); head.prepend(b);
    });
  }

  // ---------- buttons ----------
  function init() {
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    const big = el('button', 'wh-big'); big.type = 'button';
    const draw = () => { big.innerHTML = icon + '<span></span>'; const s = big.querySelector('span'); s.appendChild(document.createTextNode(t('btn'))); s.appendChild(el('small', null, t('sub'))); };
    draw(); big.addEventListener('click', start);
    const hero = document.querySelector('.st-intro-inner > div'), title = document.querySelector('.hs-title');
    if (hero) hero.prepend(big); else if (title) title.after(big);
    const fab = el('button', 'wh-fab'); fab.type = 'button'; fab.innerHTML = icon; fab.setAttribute('aria-label', t('btn'));
    fab.addEventListener('click', start); document.body.appendChild(fab);
    // Only show the small floating whistle once the big one scrolls off screen
    if (title && 'IntersectionObserver' in window) { fab.hidden = true; new IntersectionObserver(([e]) => { fab.hidden = e.isIntersecting; }).observe(big); }
    new MutationObserver(() => { draw(); fab.setAttribute('aria-label', t('btn')); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && ov) closeOv(); });
    poll(); setInterval(() => { if (document.visibilityState === 'visible') poll(); }, 60 * 1000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') poll(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
