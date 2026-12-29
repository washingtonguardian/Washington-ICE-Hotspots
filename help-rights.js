/* help-rights.js: two sections under "Get help".
   1. "Where to get help": immigration legal offices in Washington with address, phone, map and directions, sorted by distance.
      The distance is worked out on this device. The town or location you pick is never sent anywhere.
   2. "Your rights: what to do": short lists for home, street, car, work, school, a break-in or fake agent, and when someone is taken.
   Offices were checked December 28, 2026. To change one, edit OFFICES below. src "own" = from the group's own site, "dir" = from immigrationlawhelp.org.
   English and Spanish are written here. Arabic and Persian come from the site's translator.
   Remove the <script src="help-rights.js"> line in index.html to take it off. */
(() => {
  const LANG = (() => { try { return localStorage.getItem('site-lang') || 'en'; } catch (e) { return 'en'; } })();
  const ES = LANG === 'es';
  const T = (en, es) => (ES ? es : en);
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const link = (text, href, cls) => { const a = el('a', cls, text); a.href = href; if (/^https:/.test(href)) { a.target = '_blank'; a.rel = 'noopener'; } return a; };
  const digits = (s) => s.replace(/\D/g, '');

  // name, city, street address, phone, [lat, lon], where it was checked, note
  const OFFICES = [
    ['Northwest Immigrant Rights Project (NWIRP), Seattle', 'Seattle', '615 2nd Ave, Suite 400, Seattle, WA 98104', '206-587-4009', [47.6027, -122.3333], 'own', ['Toll free 1-800-445-5771. Mon-Fri 9:30-noon and 1-4:30.', 'Gratis 1-800-445-5771. Lun-vie 9:30-12 y 1-4:30.']],
    ['NWIRP, Tacoma', 'Tacoma', '2209 N Pearl St, Suite 200, Tacoma, WA 98406', '253-235-9279', [47.2682, -122.5140], 'own', ['For someone held at the Tacoma detention center, call 253-383-0519.', 'Si la persona está en el centro de detención de Tacoma, llama al 253-383-0519.']],
    ['NWIRP, Granger (Yakima Valley)', 'Granger', '121 Sunnyside Ave, Granger, WA 98932', '509-854-2100', [46.3441, -120.1946], 'own', ['Toll free 1-888-756-3641. Mon-Fri 9:30-noon and 1-4:30.', 'Gratis 1-888-756-3641. Lun-vie 9:30-12 y 1-4:30.']],
    ['NWIRP, Wenatchee', 'Wenatchee', '620 N Emerson Ave, Suite 201, Wenatchee, WA 98801', '509-570-0054', [47.4309, -120.3225], 'own', ['Toll free 1-866-271-2084. Mon-Fri 9:30-noon and 1-4:30.', 'Gratis 1-866-271-2084. Lun-vie 9:30-12 y 1-4:30.']],
    ['Colectiva Legal del Pueblo', 'Burien', '13838 1st Ave S, Burien, WA 98168', '206-931-1514', [47.4785, -122.3333], 'own'],
    ['Catholic Charities Eastern Washington, immigration legal', 'Spokane', '12 E 5th Ave, Spokane, WA 99202', '509-358-4250', [47.6514, -117.4110], 'own'],
    ['Manzanita Immigrant Legal Aid', 'Spokane', '222 W Mission Ave, Suite 210, Spokane, WA 99201', '509-309-8404', [47.6721, -117.4151], 'own', ['Call or text first to confirm the address. Its pages list two.', 'Llama o manda mensaje antes para confirmar la dirección. Sus páginas muestran dos.']],
    ['Catholic Community Services, immigration legal', 'Seattle', '100 23rd Ave S, Seattle, WA 98144', '206-328-6314', [47.6012, -122.3016], 'dir'],
    ['Asian Counseling and Referral Service', 'Seattle', '3639 Martin Luther King Jr Way S, Seattle, WA 98144', '206-695-7566', [47.5708, -122.2973], 'dir'],
    ["Refugee Women's Alliance (ReWA)", 'Seattle', '4008 Martin Luther King Jr Way S, Seattle, WA 98108', '206-721-0243', [47.5678, -122.2958], 'dir'],
    ['International Rescue Committee', 'SeaTac', '1200 S 192nd St, Suite 101, SeaTac, WA 98148', '206-623-2105', [47.4314, -122.3193], 'dir'],
    ['World Relief Western Washington', 'Kent', '23835 Pacific Hwy S, Suite 100, Kent, WA 98032', '253-277-1121', [47.3879, -122.2969], 'dir'],
    ['Tacoma Community House', 'Tacoma', '1314 S L St, Tacoma, WA 98405', '253-383-3951', [47.2495, -122.4533], 'dir'],
    ['KIAC Immigration Legal Services', 'Bremerton', '3627 Wheaton Way, Bremerton, WA 98310', '360-616-0479', [47.5988, -122.6306], 'dir'],
    ['Ukrainian Community Center of Washington', 'Mukilteo', '12420 Evergreen Dr, Mukilteo, WA 98275', '425-430-8229', [47.8852, -122.2867], 'dir'],
    ['Catholic Community Services, family immigration', 'Mount Vernon', '300 S 1st St, Suite C, Mount Vernon, WA 98273', '360-416-7095', [48.4205, -122.3370], 'dir'],
    ['Skagit Legal Aid', 'Mount Vernon', '325 Pine St, Mount Vernon, WA 98273', '360-230-8101', [48.4182, -122.3382], 'dir'],
    ['Lutheran Community Services Northwest', 'Vancouver', '3600 Main St, Suite 200, Vancouver, WA 98663', '360-694-5624', [45.6479, -122.6690], 'dir'],
    ['La Casa Hogar', 'Yakima', '106 S 6th St, Yakima, WA 98901', '509-426-7039', [46.6022, -120.4980], 'dir', ['Citizenship help.', 'Ayuda con la ciudadanía.']],
    ['Justice for Our Neighbors, Central Washington', 'Ellensburg', '210 N Ruby St, Ellensburg, WA 98926', '509-300-1101', [46.9937, -120.5443], 'dir'],
    ['Hand in Hand Immigration Services', 'Wenatchee', '18 N Mission St, Wenatchee, WA 98801', '509-888-4833', [47.4248, -120.3137], 'dir'],
    ['World Relief Tri-Cities', 'Richland', '2600 N Columbia Center Blvd, Suite 206, Richland, WA 99352', '509-734-5477', [46.2316, -119.2234], 'dir']
  ].map(([name, city, addr, phone, ll, src, note]) => ({ name, city, addr, phone, ll, src, note }));

  const miles = (a, b) => {
    const r = Math.PI / 180, x = Math.sin((b[0] - a[0]) * r / 2), y = Math.sin((b[1] - a[1]) * r / 2);
    return 7917.6 * Math.asin(Math.sqrt(x * x + Math.cos(a[0] * r) * Math.cos(b[0] * r) * y * y));
  };
  // Towns with known spots: the map's list, plus the towns that have an office.
  const places = () => { const g = {}; OFFICES.forEach((o) => { g[o.city] = o.ll; }); return Object.assign(g, window.WA_GEO || {}); };
  const findTown = (q) => { const g = places(), k = Object.keys(g).find((n) => n.toLowerCase() === String(q).trim().toLowerCase()); return k ? { name: k, ll: g[k] } : null; };
  const sorted = (ll) => OFFICES.map((o) => ({ o, d: miles(ll, o.ll) })).sort((a, b) => a.d - b.d);
  const mapUrl = (q) => 'https://www.openstreetmap.org/search?query=' + encodeURIComponent(q);
  const goUrl = (q) => 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(q);

  // ---------- Your rights ----------
  // say: words to say out loud, in English, with what they mean. src: where the advice comes from.
  const AG = [['WA Attorney General: know your rights', 'Fiscal General de WA: conoce tus derechos'], 'https://www.atg.wa.gov/know-your-rights-civil-immigration-enforcement-washington'];
  const WIT = [['WA Attorney General: witnessing enforcement', 'Fiscal General de WA: si eres testigo'], 'https://www.atg.wa.gov/know-your-rights-witnessing-immigration-enforcement-activity'];
  const CARDS = [
    { id: 'home', h: ['Agents are at your door', 'Agentes en tu puerta'],
      say: [['I do not consent to you entering. Please slide the warrant under the door.', 'No doy permiso para que entren. Pase la orden por debajo de la puerta.']],
      yes: [['Keep the door closed. You can talk through it or a window.', 'Mantén la puerta cerrada. Puedes hablar a través de ella o de una ventana.'],
        ['Ask to see the warrant under the door or against a window.', 'Pide ver la orden por debajo de la puerta o contra una ventana.'],
        ['Check four things: a judge signed it, the name is right, the address is right, and the date has not passed.', 'Revisa cuatro cosas: la firmó un juez, el nombre es correcto, la dirección es correcta y no está vencida.'],
        ['A paper signed only by ICE or Homeland Security does not let them in without permission.', 'Un papel firmado solo por ICE o Seguridad Nacional no les permite entrar sin permiso.'],
        ['If they come in anyway, stay calm and say "I do not consent." Write down what happened and tell a lawyer.', 'Si entran de todos modos, mantén la calma y di "I do not consent" (no doy permiso). Anota lo que pasó y díselo a un abogado.']],
      no: [["Don't open the door without a judge's warrant.", 'No abras la puerta sin una orden de un juez.'], ["Don't block, push or fight them.", 'No los bloquees, empujes ni pelees.'], ["Don't sign anything without a lawyer.", 'No firmes nada sin un abogado.']], src: [AG] },
    { id: 'street', h: ['Stopped on the street', 'Te detienen en la calle'],
      say: [['Am I free to go?', '¿Me puedo ir?'], ['I choose to remain silent. I want a lawyer.', 'Elijo guardar silencio. Quiero un abogado.']],
      yes: [['Ask if you are free to go. If they say yes, walk away calmly.', 'Pregunta si te puedes ir. Si dicen que sí, aléjate con calma.'],
        ['If they say no, stay silent and ask for a lawyer.', 'Si dicen que no, guarda silencio y pide un abogado.'],
        ['You can say no to a search.', 'Puedes decir que no a un registro.'],
        ['If you have papers showing lawful status, carry them.', 'Si tienes documentos de estatus legal, llévalos contigo.'],
        ['Note names, badge numbers and the agency when it is safe.', 'Anota nombres, números de placa y la agencia cuando sea seguro.']],
      no: [["Don't run. It can give them a reason to hold you.", 'No corras. Les puede dar una razón para detenerte.'], ["Don't lie or show false papers.", 'No mientas ni muestres documentos falsos.'], ["Don't say where you were born or your status.", 'No digas dónde naciste ni tu estatus.']], src: [AG] },
    { id: 'car', h: ['Stopped in your car', 'Te detienen en tu auto'],
      say: [['Why am I being stopped? Am I free to go?', '¿Por qué me detienen? ¿Me puedo ir?'], ['I do not consent to a search.', 'No doy permiso para un registro.']],
      yes: [['Pull over safely and stay in the car unless told to get out.', 'Oríllate con cuidado y quédate en el auto, a menos que te digan que salgas.'],
        ['Keep your hands where they can be seen. You can lower the window part way.', 'Mantén las manos a la vista. Puedes bajar la ventana un poco.'],
        ['In a traffic stop, the driver must show a license, registration and insurance.', 'En una parada de tráfico, quien maneja debe mostrar licencia, registro y seguro.'],
        ['Passengers can stay silent and ask if they are free to go.', 'Los pasajeros pueden guardar silencio y preguntar si se pueden ir.']],
      no: [["Don't drive off or reach for things suddenly.", 'No te vayas manejando ni busques cosas de repente.'], ["Don't answer questions about immigration status.", 'No contestes preguntas sobre estatus migratorio.'], ["Don't give foreign papers unless a lawyer says to.", 'No entregues documentos extranjeros a menos que lo diga un abogado.']],
      src: [[['Immigrant Defense Project: car stops', 'Immigrant Defense Project: paradas de auto'], 'https://www.immigrantdefenseproject.org/ice-car-stops-kyr/']] },
    { id: 'work', h: ['Agents are at work', 'Agentes en el trabajo'],
      say: [['I choose to remain silent. I want a lawyer.', 'Elijo guardar silencio. Quiero un abogado.']],
      yes: [["Agents can be in public areas. They need permission or a judge's warrant for areas that are only for workers.", 'Los agentes pueden estar en áreas públicas. Necesitan permiso o una orden de un juez para entrar a áreas solo para empleados.'],
        ['Stay calm. You can stay silent and ask for a lawyer.', 'Mantén la calma. Puedes guardar silencio y pedir un abogado.'],
        ['Your boss must tell workers within five business days if the government asks to inspect I-9 work forms.', 'Tu jefe debe avisar a los trabajadores en cinco días hábiles si el gobierno pide revisar los formularios I-9.'],
        ['Threats to call immigration on you for speaking up can be reported to Labor & Industries.', 'Si te amenazan con llamar a inmigración por quejarte, puedes reportarlo a Labor & Industries.']],
      no: [["Don't run. Walk, and keep working if you are free to.", 'No corras. Camina, y sigue trabajando si puedes.'], ["Don't show false papers.", 'No muestres documentos falsos.']],
      src: [AG, [['WA Attorney General: rights at work', 'Fiscal General de WA: derechos en el trabajo'], 'https://www.atg.wa.gov/know-your-rights-workplace']] },
    { id: 'school', h: ['Agents are at school', 'Agentes en la escuela'],
      say: [['I want my parent and a lawyer.', 'Quiero a mi mamá o papá y un abogado.']],
      yes: [['Students: tell a teacher or the office right away. You can stay silent.', 'Estudiantes: avisen a un maestro o a la oficina de inmediato. Pueden guardar silencio.'],
        ["Parents: the school must ask for a judge's order before agents talk to your child, and should try to reach you.", 'Padres: la escuela debe pedir una orden de un juez antes de que los agentes hablen con su hijo, y debe intentar avisarles.'],
        ['Staff: send agents to the principal and ask for the order. Let no one past what it names.', 'Personal: manden a los agentes con el director y pidan la orden. No dejen pasar a nadie más allá de lo que dice.']],
      no: [["Don't run from agents or argue with them.", 'No corran de los agentes ni discutan con ellos.'], ["Staff: don't share student records or say who is in class.", 'Personal: no compartan registros ni digan quién está en clase.']],
      more: [['Find your school: address, directions and full lists', 'Busca tu escuela: dirección, cómo llegar y listas completas'], '#schools'],
      src: [[['State school guide (OSPI)', 'Guía estatal para escuelas (OSPI)'], ES ? 'https://ospi.k12.wa.us/sites/default/files/2026-10/202610_protections-immigrant-students-washington-public-schools-spanish-united-states.pdf' : 'https://ospi.k12.wa.us/sites/default/files/2026-10/202610_protections-immigrant-students-washington-public-schools_english.pdf']] },
    { id: 'intruder', h: ['Someone breaks in, or an agent may be fake', 'Alguien entra a la fuerza, o el agente puede ser falso'],
      say: [['Please show me your badge and ID at the window.', 'Muéstreme su placa e identificación por la ventana.']],
      yes: [['In danger? Call 911 and give your address first. If you cannot talk, try texting 911. It works in many areas.', '¿Estás en peligro? Llama al 911 y da tu dirección primero. Si no puedes hablar, manda un mensaje al 911. Funciona en muchas zonas.'],
        ['Get out if you can do it safely. If not, lock yourself in a room, stay quiet and stay out of sight.', 'Sal si puedes hacerlo con seguridad. Si no, enciérrate en un cuarto, guarda silencio y no te dejes ver.'],
        ['Real agents carry a badge and ID, even if their faces are covered. You can ask to see both.', 'Los agentes reales llevan placa e identificación, aunque tengan la cara cubierta. Puedes pedir ver las dos.'],
        ['If you are not sure they are real, call 911 and ask if officers were sent to your address.', 'Si no sabes si son reales, llama al 911 y pregunta si mandaron agentes a tu dirección.'],
        ['Afterward, note the time, clothes, vehicles and which way they went. Leave things as they are for the police.', 'Después, anota la hora, la ropa, los vehículos y hacia dónde se fueron. Deja todo como está para la policía.']],
      no: [["Don't chase or fight an intruder.", 'No persigas ni pelees con el intruso.'], ["Don't pay. Real officers never ask for money, gift cards or favors.", 'No pagues. Los agentes reales nunca piden dinero, tarjetas de regalo ni favores.'], ["Don't fight someone who turns out to be a real officer.", 'No pelees con alguien que resulte ser un agente real.']],
      src: [[['NBC: how to spot a fake ICE agent', 'NBC: cómo reconocer a un agente falso (inglés)'], 'https://www.nbcwashington.com/news/national-international/how-to-identify-fake-ice-agent-impostor-scam/3848974/']] },
    { id: 'taken', h: ['Someone was taken', 'Se llevaron a alguien'],
      say: [['I want a lawyer. I want a bond hearing.', 'Quiero un abogado. Quiero una audiencia de fianza.'], ['I am afraid to go back to my country.', 'Tengo miedo de regresar a mi país. (Dilo solo si es verdad.)', 'I am afraid to go back to my country. (Say this only if it is true.)']],
      yes: [['Write down the time, place, agency and vehicles while you remember.', 'Anota la hora, el lugar, la agencia y los vehículos mientras lo recuerdas.'],
        ['Look them up in the ICE locator. It can take a day or two to show a new arrest.', 'Búscalo en el localizador de ICE. Un arresto nuevo puede tardar uno o dos días en aparecer.'],
        ['Call NWIRP about someone held in Tacoma: 253-383-0519.', 'Llama a NWIRP si la persona está detenida en Tacoma: 253-383-0519.'],
        ['The person held can ask for a lawyer, their consulate, medicine and a bond hearing. If they fear going back, they should say so clearly and often.', 'La persona detenida puede pedir un abogado, su consulado, medicinas y una audiencia de fianza. Si teme regresar a su país, debe decirlo claro y muchas veces.'],
        ['Get the children to the person named in your family plan, and tell the school who may pick them up.', 'Lleva a los niños con la persona de tu plan familiar y avisa a la escuela quién puede recogerlos.']],
      no: [["The person held should not sign anything without a lawyer. It can mean giving up the case.", 'La persona detenida no debe firmar nada sin un abogado. Puede significar renunciar a su caso.'], ["Don't pay anyone who calls promising a release. Check with a lawyer first.", 'No pagues a nadie que llame prometiendo una liberación. Consulta primero con un abogado.']],
      place: { name: ['Where most people in this area are held: Northwest ICE Processing Center', 'Donde está la mayoría de los detenidos de esta zona: Northwest ICE Processing Center'], addr: '1623 E J St, Suite 2, Tacoma, WA 98421', phone: '253-779-6000', note: ['Call before you go. Visiting rules change. If you are not a citizen, talk to a lawyer before visiting.', 'Llama antes de ir. Las reglas de visita cambian. Si no eres ciudadano, habla con un abogado antes de visitar.'] },
      more: [['How to use the ICE locator', 'Cómo usar el localizador de ICE'], '#locate'], src: [AG] },
    { id: 'witness', h: ['You see it happen to someone else', 'Ves que le pasa a otra persona'],
      say: [['I am recording. I am not interfering.', 'Estoy grabando. No estoy interfiriendo.']],
      yes: [['You can film officers in public. Do it openly, with your hands in view.', 'Puedes grabar a los agentes en público. Hazlo abiertamente, con las manos a la vista.'],
        ['Stay far enough back not to get in the way. If told to step back, do it.', 'Quédate lo bastante lejos para no estorbar. Si te dicen que te alejes, hazlo.'],
        ['You can say no to a search of your phone.', 'Puedes decir que no a que revisen tu teléfono.'],
        ['Note the time, place, agency and badge numbers, then text WAISN.', 'Anota la hora, el lugar, la agencia y los números de placa, y manda un mensaje a WAISN.']],
      no: [["Don't touch, block or shout over officers.", 'No toques, bloquees ni grites encima de los agentes.'], ["Don't post the person's face or name without the family's OK.", 'No publiques la cara ni el nombre de la persona sin permiso de la familia.']], src: [WIT] }
  ];
  const pick = (p) => (ES ? p[1] : p[0]);

  const css = `
.hr-form{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.hr-form input{flex:1 1 220px;min-width:0;font:inherit;font-size:1.05rem;padding:12px 14px;border-radius:12px;border:2px solid #8b94ad;background:transparent;color:inherit}
.hr-b{display:inline-flex;align-items:center;justify-content:center;min-height:44px;box-sizing:border-box;font:inherit;font-weight:700;padding:9px 16px;border-radius:999px;border:2px solid currentColor;background:transparent;color:inherit;cursor:pointer;text-decoration:none!important}
html .hs a.hr-b.fill,html .hr-b.fill{background:#c8101a!important;border-color:#c8101a!important;color:#fff!important}
.hr-b:focus-visible,.hr-card summary:focus-visible{outline:3px solid currentColor;outline-offset:2px}
.hr-now{display:flex;flex-wrap:wrap;gap:10px}
.hr-msg{margin:0;font-weight:700}
.hr-list{list-style:none;margin:0;padding:0;display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr))}
.hr-list li,.hr-place{border:1px solid rgba(140,150,180,.45);border-radius:16px;padding:14px;display:grid;gap:6px;align-content:start}
.hr-list b,.hr-place b{font-size:1.05rem;line-height:1.25}
.hr-list p,.hr-place p{margin:0}
.hr-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:4px}
.hr-acts .hr-b{padding:6px 14px;font-size:.95rem}
.hr-cards{display:grid;gap:10px}
.hr-card{border:1px solid rgba(140,150,180,.45);border-radius:16px;overflow:hidden}
.hr-card summary{cursor:pointer;font-weight:800;font-size:1.12rem;padding:14px 16px;min-height:24px}
.hr-in{padding:0 16px 16px;display:grid;gap:12px}
.hr-say{margin:0;padding:12px 14px;border-radius:12px;background:#c8101a;color:#fff;font-weight:800;font-size:1.1rem;line-height:1.35}
.hr-say small{display:block;font-weight:500;font-size:.95rem;margin-top:2px;color:#fff}
.hr-two{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))}
.hr-two h3{margin:0 0 6px;font-size:1.05rem}
.hr-two ul{margin:0;padding-inline-start:1.2rem;display:grid;gap:7px;line-height:1.45}
.hr-two ul,.hr-two li,.hr-list p,.hr-place p,.hr-two h3{color:inherit!important;font-size:1.02rem!important}
html #rights .hr-two li,html #rights .hr-two h3,html #rights .hr-two ul{color:var(--lf-text,#111)!important}
.hr-two h3{font-size:1.1rem!important}
.hs-help ul.hr-list{padding:0}
#help-near,#rights,.hr-card{scroll-margin-top:84px}
#help-near>p,#rights>p{margin:0}
.hr-src{margin:0;font-size:.9rem}
.hr-src a{margin-inline-end:14px}`;

  const acts = (name, addr, phone) => {
    const d = el('div', 'hr-acts');
    const add = (text, href, what) => { const a = link(text, href, 'hr-b'); a.setAttribute('aria-label', what + ': ' + name); d.appendChild(a); };
    add(phone, 'tel:+1' + digits(phone), T('Call', 'Llamar'));
    add(T('Map', 'Mapa'), mapUrl(addr.replace(/, Suite [^,]+/, '')), T('Map', 'Mapa'));
    add(T('Directions', 'Cómo llegar'), goUrl(addr), T('Directions', 'Cómo llegar'));
    d.firstChild.setAttribute('dir', 'ltr'); d.firstChild.setAttribute('translate', 'no');
    return d;
  };
  const fixed = (tag, text) => { const n = el(tag, 'notranslate', text); n.setAttribute('translate', 'no'); n.dir = 'ltr'; return n; };
  const card = (o, d) => {
    const li = el('li');
    li.append(fixed('b', o.name), fixed('p', o.addr));
    if (d != null) li.appendChild(el('p', null, d < 1 ? T('Less than 1 mile away', 'A menos de 1 milla') : T('About ' + Math.round(d) + ' miles away', 'A unas ' + Math.round(d) + ' millas')));
    if (o.note) li.appendChild(el('p', null, pick(o.note)));
    li.appendChild(acts(o.name, o.addr, o.phone));
    return li;
  };

  function finder() {
    const sec = el('section', 'hs-card hs-help' + (ES ? ' notranslate' : '')); sec.id = 'help-near';
    sec.append(el('h2', null, T('Where to get help', 'Dónde pedir ayuda')),
      el('p', null, T('Immigration legal offices in Washington. Many are free or low cost. Call before you go.', 'Oficinas de ayuda legal de inmigración en Washington. Muchas son gratis o de bajo costo. Llama antes de ir.')));
    const now = el('div', 'hr-now');
    now.append(link(T('Text WAISN hotline: ', 'Mensaje a la línea WAISN: ') + '1-844-724-3737', 'sms:+18447243737', 'hr-b fill'),
      link(T('Danger? Call 911', '¿Peligro? Llama al 911'), 'tel:911', 'hr-b'));
    sec.append(now, el('p', null, T('WAISN is a statewide immigrant help line. Mon-Fri 7 a.m. to 2 p.m., in English, Spanish and other languages through interpreters.', 'WAISN es una línea estatal de ayuda a inmigrantes. Lun-vie de 7 a.m. a 2 p.m., en inglés, español y otros idiomas con intérpretes.')));
    const f = el('form', 'hr-form'), inp = el('input'), dl = el('datalist'), out = el('ul', 'hr-list'), msg = el('p', 'hr-msg'), all = el('button', 'hr-b');
    dl.id = 'hr-towns'; inp.type = 'text'; inp.autocomplete = 'off'; inp.setAttribute('list', 'hr-towns'); inp.placeholder = T('Your town', 'Tu ciudad'); inp.setAttribute('aria-label', T('Your town', 'Tu ciudad'));
    const go = el('button', 'hr-b fill', T('Find closest', 'Buscar más cerca')), me = el('button', 'hr-b', T('Use my location', 'Usar mi ubicación'));
    go.type = 'submit'; me.type = all.type = 'button'; msg.setAttribute('role', 'status');
    f.append(inp, dl, go, me);
    sec.append(f, el('p', 'note', T('Your town or location stays on this device.', 'Tu ciudad o ubicación se queda en este dispositivo.')), msg, out, all);
    const src = el('p', 'hr-src', T('Addresses checked December 28, 2026, from each group or from ', 'Direcciones revisadas el 28 de diciembre de 2026, de cada grupo o de '));
    src.append(link('Immigration Law Help', 'https://www.immigrationlawhelp.org/search?state=WA'), document.createTextNode('.')); sec.appendChild(src);
    let from = null, full = false;
    const draw = () => {
      const rows = from ? sorted(from) : OFFICES.map((o) => ({ o, d: null })), n = full ? rows.length : 4;
      out.replaceChildren(...rows.slice(0, n).map((r) => card(r.o, r.d)));
      all.textContent = full ? T('Show fewer', 'Mostrar menos') : T('Show all ' + rows.length + ' offices', 'Mostrar las ' + rows.length + ' oficinas');
      all.setAttribute('aria-expanded', String(full));
    };
    const near = (ll, name) => { from = ll; full = false; draw(); msg.textContent = name ? T('Closest to ' + name + ':', 'Más cerca de ' + name + ':') : T('Closest to you:', 'Más cerca de ti:'); };
    all.addEventListener('click', () => { full = !full; draw(); });
    inp.addEventListener('focus', () => { if (!dl.childElementCount) Object.keys(places()).sort().forEach((n) => { const o = el('option'); o.value = n; dl.appendChild(o); }); });
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const tn = findTown(inp.value);
      if (tn) near(tn.ll, tn.name); else msg.textContent = T('Pick a Washington town from the list, or use your location.', 'Elige una ciudad de Washington de la lista, o usa tu ubicación.');
    });
    me.addEventListener('click', () => {
      const no = () => { msg.textContent = T('Location is off or blocked. Type your town.', 'La ubicación está apagada o bloqueada. Escribe tu ciudad.'); };
      if (!navigator.geolocation) return no();
      msg.textContent = T('Finding you...', 'Buscando...');
      navigator.geolocation.getCurrentPosition((p) => near([p.coords.latitude, p.coords.longitude]), no, { timeout: 10000, maximumAge: 300000 });
    });
    draw();
    // For the voice helper: "where can I get help in Yakima?"
    window.siteHelp = { near: (town) => {
      const tn = town && findTown(town); if (tn) { inp.value = tn.name; near(tn.ll, tn.name); }
      const o = tn ? sorted(tn.ll)[0].o : null;
      return o ? T('The closest office to ' + tn.name + ' is ' + o.name + ', at ' + o.addr + '. The phone number is ' + o.phone + '. Call before you go.', 'La oficina más cercana a ' + tn.name + ' es ' + o.name + ', en ' + o.addr + '. El teléfono es ' + o.phone + '. Llama antes de ir.')
        : T('Here are places to get help. Type your town to see the closest one.', 'Aquí hay lugares para pedir ayuda. Escribe tu ciudad para ver el más cercano.');
    } };
    return sec;
  }

  function rights() {
    const sec = el('section', 'hs-card hs-help' + (ES ? ' notranslate' : '')); sec.id = 'rights';
    sec.append(el('h2', null, T('Your rights: what to do', 'Tus derechos: qué hacer')),
      el('p', null, T('Tap what is happening. These rights apply to everyone in Washington, with or without papers.', 'Toca lo que está pasando. Estos derechos son para todos en Washington, con o sin papeles.')));
    const wrap = el('div', 'hr-cards');
    CARDS.forEach((c) => {
      const d = el('details', 'hr-card'), s = el('summary', null, pick(c.h)), box = el('div', 'hr-in'); d.id = 'rights-' + c.id;
      c.say.forEach(([en, es, note]) => {
        const p = el('p', 'hr-say'); p.appendChild(fixed('span', '“' + en + '”'));
        if (LANG !== 'en' || note) p.appendChild(el('small', null, ES ? 'Significa: ' + es : LANG === 'en' ? 'Say this only if it is true.' : 'This means: ' + (note || en)));
        box.appendChild(p);
      });
      const two = el('div', 'hr-two');
      [[T('Do', 'Haz esto'), c.yes], [T("Don't", 'No hagas esto'), c.no]].forEach(([h, items]) => { const b = el('div'), ul = el('ul'); items.forEach((i) => ul.appendChild(el('li', null, pick(i)))); b.append(el('h3', null, h), ul); two.appendChild(b); });
      box.appendChild(two);
      if (c.place) { const p = el('div', 'hr-place'); p.append(el('b', null, pick(c.place.name)), fixed('p', c.place.addr), el('p', null, pick(c.place.note)), acts('Northwest ICE Processing Center', c.place.addr, c.place.phone)); box.appendChild(p); }
      if (c.more) { const m = el('p'); m.style.margin = '0'; m.appendChild(link(pick(c.more[0]), c.more[1], 'hr-b')); box.appendChild(m); }
      const src = el('p', 'hr-src', T('Source: ', 'Fuente: ')); c.src.forEach(([n, u]) => src.appendChild(link(pick(n), u))); box.appendChild(src);
      d.append(s, box); wrap.appendChild(d);
    });
    sec.append(wrap, el('p', 'note', T('General information, not legal advice. Every case is different, so talk to a lawyer about yours. Checked December 28, 2026.', 'Información general, no asesoría legal. Cada caso es distinto, así que habla con un abogado sobre el tuyo. Revisado el 28 de diciembre de 2026.')));
    return sec;
  }

  const mount = () => {
    const help = document.getElementById('help');
    if (!help || document.getElementById('rights')) return;
    const st = el('style'); st.textContent = css; document.head.appendChild(st);
    const f = finder(), r = rights(); help.after(f, r);
    // Links like #rights-home open that card.
    const openHash = () => { const d = /^#rights-[a-z]+$/.test(location.hash) && document.getElementById(location.hash.slice(1)); if (d) { d.open = true; d.scrollIntoView({ block: 'start' }); } };
    addEventListener('hashchange', openHash); openHash();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
