/* Washington high schools section: school finder, rights, help line, and a reviewed message board by county.
   Posts are sent to Formspree and only show after the site owner adds them to school-board.json. */
(function () {
  var FORM = "https://formspree.io/f/maeoqrdp";
  var WIKI = "https://en.wikipedia.org/w/api.php?action=parse&page=List_of_high_schools_in_Washington_(state)&prop=text&format=json&formatversion=2&origin=*";
  var CACHE = "wa-hs-v2", LOOKS = "wa-hs-looks-v2", ANY_LOGO = false;
  var NOT_PUBLIC = /christian|catholic|adventist|lutheran|baptist|jesuit|seminary|holy names|bishop|saint |st\. |bible|islamic|jewish|waldorf|montessori|juvenile|detention|correction|justice center|overlake|annie wright|charles wright|bush school|lakeside school|northwest school|forest ridge|bellarmine|o'dea|gonzaga|archbishop|seattle academy|university prep|eastside prep|tri-cities prep|dartmoor|king's|cristo rey|private/i;
  var RED = "#e0141e";

  function lang() { try { return localStorage.getItem("site-lang") === "es" ? "es" : "en"; } catch (e) { return "en"; } }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function T(en, es) { return '<span class="st-i" data-en="' + esc(en) + '" data-es="' + esc(es) + '">' + esc(lang() === "es" ? es : en) + "</span>"; }
  function t(en, es) { return lang() === "es" ? es : en; }

  var WHO = [["me", "Me", "Yo"], ["parent", "My parent", "Mi mamá o papá"], ["sibling", "My brother or sister", "Mi hermano o hermana"], ["relative", "Another relative", "Otro familiar"], ["friend", "A friend", "Un amigo o amiga"], ["other", "Someone else", "Otra persona"]];
  function whoLabel(k) { for (var i = 0; i < WHO.length; i++) if (WHO[i][0] === k) return t(WHO[i][1], WHO[i][2]); return ""; }

  var css = ""
    + "#schools .sc-search{width:100%;box-sizing:border-box;font:inherit;font-size:1.1rem;padding:12px 16px;border:2px solid #dbdbdb;border-radius:999px;background:#fafafa;color:#000;margin:6px 0 12px}"
    + "#schools .sc-search:focus{outline:none;border-color:" + RED + "}"
    + "#schools .sc-chips{display:flex;gap:8px;overflow-x:auto;padding-bottom:8px;margin-bottom:8px}"
    + "#schools .sc-chip{flex:none;font:inherit;font-size:.95rem;font-weight:700;border:2px solid " + RED + ";border-radius:999px;padding:6px 14px;background:#fff;color:#000;cursor:pointer;white-space:nowrap}"
    + "#schools .sc-chip[aria-pressed=true]{background:" + RED + ";color:#fff}"
    + "#schools .sc-list{list-style:none;margin:0;padding:0;max-height:420px;overflow-y:auto}"
    + "#schools .sc-row{display:flex;align-items:center;gap:12px;width:100%;text-align:left;font:inherit;background:#fff;border:0;border-bottom:1px solid #efefef;padding:10px 4px;cursor:pointer;color:#000}"
    + "#schools .sc-row:hover{background:#fff6f6}"
    + "#schools .sc-row[data-look] .sc-av{background:var(--s1);color:var(--s1t);box-shadow:inset 0 0 0 3px var(--s2),0 0 0 2px var(--s1)}"
    + "#schools .sc-open[data-look]{border-color:var(--s1);background:linear-gradient(180deg,color-mix(in srgb,var(--s1) 14%,#fff),#fff 160px)}"
    + "#schools .sc-open[data-look] .sc-box{background:color-mix(in srgb,var(--s1) 9%,#fff)}"
    + "#schools .sc-open[data-look] .sc-box b,#schools .sc-open[data-look] .sc-who{color:var(--s1d)}"
    + "#schools .sc-open[data-look] .sc-call,#schools .sc-open[data-look] .sc-send{background:var(--s1);color:var(--s1t)!important;box-shadow:0 0 0 3px var(--s2)}"
    + "#schools .sc-emb{float:right;width:92px;height:104px;margin:0 0 8px 12px;filter:drop-shadow(0 6px 14px rgba(0,0,0,.2));animation:scEmb .6s cubic-bezier(.2,.8,.2,1)}"
    + "#schools .sc-logo{object-fit:contain;background:#fff;border-radius:16px;padding:6px;box-sizing:border-box}"
    + "@keyframes scEmb{from{transform:scale(.6) rotate(-8deg);opacity:0}}"
    + "#schools .sc-mascot{display:inline-block;margin-top:8px;font-weight:800;color:var(--s1t);background:var(--s1);border:2px solid var(--s2);border-radius:999px;padding:4px 12px}"
    + "#schools .sc-cols{display:flex;gap:6px;margin-top:8px}#schools .sc-cols i{width:22px;height:22px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px #ccc}"
    + "#schools .sc-av{flex:none;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;font-weight:800;color:#fff;background:" + RED + ";box-shadow:inset 0 0 0 3px #fff,0 0 0 2px " + RED + "}"
    + "#schools .sc-n{font-weight:700;font-size:1.05rem}#schools .sc-c{font-size:.9rem;color:#444}"
    + "#schools .sc-open{border:2px solid " + RED + ";border-radius:18px;padding:16px;margin:12px 0;background:#fff;animation:scIn .25s ease}"
    + "@keyframes scIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}"
    + "@media (prefers-reduced-motion:reduce){#schools .sc-open{animation:none}}"
    + "#schools .sc-open h3{margin:0 0 4px;font-size:1.35rem;font-weight:800}"
    + "#schools .sc-box{background:#fff4f4;border-radius:14px;padding:12px 14px;margin:12px 0}"
    + "#schools .sc-box b{color:" + RED + "}#schools .sc-box ul{margin:6px 0 0;padding-left:20px}"
    + "#schools .sc-call{display:inline-block;margin-top:8px;background:" + RED + ";color:#fff!important;font-weight:800;text-decoration:none;border-radius:999px;padding:10px 18px}"
    + "#schools .sc-post{border:1px solid #dbdbdb;border-radius:14px;padding:12px 14px;margin:8px 0;background:#fff}"
    + "#schools .sc-post .sc-who{font-weight:800;color:" + RED + ";font-size:.9rem}"
    + "#schools textarea,#schools select{width:100%;box-sizing:border-box;font:inherit;font-size:1rem;border:2px solid #dbdbdb;border-radius:14px;padding:10px 12px;background:#fff;color:#000;margin:6px 0}"
    + "#schools textarea{min-height:110px}#schools label.sc-ok{display:flex;gap:8px;align-items:flex-start;font-size:.95rem;margin:6px 0}"
    + "#schools .sc-send{font:inherit;font-weight:800;font-size:1rem;border:0;border-radius:999px;padding:10px 20px;background:" + RED + ";color:#fff;cursor:pointer}"
    + "#schools .sc-send:disabled{opacity:.5;cursor:default}"
    + "#schools .sc-msg{font-weight:700;margin-top:8px}"
    + "#schools .sc-box p{margin:6px 0 0}#schools .sc-box li{margin:4px 0}#schools .sc-src{font-size:.85rem;opacity:.85;margin-top:8px}"
    + "#schools .sc-src a{margin-right:12px}#schools .sc-pl{list-style:none;padding:0!important}#schools .sc-pl li{display:flex;justify-content:space-between;gap:10px;border-bottom:1px solid rgba(0,0,0,.08);padding:6px 0}"
    + "#schools .sc-pl small{opacity:.8;white-space:nowrap}#schools .sc-say{float:right;font:inherit;font-size:.85rem;font-weight:800;border:2px solid currentColor;border-radius:999px;padding:3px 10px;margin:0 0 6px 8px;background:transparent;color:inherit;cursor:pointer}#schools .sc-say[aria-pressed=true]{background:" + RED + ";border-color:" + RED + ";color:#fff}#schools .sc-sayall{float:none;margin:10px 0 0;font-size:.95rem;padding:6px 14px}#schools .sc-tag{display:inline-block;font-size:.75rem;font-weight:800;text-transform:uppercase;letter-spacing:.04em;border-radius:6px;padding:1px 6px;margin-right:6px;background:" + RED + ";color:#fff}";

  var schools = [], counties = [], board = [], county = "", query = "", openKey = "";

  function parse(html) {
    var doc = new DOMParser().parseFromString(html, "text/html");
    var root = doc.querySelector(".mw-parser-output") || doc.body;
    var out = [], c = "", h3 = "", priv = false, seen = {};
    var tw = doc.createTreeWalker(root, 1), n;
    while ((n = tw.nextNode())) {
      var tag = n.tagName;
      if (tag === "H2") { c = n.textContent.trim(); h3 = ""; priv = false; }
      else if (tag === "H3") { h3 = n.textContent.trim(); priv = /private/i.test(h3); }
      else if (tag === "H4") { priv = /private/i.test(n.textContent); }
      else if (tag === "LI" && /County$/.test(c) && !priv && !n.closest(".navbox,.reflist,.references,.toc")) {
        var txt = "";
        n.childNodes.forEach(function (x) { if (x.nodeName !== "UL" && x.nodeName !== "SUP") txt += x.textContent; });
        txt = txt.replace(/\[\d+\]/g, "").replace(/\(.*?\)/g, "").replace(/\s+/g, " ").trim();
        if (!txt || NOT_PUBLIC.test(txt)) continue;
        var i = txt.indexOf(", "), name = i > 0 ? txt.slice(0, i) : txt, city = i > 0 ? txt.slice(i + 2) : h3;
        var key = name + "|" + c;
        if (seen[key]) continue; seen[key] = 1;
        var a = n.querySelector("a[href^='/wiki/']");
        out.push({ n: name, c: city.trim(), k: c, w: a ? (a.getAttribute("title") || "") : "" });
      }
    }
    return out;
  }

  function loadSchools() {
    try {
      var hit = JSON.parse(localStorage.getItem(CACHE) || "null");
      if (hit && hit.at > Date.now() - 7 * 864e5 && hit.list.length) return Promise.resolve(hit.list);
    } catch (e) {}
    return fetch(WIKI).then(function (r) { return r.json(); }).then(function (j) {
      var list = parse(j.parse.text);
      try { localStorage.setItem(CACHE, JSON.stringify({ at: Date.now(), list: list })); } catch (e) {}
      return list;
    });
  }

  function loadBoard() {
    return fetch("school-board.json?x=" + Date.now()).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; });
  }

  // School colors and mascot, read from each school's Wikipedia infobox and cached for 30 days.
  var looks = {}, want = {}, asked = {}, timer = 0;
  try { var lc = JSON.parse(localStorage.getItem(LOOKS) || "null"); if (lc && lc.at > Date.now() - 30 * 864e5) looks = lc.v || {}; } catch (e) {}
  var NAMED = { "old gold": "#cfb53b", "vegas gold": "#c5b358", "athletic gold": "#ffb81c", "metallic gold": "#d4af37", "kelly green": "#4cbb17", "forest green": "#228b22", "hunter green": "#355e3b", "dark green": "#00563f", "royal blue": "#2251c4", "navy blue": "#14295b", "columbia blue": "#9bcbeb", "carolina blue": "#7bafd4", "light blue": "#6cace4", "sky blue": "#62b5e5", "powder blue": "#9bc4e2", "dark blue": "#1f2a5c", "cardinal red": "#c41e3a", "scarlet": "#d21f3c", "crimson": "#a6192e", "cardinal": "#c41e3a", "maroon": "#7a1f2b", "burgundy": "#800020", "garnet": "#7b1e2e", "red": "#c8102e", "orange": "#ff7f1f", "gold": "#ffc72c", "yellow": "#ffd100", "green": "#00843d", "teal": "#00838f", "turquoise": "#30b0b5", "blue": "#0b4ea2", "navy": "#14295b", "purple": "#582c83", "violet": "#6d3fa0", "black": "#111111", "white": "#ffffff", "silver": "#a7a8aa", "gray": "#7a7d80", "grey": "#7a7d80", "brown": "#6b3e26", "cream": "#f3e5c0", "emerald": "#00915a", "pink": "#e75480", "copper": "#b87333", "bronze": "#a97142", "tan": "#c9a66b" };
  var NAMES = Object.keys(NAMED).sort(function (a, b) { return b.length - a.length; });
  function clean(v) {
    return v.replace(/<ref[^>]*\/>/g, "").replace(/<ref[\s\S]*?<\/ref>/g, "").replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]+>/g, " ")
      .replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, "$1").replace(/\{\{[^{}]*\}\}/g, " ").replace(/'{2,}/g, "").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  }
  function field(txt, names) {
    var m = txt.match(new RegExp("\\n\\s*\\|\\s*(?:" + names + ")\\s*=[ \\t]*([\\s\\S]*?)(?=\\n\\s*\\||\\n\\s*\\}\\})", "i"));
    return m ? m[1].trim() : "";
  }
  function colorsOf(raw) {
    raw = raw.replace(/\{\{\s*colou?r ?box\s*\|\s*([^|}]+)[^}]*\}\}/gi, " $1 ");
    var out = [], m, re = /#([0-9a-f]{6}|[0-9a-f]{3})\b/gi;
    while ((m = re.exec(raw)) && out.length < 3) out.push("#" + m[1].toLowerCase());
    if (out.length >= 2) return out;
    var words = " " + clean(raw).toLowerCase() + " ", hits = [];
    NAMES.forEach(function (k) {
      var re2 = new RegExp("[^a-z]" + k + "(?=[^a-z])"), mm;
      while ((mm = re2.exec(words))) { hits.push([mm.index, NAMED[k]]); words = words.slice(0, mm.index + 1) + " ".repeat(k.length) + words.slice(mm.index + 1 + k.length); }
    });
    hits.sort(function (a, b) { return a[0] - b[0]; });
    return out.concat(hits.map(function (h) { return h[1]; })).slice(0, 3);
  }
  function lum(h) {
    h = h.replace("#", ""); if (h.length === 3) h = h.replace(/./g, "$&$&");
    var c = [0, 2, 4].map(function (i) { var v = parseInt(h.substr(i, 2), 16) / 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); });
    return .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
  }
  function lookOf(txt) {
    var cols = colorsOf(field(txt, "colou?rs|school_colou?rs|colou?r")).filter(function (c, i, a) { return a.indexOf(c) === i; });
    // Lead with a strong color; white or very light ones go second.
    cols.sort(function (a, b) { return (lum(a) > .8) - (lum(b) > .8); });
    var mascot = clean(field(txt, "mascot|nickname|team_name|athletics_nickname")).replace(/^the\s+/i, "").split(/[,;(]| and /)[0].trim();
    if (mascot.length > 40) mascot = "";
    // Logo file from the infobox. "image" is often a photo of the building, so take it only if its name says logo.
    var file = (function () {
      var f = ["logo", "seal", "emblem", "crest"].map(function (k) { return field(txt, k); }).filter(Boolean)[0];
      if (!f) { f = field(txt, "image"); if (!/logo|seal|emblem|crest|mascot/i.test(f)) f = ""; }
      f = f.replace(/^\[\[/, "").replace(/^(file|image):/i, "").split(/[|\]]/)[0].replace(/<!--[\s\S]*?-->/g, "").trim();
      return /\.(png|svg|jpe?g|gif|webp)$/i.test(f) ? f : "";
    })();
    if (!cols.length && !mascot && !file) return null;
    return { c: cols, m: mascot, f: file };
  }
  function lookStyle(lk) {
    if (!lk || !lk.c || !lk.c.length) return "";
    var a = lk.c[0], b = lk.c[1] || "#ffffff", light = lum(a) > .45;
    return ' data-look="1" style="--s1:' + a + ";--s2:" + b + ";--s1t:" + (light ? "#000" : "#fff") + ";--s1d:" + (light ? "#333" : a) + '"';
  }
  // Real logo: shown only when it is freely licensed on Wikimedia Commons, unless ANY_LOGO is true.
  function getLogo(lk) {
    if (!lk || !lk.f || "u" in lk) return;
    lk.u = 0;
    fetch("https://en.wikipedia.org/w/api.php?action=query&prop=imageinfo&iiprop=url&iiurlwidth=240&format=json&formatversion=2&origin=*&titles=" + encodeURIComponent("File:" + lk.f))
      .then(function (r) { return r.json(); }).then(function (j) {
        var p = j.query && j.query.pages && j.query.pages[0], ii = p && p.imageinfo && p.imageinfo[0];
        if (ii && (ANY_LOGO || p.imagerepository === "shared")) lk.u = ii.thumburl || ii.url;
        saveLooks();
        if (lk.u && document.querySelector("#schools .sc-open")) { var y = window.scrollY; render(); window.scrollTo(0, y); }
      }).catch(function () {});
  }
  function emblem(s, lk) {
    if (lk && lk.u) return '<img class="sc-emb sc-logo" src="' + esc(lk.u) + '" alt="' + esc(s.n) + ' logo" referrerpolicy="no-referrer">';
    getLogo(lk);
    if (!lk || !lk.c || !lk.c.length) return "";
    var a = lk.c[0], b = lk.c[1] || "#ffffff", fg = lum(a) > .45 ? "#111" : "#fff";
    var ch = esc((lk.m || s.n).charAt(0).toUpperCase());
    return '<svg class="sc-emb" viewBox="0 0 92 104" aria-hidden="true"><path d="M46 3 L87 16 V50 C87 76 68 93 46 101 C24 93 5 76 5 50 V16 Z" fill="' + b + '" stroke="' + a + '" stroke-width="4"/>'
      + '<path d="M46 13 L78 23 V50 C78 70 64 84 46 91 C28 84 14 70 14 50 V23 Z" fill="' + a + '"/>'
      + '<text x="46" y="64" text-anchor="middle" font-size="40" font-weight="900" font-family="Georgia,serif" fill="' + fg + '" stroke="' + b + '" stroke-width="1.2">' + ch + "</text></svg>";
  }
  function saveLooks() { try { localStorage.setItem(LOOKS, JSON.stringify({ at: Date.now(), v: looks })); } catch (e) {} }
  function fetchLooks() {
    timer = 0;
    var titles = Object.keys(want).slice(0, 20);
    titles.forEach(function (t) { delete want[t]; asked[t] = 1; });
    if (!titles.length) return;
    var url = "https://en.wikipedia.org/w/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&redirects=1&format=json&formatversion=2&origin=*&titles=" + encodeURIComponent(titles.join("|"));
    fetch(url).then(function (r) { return r.json(); }).then(function (j) {
      var q = j.query || {}, back = {};
      (q.normalized || []).concat(q.redirects || []).forEach(function (x) { back[x.to] = (back[x.to] || []).concat(back[x.from] || [x.from]); });
      (q.pages || []).forEach(function (p) {
        var txt = p.revisions && p.revisions[0] && p.revisions[0].slots && p.revisions[0].slots.main.content;
        var lk = txt ? lookOf(txt) : null;
        [p.title].concat(back[p.title] || []).forEach(function (t) { looks[t] = lk || 0; });
      });
      titles.forEach(function (t) { if (!(t in looks)) looks[t] = 0; });
      saveLooks(); paint();
    }).catch(function () {}).then(function () { if (Object.keys(want).length && !timer) timer = setTimeout(fetchLooks, 200); });
  }
  var io = window.IntersectionObserver ? new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var w = e.isIntersecting && e.target.getAttribute("data-w");
      if (w && !(w in looks) && !asked[w]) { want[w] = 1; if (!timer) timer = setTimeout(fetchLooks, 250); }
    });
  }, { rootMargin: "300px" }) : null;
  function watchRows(box) {
    if (!io) return;
    io.disconnect();
    box.querySelectorAll(".sc-row[data-w]").forEach(function (r) { if (r.getAttribute("data-w")) io.observe(r); });
  }
  // Fill in colors without rebuilding the list, so the search box and the open school stay as they are.
  function paint() {
    var box = document.getElementById("sc-body"); if (!box) return;
    var needOpen = false;
    box.querySelectorAll(".sc-row[data-w]").forEach(function (r) {
      var lk = looks[r.getAttribute("data-w")];
      if (!lk || r.hasAttribute("data-look")) return;
      var m = lookStyle(lk).match(/style="([^"]*)"/); if (!m) return;
      r.setAttribute("data-look", "1"); r.setAttribute("style", m[1]);
      if (r.getAttribute("aria-expanded") === "true") needOpen = true;
    });
    if (needOpen) { var y = window.scrollY; render(); window.scrollTo(0, y); }
  }

  // Nearby public places and confirmed reports for an open school.
  // The school is found with OpenStreetMap (Nominatim), then libraries and community centers near it come from the same service.
  // Only the school's name and town are sent; nothing about the visitor. Results are kept for 30 days on this device.
  var NEAR = "wa-hs-near-v2", near = {}, reports = null;
  try { var nc = JSON.parse(localStorage.getItem(NEAR) || "null"); if (nc && nc.at > Date.now() - 30 * 864e5) near = nc.v || {}; } catch (e) {}
  function saveNear() { try { var v = {}; Object.keys(near).forEach(function (k) { if (near[k].st === "ok" || near[k].st === "none") v[k] = near[k]; }); localStorage.setItem(NEAR, JSON.stringify({ at: Date.now(), v: v })); } catch (e) {} }
  function miles(a, b, c, d) { var r = Math.PI / 180, x = Math.sin((c - a) * r / 2), y = Math.sin((d - b) * r / 2); return 7917.6 * Math.asin(Math.sqrt(x * x + Math.cos(a * r) * Math.cos(c * r) * y * y)); }
  function rerender() { if (document.querySelector("#schools .sc-open")) { var y = window.scrollY; render(); window.scrollTo(0, y); } }
  var NOM = "https://nominatim.openstreetmap.org/search?format=json&limit=5&addressdetails=1&countrycodes=us&viewbox=-124.85,49.05,-116.9,45.5&bounded=1&q=";
  function findSchool(s) {
    var tries = [s.n + ", " + s.c + ", Washington", s.n + ", Washington"].filter(function (q, i, a) { return a.indexOf(q) === i; });
    function next(i) {
      if (i >= tries.length) return Promise.resolve(null);
      return fetch(NOM + encodeURIComponent(tries[i])).then(function (r) { return r.json(); }).then(function (j) {
        // Prefer a result that really is a school. A bus stop or street with the same name must not become the school's address.
        var hit = (j || []).filter(function (e) { return e.type === "school" || e.type === "college"; })[0];
        if (!hit) return i + 1 < tries.length ? next(i + 1) : j && j[0] ? { ll: [+j[0].lat, +j[0].lon], sure: false } : null;
        var a = hit.address || {}, town = a.city || a.town || a.village || a.hamlet || s.c, st = a.road ? (a.house_number ? a.house_number + " " : "") + a.road : "";
        return { ll: [+hit.lat, +hit.lon], sure: true, num: !!(st && a.house_number), at: (st ? st + ", " : "") + town + ", WA" + (a.postcode ? " " + a.postcode : "") };
      });
    }
    return next(0);
  }
  // Members-only halls are tagged as community centers in OpenStreetMap; leave them out.
  var CLUB = /american legion|vfw|veterans of foreign wars|elks|moose|eagles|lodge|masonic|grange|young life|junior achievement/i;
  function getNear(s) {
    var key = s.n + "|" + s.k;
    if (near[key]) return;
    near[key] = { st: "wait" };
    findSchool(s).then(function (f) {
      if (!f) { near[key] = { st: "none" }; return; }
      var ll = f.ll;
      // Two searches inside a box about 1.7 miles around the school, a second apart (Nominatim's limit is one per second).
      var vb = "&viewbox=" + (ll[1] - .035) + "," + (ll[0] + .025) + "," + (ll[1] + .035) + "," + (ll[0] - .025);
      function look(word, type) {
        return fetch("https://nominatim.openstreetmap.org/search?format=json&limit=10&bounded=1" + vb + "&q=" + encodeURIComponent(word)).then(function (r) { return r.json(); })
          .then(function (j) { return (j || []).filter(function (e) { return e.class === "amenity" && e.type === type && e.name; }); });
      }
      return look("library", "library").then(function (libs) {
        return new Promise(function (ok) { setTimeout(ok, 1100); }).then(function () { return look("community center", "community_centre"); }).then(function (cc) {
          var seen = {}, list = libs.concat(cc).map(function (e) {
            var la = +e.lat, lo = +e.lon;
            return { n: e.name, ty: e.type === "library" ? "lib" : "cc", la: la, lo: lo, d: miles(ll[0], ll[1], la, lo) };
          }).filter(function (p) { if (seen[p.n] || p.d > 1.7 || CLUB.test(p.n)) return false; seen[p.n] = 1; return true; })
            .sort(function (a, b) { return a.d - b.d; });
          // Libraries first, then the closest community centers, five in all.
          list = list.filter(function (p) { return p.ty === "lib"; }).slice(0, 2).concat(list.filter(function (p) { return p.ty === "cc"; })).slice(0, 5).sort(function (a, b) { return a.d - b.d; });
          near[key] = { st: "ok", ll: ll, p: list, at: f.at || "", sure: f.sure, num: f.num };
        });
      });
    }).catch(function () { near[key] = { st: "fail" }; }).then(function () { saveNear(); rerender(); });
  }
  function getReports() {
    if (reports) return;
    reports = [];
    fetch("data.json").then(function (r) { return r.json(); }).then(function (j) {
      reports = (Array.isArray(j) ? j : []).filter(function (x) { return x && x.evidence === true && x.town; });
      rerender();
    }).catch(function () {});
  }
  function townLL(name) { var g = window.WA_GEO || {}; return g[name] || null; }
  // Where the school is: street address, map and directions.
  function whereHTML(s) {
    var nr = near[s.n + "|" + s.k], q = s.n + ", " + (s.c ? s.c + ", " : "") + "Washington", ok = nr && nr.st === "ok" && nr.sure;
    if (!nr) getNear(s);
    var map = ok ? "https://www.openstreetmap.org/?mlat=" + nr.ll[0] + "&mlon=" + nr.ll[1] + "#map=17/" + nr.ll[0] + "/" + nr.ll[1] : "https://www.openstreetmap.org/search?query=" + encodeURIComponent(q);
    var go = "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(ok && nr.num ? s.n + ", " + nr.at : q);
    return '<div class="sc-box">' + sayButton() + "<b>" + T("Where it is", "Dónde está") + "</b><p>"
      + (ok ? '<span class="sc-at notranslate" translate="no" dir="ltr">' + esc(nr.at) + "</span>" : !near[s.n + "|" + s.k] || near[s.n + "|" + s.k].st === "wait" ? T("Finding the address...", "Buscando la dirección...") : T("We couldn't confirm the street address. Use the map or directions.", "No pudimos confirmar la dirección. Usa el mapa o cómo llegar.")) + "</p>"
      + (ok && !nr.num ? "<p>" + T("In an emergency, call 911 and give the school's name, street and town.", "En una emergencia, llama al 911 y da el nombre de la escuela, la calle y la ciudad.") + "</p>" : "")
      + (ok && nr.num ? "<p>" + T("In an emergency, call 911 and give the school's name and this address.", "En una emergencia, llama al 911 y da el nombre de la escuela y esta dirección.") + "</p>" : "")
      + '<a class="sc-call sc-go" href="' + esc(go) + '" target="_blank" rel="noopener">' + T("Directions", "Cómo llegar") + '</a> <a class="sc-call sc-go" href="' + esc(map) + '" target="_blank" rel="noopener">' + T("Map", "Mapa") + '</a><div class="sc-src">'
      + T("Map data: OpenStreetMap contributors. Check with your school before relying on it.", "Datos del mapa: colaboradores de OpenStreetMap. Confirma con tu escuela.") + "</div></div>";
  }
  function placesHTML(s) {
    var key = s.n + "|" + s.k, nr = near[key], map = "https://www.openstreetmap.org/search?query=" + encodeURIComponent("library near " + s.n + ", " + s.c + ", Washington");
    var head = '<div class="sc-box">' + sayButton() + '<b>' + T("Public places nearby", "Lugares públicos cercanos") + "</b><p>" + T("Libraries and community centers close to campus. They have staff and are open to everyone, so they are good places to meet a parent or trusted adult after school or if you can't get home. Check hours before you count on one.", "Bibliotecas y centros comunitarios cerca de la escuela. Tienen personal y están abiertos a todos, así que son buenos lugares para encontrarte con un familiar o adulto de confianza después de clases o si no puedes llegar a casa. Revisa el horario antes de contar con uno.") + "</p>";
    var body;
    if (!nr || nr.st === "wait") { getNear(s); body = "<p>" + T("Looking up places near this school...", "Buscando lugares cerca de esta escuela...") + "</p>"; }
    else if (nr.st === "ok" && nr.p.length) body = '<ul class="sc-pl">' + nr.p.map(function (p) {
        return '<li><span><span class="sc-tag">' + (p.ty === "lib" ? T("Library", "Biblioteca") : T("Community center", "Centro comunitario")) + '</span><a href="https://www.openstreetmap.org/?mlat=' + p.la + "&mlon=" + p.lo + "#map=18/" + p.la + "/" + p.lo + '" target="_blank" rel="noopener">' + esc(p.n) + "</a></span><small>" + p.d.toFixed(1) + " mi</small></li>";
      }).join("") + "</ul>";
    else body = "<p>" + T("No library or community center found close by. ", "No encontramos una biblioteca o centro comunitario cerca. ") + '<a href="' + map + '" target="_blank" rel="noopener">' + T("Search the map", "Buscar en el mapa") + "</a></p>";
    return head + body + '<div class="sc-src">' + T("Map data: OpenStreetMap contributors.", "Datos del mapa: colaboradores de OpenStreetMap.") + "</div></div>";
  }
  function reportsHTML(s) {
    getReports();
    var nr = near[s.n + "|" + s.k], ll = nr && nr.ll, town = (s.c || "").toLowerCase();
    var list = (reports || []).map(function (x) {
      var t2 = townLL(x.town), d = ll && t2 ? miles(ll[0], ll[1], t2[0], t2[1]) : null;
      return { x: x, d: d, same: x.town.toLowerCase() === town };
    }).filter(function (o) { return o.same || (o.d != null && o.d <= 5); })
      .sort(function (a, b) { return a.x.date < b.x.date ? 1 : -1; }).slice(0, 6);
    return '<div class="sc-box">' + sayButton() + '<b>' + T("Confirmed reports nearby", "Reportes confirmados cerca") + "</b><p>"
      + T("Reports from this site in " + (s.c || "this town") + " or towns within 5 miles, backed by at least two sources. Most are known only by town, not exact spot.", "Reportes de este sitio en " + (s.c || "este pueblo") + " o pueblos a menos de 5 millas, con al menos dos fuentes. La mayoría solo se conocen por pueblo, no por lugar exacto.") + "</p>"
      + (list.length ? '<ul class="sc-pl">' + list.map(function (o) {
          var x = o.x;
          return '<li><span><a href="' + esc(/^https:\/\//.test(x.url || "") ? x.url : "#") + '" target="_blank" rel="noopener">' + esc(x.title) + "</a>" + (x.place ? " · " + esc(x.place) : "") + "<br><small>" + esc(x.town) + " · " + esc(x.source_kind || "") + "</small></span><small>" + esc(x.date) + "</small></li>";
        }).join("") + "</ul>"
        : "<p>" + (reports && reports.length ? T("None on record near here.", "No hay reportes cerca de aquí.") : T("Loading...", "Cargando...")) + "</p>")
      + "</div>";
  }

  // Read aloud. Uses the site's voice feature (voice.js, window.siteVoice) when it is there, so both speak the same way;
  // otherwise the browser's own speech, one sentence at a time because Chrome cuts off long text.
  var TTS = "speechSynthesis" in window ? window.speechSynthesis : null, sayBtn = null;
  function sayStop() { if (window.siteVoice && window.siteVoice.stop) window.siteVoice.stop(); else if (TTS) TTS.cancel(); if (sayBtn) sayBtn.setAttribute("aria-pressed", "false"); sayBtn = null; }
  function say(text, btn) {
    sayStop();
    if (!text) return;
    sayBtn = btn; btn.setAttribute("aria-pressed", "true");
    if (window.siteVoice && window.siteVoice.speak) { window.siteVoice.speak(text); }
    else if (TTS) {
      var lg = lang() === "es" ? "es-US" : "en-US", vs = TTS.getVoices().filter(function (v) { return v.lang && v.lang.toLowerCase().indexOf(lg.slice(0, 2)) === 0; });
      var v = vs.filter(function (x) { return x.localService; })[0] || vs[0];
      (text.match(/[^.!?;:]+[.!?;:]*\s*/g) || [text]).forEach(function (c) { var u = new SpeechSynthesisUtterance(c.trim()); u.lang = lg; if (v) u.voice = v; TTS.speak(u); });
    }
    // Clear the pressed look once speech ends.
    var mine = btn, tick = setInterval(function () { if (sayBtn !== mine) return clearInterval(tick); if (window.siteVoice && window.siteVoice.busy ? !window.siteVoice.busy() : TTS && !TTS.speaking && !TTS.pending) { clearInterval(tick); sayStop(); } }, 500);
  }
  function sayText(el) {
    var c = el.cloneNode(true);
    c.querySelectorAll(".sc-say,.sc-src,.sc-tag,form,svg,img").forEach(function (x) { x.remove(); });
    c.querySelectorAll("li").forEach(function (li) { li.appendChild(document.createTextNode(/[.!?]\s*$/.test(li.textContent) ? " " : ". ")); });
    c.querySelectorAll("br").forEach(function (x) { x.replaceWith(". "); });
    c.querySelectorAll("b,p,h3,small,a").forEach(function (b) { if (!/[.!?:]\s*$/.test(b.textContent)) b.appendChild(document.createTextNode(". ")); });
    var txt = c.textContent + (/[.!?:]\s*$/.test(c.textContent) ? "" : ". ");
    // Say dates as words: 2026-08-03 becomes August 3, 2026.
    return txt.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, function (m, y, mo, d) { return new Date(+y, +mo - 1, +d).toLocaleDateString(lang() === "es" ? "es-US" : "en-US", { month: "long", day: "numeric", year: "numeric" }); })
      .replace(/\s·\s/g, ", ").replace(/([.!?:])(\s*[.,])+/g, "$1").replace(/\s+/g, " ").trim();
  }
  function sayButton(all) { return TTS || window.siteVoice ? '<button type="button" class="sc-say' + (all ? " sc-sayall" : "") + '" aria-pressed="false">' + (all ? T("Read this school's page aloud", "Leer esta página en voz alta") : T("Read aloud", "Leer en voz alta")) + "</button>" : ""; }

  function rowsHTML() {
    var q = query.toLowerCase();
    var list = schools.filter(function (s) {
      return (!county || s.k === county) && (!q || (s.n + " " + s.c + " " + s.k).toLowerCase().indexOf(q) >= 0);
    }).slice(0, 150);
    if (!list.length) return '<p>' + T("No schools match. Try another name or town.", "No hay escuelas con ese nombre. Prueba otro nombre o ciudad.") + "</p>";
    return '<ul class="sc-list">' + list.map(function (s) {
      var key = s.n + "|" + s.k, html = '<li><button class="sc-row" data-key="' + esc(key) + '" data-w="' + esc(s.w || "") + '" aria-expanded="' + (key === openKey) + '"' + lookStyle(looks[s.w]) + '>'
        + '<span class="sc-av">' + esc(s.n.charAt(0)) + '</span><span><span class="sc-n">' + esc(s.n) + '</span><br><span class="sc-c">' + esc((s.c ? s.c + " · " : "") + s.k) + "</span></span></button></li>";
      if (key === openKey) html += "<li>" + openHTML(s) + "</li>";
      return html;
    }).join("") + "</ul>";
  }

  function openHTML(s) {
    var posts = board.filter(function (p) { return p.county === s.k; });
    var lk = looks[s.w];
    return '<div class="sc-open"' + lookStyle(lk) + ">" + emblem(s, lk) + '<h3 class="sc-name notranslate" translate="no">' + esc(s.n) + "</h3><div class=\"sc-c\">" + esc((s.c ? s.c + " · " : "") + s.k) + "</div>"
      + (lk && lk.m ? '<div class="sc-mascot">' + T("Home of the ", "Hogar de los ") + esc(lk.m) + "</div>" : "")
      + (lk && lk.c && lk.c.length ? '<div class="sc-cols">' + lk.c.map(function (c) { return '<i style="background:' + c + '"></i>'; }).join("") + "</div>" : "")
      + sayButton(true)
      + whereHTML(s)
      + '<div class="sc-box">' + sayButton() + '<b>' + T("Your rights if immigration agents come to school", "Tus derechos si llegan agentes de inmigración a la escuela") + "</b><ul>"
      + "<li>" + T("Every kid in Washington can go to public school, no matter their or their family's immigration status. You never have to tell your school your status.", "Todo niño en Washington puede ir a la escuela pública, sin importar su estatus migratorio o el de su familia. Nunca tienes que decirle tu estatus a tu escuela.") + "</li>"
      + "<li>" + T("Immigration agents can't go into classrooms, offices or other areas not open to the public without permission.", "Los agentes de inmigración no pueden entrar a salones, oficinas u otras áreas que no están abiertas al público sin permiso.") + "</li>"
      + "<li>" + T("Staff must ask agents for a court order or warrant signed by a judge, and send them to the principal. They can't let agents go anywhere the order doesn't name.", "El personal debe pedir a los agentes una orden firmada por un juez y mandarlos con el director. No pueden dejarlos ir a ningún lugar que la orden no nombre.") + "</li>"
      + "<li>" + T("Your school can't hand your records to immigration agents without a judge's order or subpoena, and your family must be told first.", "Tu escuela no puede dar tus registros a agentes de inmigración sin una orden de un juez o citación, y tu familia debe saberlo antes.") + "</li>"
      + "<li>" + T("These protections also cover school events, field trips and bus stops.", "Estas protecciones también cubren eventos escolares, excursiones y paradas del autobús.") + "</li>"
      + "</ul></div>"
      + '<div class="sc-box">' + sayButton() + '<b>' + T("If an agent stops or questions you", "Si un agente te detiene o te hace preguntas") + "</b><ul>"
      + "<li>" + T("Stay calm. You can say \"I choose to remain silent\" and ask for your parent and a lawyer.", "Mantén la calma. Puedes decir \"Elijo guardar silencio\" y pedir a tu mamá o papá y un abogado.") + "</li>"
      + "<li>" + T("Ask \"Am I free to go?\" If they say yes, walk away calmly. Don't run: running can give officers a reason to hold you.", "Pregunta \"¿Me puedo ir?\" Si dicen que sí, aléjate con calma. No corras: correr les puede dar una razón para detenerte.") + "</li>"
      + "<li>" + T("Don't lie, don't show false papers, and don't sign anything without a lawyer.", "No mientas, no muestres documentos falsos y no firmes nada sin un abogado.") + "</li>"
      + "<li>" + T("Tell a teacher or the office right away. Write down names, badge numbers and what happened.", "Avisa a un maestro o a la oficina de inmediato. Anota nombres, números de placa y lo que pasó.") + "</li>"
      + "<li>" + T("If fear about immigration keeps you home, the school must excuse the absence. Talk to your counselor.", "Si el miedo por inmigración te hace quedarte en casa, la escuela debe justificar la falta. Habla con tu consejero.") + "</li>"
      + '</ul><div class="sc-src">' + T("Sources: ", "Fuentes: ")
      + '<a href="https://ospi.k12.wa.us/sites/default/files/2026-10/202610_protections-immigrant-students-washington-public-schools_english.pdf" target="_blank" rel="noopener">' + T("OSPI guide for schools", "Guía de OSPI para escuelas") + "</a>"
      + '<a href="https://www.atg.wa.gov/know-your-rights-civil-immigration-enforcement-washington" target="_blank" rel="noopener">' + T("WA Attorney General: know your rights", "Fiscal General de WA: conoce tus derechos") + "</a></div></div>"
      + '<div class="sc-box">' + sayButton() + '<b>' + T("Parents: your rights and what to do", "Padres: sus derechos y qué hacer") + "</b><ul>"
      + "<li>" + T("Before anything happens, update your emergency contacts. List someone you trust who can pick up your child.", "Antes de que pase algo, actualice sus contactos de emergencia. Ponga a alguien de confianza que pueda recoger a su hijo.") + "</li>"
      + "<li>" + T("You never have to give the school your immigration status or a Social Security number to enroll your child.", "Nunca tiene que dar a la escuela su estatus migratorio ni un número de Seguro Social para inscribir a su hijo.") + "</li>"
      + "<li>" + T("Ask the school in writing not to share your child's directory information, and ask to see its immigration enforcement policy.", "Pida por escrito que la escuela no comparta la información de directorio de su hijo, y pida ver su política sobre inmigración.") + "</li>"
      + "<li>" + T("The school must ask agents for a judge's order before they talk to your child, and should make a reasonable effort to tell you.", "La escuela debe pedir a los agentes una orden de un juez antes de que hablen con su hijo, y debe hacer un esfuerzo razonable por avisarle.") + "</li>"
      + "<li>" + T("If agents are there now, call the office. Ask where your child is, what paper the agents showed and who signed it. Then call a lawyer.", "Si hay agentes ahora, llame a la oficina. Pregunte dónde está su hijo, qué papel mostraron los agentes y quién lo firmó. Luego llame a un abogado.") + "</li>"
      + "<li>" + T("If going to the school is not safe for you, send the emergency contact.", "Si no es seguro para usted ir a la escuela, mande al contacto de emergencia.") + "</li>"
      + "<li>" + T("You have the right to a free interpreter when you talk with the school.", "Tiene derecho a un intérprete gratis cuando hable con la escuela.") + "</li></ul></div>"
      + '<div class="sc-box">' + sayButton() + '<b>' + T("If you work or volunteer at the school", "Si trabaja o es voluntario en la escuela") + "</b><ul>"
      + "<li>" + T("Tell the principal right away, and send the agents to the principal.", "Avise al director de inmediato y mande a los agentes con el director.") + "</li>"
      + "<li>" + T("Ask for a court order or warrant signed by a judge. The district or its lawyer checks it.", "Pida una orden firmada por un juez. El distrito o su abogado la revisa.") + "</li>"
      + "<li>" + T("Don't share records, schedules or who is in class. Don't open areas the order doesn't name.", "No comparta registros, horarios ni quién está en clase. No abra áreas que la orden no nombre.") + "</li>"
      + "<li>" + T("Don't physically block agents. Write down names, badge numbers, times and what was said.", "No bloquee físicamente a los agentes. Anote nombres, números de placa, horas y lo que se dijo.") + "</li>"
      + "<li>" + T("Bus drivers: if agents are waiting at a stop, the state guide says keep circling, don't let students off, and call your supervisor.", "Conductores: si hay agentes esperando en una parada, la guía estatal dice que sigan circulando, no bajen a los estudiantes y llamen a su supervisor.") + "</li></ul></div>"
      + '<div class="sc-box">' + sayButton() + '<b>' + T("If there's an intruder or emergency at school", "Si hay un intruso o emergencia en la escuela") + "</b><p>" + T("Many Washington schools use the Standard Response Protocol. Follow your teacher and the drills you practiced. Your school's own plan comes first.", "Muchas escuelas de Washington usan el Protocolo de Respuesta Estándar. Sigue a tu maestro y los simulacros que practicaste. El plan de tu escuela va primero.") + "</p><ul>"
      + "<li><b>" + T("Lockdown: ", "Encierro: ") + "</b>" + T("Locks, lights, out of sight. Lock the door, turn off the lights, get away from the door window and stay silent. Don't open the door; police or staff will open it.", "Cerrar, apagar, esconderse. Cierra la puerta con llave, apaga las luces, aléjate de la ventana de la puerta y guarda silencio. No abras la puerta; la policía o el personal la abrirán.") + "</li>"
      + "<li>" + T("In a hallway when lockdown starts? Get into the nearest room that locks. If you can't, get out of sight or leave the building if it's safe.", "¿Estás en el pasillo cuando empieza el encierro? Entra al salón más cercano que se pueda cerrar. Si no puedes, escóndete o sal del edificio si es seguro.") + "</li>"
      + "<li><b>" + T("Secure: ", "Asegurar: ") + "</b>" + T("Get inside. Outside doors are locked and class goes on.", "Entra al edificio. Las puertas de afuera se cierran y la clase sigue.") + "</li>"
      + "<li><b>" + T("Hold: ", "Esperar: ") + "</b>" + T("Stay in your room and keep the halls clear until the all-clear.", "Quédate en tu salón y deja los pasillos libres hasta que avisen.") + "</li>"
      + "<li><b>" + T("Evacuate: ", "Evacuar: ") + "</b>" + T("Go calmly to the spot staff name. If you get split from your class, join another group and tell that teacher your name.", "Ve con calma al lugar que indique el personal. Si te separas de tu clase, únete a otro grupo y dile tu nombre a ese maestro.") + "</li>"
      + "<li>" + T("Ask your school where families pick up students after an emergency, and make a plan with your family for who picks you up.", "Pregunta a tu escuela dónde recogen las familias a los estudiantes después de una emergencia, y haz un plan con tu familia sobre quién te recoge.") + "</li>"
      + '</ul><div class="sc-src">' + T("Source: ", "Fuente: ") + '<a href="https://iloveuguys.org/" target="_blank" rel="noopener">' + T("Standard Response Protocol (I Love U Guys Foundation)", "Protocolo de Respuesta Estándar (I Love U Guys Foundation)") + "</a></div></div>"
      + placesHTML(s) + reportsHTML(s)
      + '<div class="sc-box">' + sayButton() + '<b>' + T("Need help now?", "¿Necesitas ayuda ahora?") + "</b><br>" + T("Text the Washington Immigrant Solidarity Network hotline to report ICE activity or get help for your family. Weekdays, 7 a.m. to 2 p.m. If someone is in danger, call 911.", "Manda un mensaje a la línea de la Red de Solidaridad con Inmigrantes de Washington para reportar actividad de ICE u obtener ayuda para tu familia. Lunes a viernes, 7 a.m. a 2 p.m. Si alguien está en peligro, llama al 911.")
      + '<br><a class="sc-call" href="sms:+18447243737">' + T("Text", "Mensaje") + ' 1-844-724-3737</a> <a class="sc-call" href="#help-near">' + T("Find a legal office", "Buscar ayuda legal") + "</a></div>"
      + "<h4>" + T("Student board: ", "Muro de estudiantes: ") + esc(s.k) + "</h4>"
      + "<p class=\"sc-c\">" + T("Posts are grouped by county, not by school, so no one can trace them back to you. Every post is checked before it shows.", "Las publicaciones se agrupan por condado, no por escuela, para que nadie pueda saber que eres tú. Cada publicación se revisa antes de aparecer.") + "</p>"
      + (posts.length ? posts.map(function (p) {
          return '<div class="sc-post"><div class="sc-who">' + esc(whoLabel(p.who)) + "</div>" + esc(p.text) + "</div>";
        }).join("") : "<p>" + T("No posts here yet.", "Todavía no hay publicaciones aquí.") + "</p>")
      + formHTML(s) + "</div>";
  }

  function formHTML(s) {
    return '<form class="sc-form" data-county="' + esc(s.k) + '"><b>' + T("Share what happened", "Cuenta lo que pasó") + "</b>"
      + '<select name="who" required aria-label="' + esc(t("Who was affected?", "¿A quién le afectó?")) + '"><option value="">' + esc(t("Who was affected?", "¿A quién le afectó?")) + "</option>"
      + WHO.map(function (w) { return '<option value="' + w[0] + '">' + esc(t(w[1], w[2])) + "</option>"; }).join("") + "</select>"
      + '<textarea name="text" maxlength="1000" required placeholder="' + esc(t("How were you or your family affected? How are you doing?", "¿Cómo te afectó a ti o a tu familia? ¿Cómo estás?")) + '"></textarea>'
      + '<label class="sc-ok"><input type="checkbox" name="ok" required> <span>' + T("I didn't include any names, addresses, phone numbers, or the name of my school.", "No incluí nombres, direcciones, teléfonos ni el nombre de mi escuela.") + "</span></label>"
      + '<button class="sc-send" type="submit">' + T("Send for review", "Enviar para revisión") + '</button><div class="sc-msg" role="status"></div></form>';
  }

  function render() {
    var box = document.getElementById("sc-body");
    if (!box) return;
    box.innerHTML = rowsHTML();
    watchRows(box);
  }

  function chips() {
    var el = document.getElementById("sc-chips");
    el.innerHTML = ['<button class="sc-chip" data-c="" aria-pressed="' + (!county) + '">' + esc(t("All", "Todos")) + "</button>"].concat(counties.map(function (c) {
      return '<button class="sc-chip" data-c="' + esc(c) + '" aria-pressed="' + (c === county) + '">' + esc(c.replace(/ County$/, "")) + "</button>";
    })).join("");
  }

  function build() {
    var style = document.createElement("style");
    style.textContent = css;
    document.head.appendChild(style);
    var sec = document.createElement("section");
    sec.id = "schools";
    sec.className = "hs-card";
    sec.innerHTML = "<h2><strong>" + T("High school students", "Estudiantes de preparatoria") + "</strong></h2>"
      + "<p><strong>" + T("Find your school to see your rights, get help, and read or share how ICE has affected students and families in your county.", "Busca tu escuela para ver tus derechos, pedir ayuda y leer o contar cómo ICE ha afectado a estudiantes y familias en tu condado.") + "</strong></p>"
      + '<input class="sc-search" id="sc-q" type="search" autocomplete="off">'
      + '<div class="sc-chips" id="sc-chips"></div><div id="sc-body"><p>' + T("Loading schools…", "Cargando escuelas…") + "</p></div>"
      + '<p class="sc-c">' + T("School list from Wikipedia's list of Washington high schools.", "Lista de escuelas de la lista de preparatorias de Washington en Wikipedia.") + "</p>";
    var after = document.getElementById("whistle") || document.getElementById("totals") || document.getElementById("active");
    if (after && after.parentNode) after.parentNode.insertBefore(sec, after.nextSibling);
    else (document.querySelector(".hs") || document.body).appendChild(sec);

    var q = document.getElementById("sc-q");
    q.placeholder = t("Search your school or town", "Busca tu escuela o ciudad");
    q.addEventListener("input", function () { query = q.value; openKey = ""; render(); });

    sec.addEventListener("click", function (e) {
      var chip = e.target.closest(".sc-chip");
      if (chip) { county = chip.getAttribute("data-c"); openKey = ""; chips(); render(); return; }
      var sb = e.target.closest(".sc-say");
      if (sb) {
        if (sb.getAttribute("aria-pressed") === "true") { sayStop(); return; }
        var open = sb.closest(".sc-open"), boxes = sb.classList.contains("sc-sayall") ? [].slice.call(open.querySelectorAll(".sc-box")) : [sb.closest(".sc-box")];
        say((sb.classList.contains("sc-sayall") ? sayText(open.querySelector("h3")) + " " : "") + boxes.map(sayText).join(" "), sb);
        return;
      }
      var row = e.target.closest(".sc-row");
      if (row) sayStop();
      if (row) {
        var k = row.getAttribute("data-key"), w = row.getAttribute("data-w"); openKey = openKey === k ? "" : k;
        if (w && !(w in looks) && !asked[w]) { want[w] = 1; clearTimeout(timer); timer = setTimeout(fetchLooks, 0); }
        render();
      }
    });

    sec.addEventListener("submit", function (e) {
      var f = e.target.closest(".sc-form");
      if (!f) return;
      e.preventDefault();
      var btn = f.querySelector(".sc-send"), msg = f.querySelector(".sc-msg");
      btn.disabled = true;
      var data = new FormData();
      data.append("_subject", "Student board post: " + f.getAttribute("data-county"));
      data.append("type", "school-board");
      data.append("county", f.getAttribute("data-county"));
      data.append("who", f.who.value);
      data.append("text", f.text.value);
      data.append("lang", lang());
      fetch(FORM, { method: "POST", body: data, headers: { Accept: "application/json" } }).then(function (r) {
        if (!r.ok) throw 0;
        f.reset();
        msg.textContent = t("Thanks. Your post will show here after it's reviewed.", "Gracias. Tu publicación aparecerá aquí después de ser revisada.");
      }).catch(function () {
        msg.textContent = t("That didn't send. Check your connection and try again.", "No se pudo enviar. Revisa tu conexión e inténtalo de nuevo.");
      }).then(function () { btn.disabled = false; });
    });

    document.addEventListener("click", function (e) {
      if (e.target.closest(".st-lang")) setTimeout(function () { q.placeholder = t("Search your school or town", "Busca tu escuela o ciudad"); chips(); render(); }, 50);
    });

    Promise.all([loadSchools(), loadBoard()]).then(function (r) {
      schools = r[0]; board = Array.isArray(r[1]) ? r[1] : [];
      var seen = {};
      schools.forEach(function (s) { seen[s.k] = 1; });
      counties = Object.keys(seen).sort();
      chips(); render();
    }).catch(function () {
      document.getElementById("sc-body").innerHTML = "<p>" + T("Couldn't load the school list. Refresh to try again.", "No se pudo cargar la lista de escuelas. Recarga la página.") + "</p>";
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build); else build();
})();
