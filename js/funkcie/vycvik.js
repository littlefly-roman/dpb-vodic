/* Výcvik – „Prejdi si službu vopred“ (pre nových vodičov).
   Zoberie existujúce dáta (grafikon kurzu, koľaje obratísk, prestávky a striedania z karty), zostaví kroky (vycvik-kroky.js)
   a ukáže ich po jednom na celej obrazovke: Späť / Ďalej + posuvník. Žiadne nové dáta, žiadny server, žiadna poloha.
   Dve vstupné miesta (obe len pre tých, ktorým to povolí PRAVA.csv, stĺpec vycvik – bez povolenia sa nič neukáže):
     1) dlhé podržanie na pruhu odchodov na karte služby (pripoj),
     2) Nastavenia → Výcvik: vlastná služba alebo iná služba (podľa kurzu a dňa).
   Prečo cez pruh a Nastavenia: aby to nezaberalo miesto na karte a bežný vodič si to nevšimol. */
(function () {
  var P = window.DpbPomocne;
  var K = window.DpbVycvikKroky;
  var esc = P.esc;

  function povolene() { return !!(window.DpbPrava && window.DpbPrava.moze("vycvik")); }
  function typDna(date) { return window.Calendar && window.Calendar.getDayType ? window.Calendar.getDayType(new Date(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10))) : 1; }
  function sk(t) { var q = String(t || "").split(":"); return q.length > 1 ? (+q[0]) * 3600 + (+q[1]) * 60 + (+q[2] || 0) : null; }

  // Jazdy kurzu v rozsahu služby (rovnaký výber ako pruh odchodov), s názvami zastávok
  async function jazdyKurzu(kurz, date, od, do_) {
    var S = window.DpbStretnutia;
    if (!S || !S._t || !S._t.nacitajObehy || !kurz) return [];
    var d = await S._t.nacitajObehy(date);
    var p = String(kurz).split("/");
    if (!d || !p[1]) return [];
    var obeh = d.obehy[String(p[0]).padStart(3, "0") + String(p[1]).padStart(2, "0") + d.typ];
    if (!obeh) return [];
    var odS = sk(od), doS = sk(do_);
    if (odS == null || doS == null) return [];
    doS = window.DpbCas.koniecPoPolnoci(odS, doS, 86400);
    var out = [];
    obeh.forEach(function (sp) {
      if (!sp.stops || sp.stops.length < 2) return;
      var t0 = S._t.cas(sp.stops[0]);
      if (t0 == null) return;
      var sh = t0 < odS && t0 + 86400 >= odS ? 86400 : 0;   // jazda po polnoci patrí ešte k tejto službe
      if (t0 + sh < odS || t0 + sh >= doS) return;
      out.push({ z: sp.stops.map(function (z) { return { nazov: S._t.nazovStanice(d.stanice, z.st), t: (S._t.cas(z) != null ? S._t.cas(z) : S._t.prich(z)) + sh }; }) });
    });
    return out;
  }

  // Vstup pre zostav() z karty služby (service = položka dňa s _karta, _vzor, date)
  async function vstupZoSluzby(service) {
    var k = (service && service._karta) || {}, vz = service && service._vzor;
    var v = { od: k.od, do: k.do, jazdy: [], obratiska: [], prestavky: [], striedania: [] };
    if (vz === "STRIEDAČ") {
      (service._kurzy || k.kurzy || []).forEach(function (r) { v.striedania.push({ kurz: r.kurz, prebera: r.prebera, odovzdava: r.odovzdava, meno: r.meno || "" }); });
    } else if (k.kurz) {
      try { v.jazdy = await jazdyKurzu(k.kurz, service.date, k.od, k.do); } catch (e) {}
      try { v.obratiska = window.obratiskaKurzu ? await window.obratiskaKurzu(k.kurz, service.date, k.od, k.do) : []; } catch (e) {}   // obratiská s koľajou aj výhybky; čas je text "H:MM:SS"
      v.prestavky = (k["prestávka"] || []).map(function (p) { return { prebera: p.prebera, odovzdava: p.odovzdava, zastavka: p["zastávka"] || k["zastávka"] || "", striedac: p.str_meno || "" }; });
    }
    return v;
  }

  function otvor(service) {
    if (!povolene()) return;   // právo sa overuje aj tu, nielen pri zobrazení tlačidla
    var k = (service && service._karta) || {};
    vstupZoSluzby(service).then(function (v) {
      var kroky = K.zostav(v);
      if (kroky.length < 3) { if (window._showToast) window._showToast("Pre túto službu nie je dosť údajov na prehliadku.", 3000); return; }
      okno(kroky, (k.kurz || service._vzor || "Služba") + " · " + (service.date || ""));
    });
  }

  function okno(kroky, nadpis) {
    var i = 0;
    var o = document.createElement("div"); o.className = "vyc-okno"; o.setAttribute("role", "dialog"); o.setAttribute("aria-label", "Prejsť si službu");
    o.innerHTML = '<div class="vyc-hl"><div class="vyc-hl-t">Prejsť si službu<small>' + esc(nadpis) + '</small></div><button type="button" class="vyc-zavri" aria-label="Zavrieť">✕</button></div>' +
      '<div class="vyc-pocet"></div><div class="vyc-telo"><div class="vyc-cas"></div><div class="vyc-miesto"></div><div class="vyc-veta"></div></div>' +
      '<input type="range" class="vyc-pas" min="0" max="' + (kroky.length - 1) + '" value="0" aria-label="Krok">' +
      '<div class="vyc-tl"><button type="button" class="sp">Späť</button><button type="button" class="hl dalej">Ďalej</button></div>' +
      '<div class="vyc-pozn">Ide o prehliadku podľa grafikonu, nie o živú jazdu.</div>';
    function q(s) { return o.querySelector(s); }
    function kresli() {
      var s = kroky[i];
      q(".vyc-pocet").textContent = "Krok " + (i + 1) + " z " + kroky.length;
      q(".vyc-cas").textContent = s.cas;
      q(".vyc-miesto").textContent = s.miesto;
      q(".vyc-veta").textContent = s.veta;   // textContent: žiadne vkladanie HTML
      q(".vyc-pas").value = i;
      q(".sp").disabled = i === 0;
      q(".dalej").disabled = i === kroky.length - 1;
    }
    q(".sp").addEventListener("click", function () { if (i > 0) { i--; kresli(); } });
    q(".dalej").addEventListener("click", function () { if (i < kroky.length - 1) { i++; kresli(); } });
    q(".vyc-pas").addEventListener("input", function () { i = +this.value; kresli(); });
    q(".vyc-zavri").addEventListener("click", function () { o.remove(); });
    document.body.appendChild(o);
    kresli();
  }

  // ── dlhé podržanie na pruhu odchodov (karta služby) ──
  // Ťuknutie ostáva kartě (neruší sa). Po podržaní sa nasledujúci „click“ zahodí, aby sa karta neotvorila.
  function pripoj(box, service) {
    if (!box || box._vyc) return;
    box._vyc = true;
    var tm = null, spustene = false, x0 = 0, y0 = 0;
    function stav() { var ano = povolene(); box.classList.toggle("vyc", ano); box.classList.toggle("podrz", ano); }
    stav();
    document.addEventListener("dpb-prava", stav);
    var zrus = function () { if (tm) { clearTimeout(tm); tm = null; } };
    box.addEventListener("pointerdown", function (e) {
      if (!povolene() || (e.pointerType === "mouse" && e.button !== 0)) return;
      x0 = e.clientX; y0 = e.clientY; spustene = false; zrus();
      tm = setTimeout(function () { tm = null; spustene = true; try { if (navigator.vibrate) navigator.vibrate(30); } catch (er) {} otvor(service); }, 550);
    });
    box.addEventListener("pointermove", function (e) { if (tm && (Math.abs(e.clientX - x0) > 8 || Math.abs(e.clientY - y0) > 8)) zrus(); });
    ["pointerup", "pointercancel", "pointerleave"].forEach(function (n) { box.addEventListener(n, zrus); });
    box.addEventListener("contextmenu", function (e) { if (povolene()) e.preventDefault(); });
    box.addEventListener("click", function (e) { if (spustene) { spustene = false; e.stopPropagation(); e.preventDefault(); } }, true);
  }

  // ── Nastavenia → Výcvik ──
  var nast = null;   // { rezim: "moja"|"ina", den, kurz, idx }
  function sluzbyVodica(den) {
    var v = P.vodic();
    return (P.sluzbyDna(v.rid, den) || []).filter(function (s) { return s && s._karta && (s._vzor === "SLUŽBA" || s._vzor === "STRIEDAČ"); });
  }
  // iná služba: ktorákoľvek služba v danom dni s rovnakým kurzom
  function najdiInu(den, kurz) {
    var D = window.DPBData, hl = String(kurz || "").trim();
    if (!D || !hl) return null;
    var ids = D.getDrivers();
    for (var i = 0; i < ids.length; i++) {
      var l = D.getServicesForDate(ids[i].rid, den) || [];
      for (var j = 0; j < l.length; j++) if (l[j]._karta && l[j]._karta.kurz === hl && l[j]._vzor === "SLUŽBA") { var s = Object.create(l[j]); s.date = den; return s; }
    }
    return null;
  }
  function kartaNastaveni() {
    var kt = document.getElementById("profilVycvikKarta");
    if (!kt) return null;
    return kt;
  }
  function kresliNastavenia() {
    var kt = kartaNastaveni();
    if (!kt) return;
    nast = nast || { rezim: "moja", den: P.dnes(), kurz: "", idx: 0 };
    var m = nast.rezim === "moja";
    var sl = m ? sluzbyVodica(nast.den) : [];
    if (nast.idx >= sl.length) nast.idx = 0;
    kt.innerHTML = '<div class="employer-detail-row"><span>Výcvik</span><span></span></div>' +
      '<div class="odp-chips" style="margin-bottom:8px"><button type="button" class="odp-chip' + (m ? " odp-chip-on" : "") + '" data-r="moja">Moja služba</button><button type="button" class="odp-chip' + (!m ? " odp-chip-on" : "") + '" data-r="ina">Iná služba</button></div>' +
      '<div class="vyc-nast"><input type="date" id="vycDen" value="' + esc(nast.den) + '">' +
      (m ? (sl.length ? '<select id="vycSl">' + sl.map(function (s, n) { var k = s._karta; return '<option value="' + n + '"' + (n === nast.idx ? " selected" : "") + ">" + esc((k.kurz || s._vzor) + " · " + (k.od || "") + "–" + (k.do || "")) + "</option>"; }).join("") + "</select>" : '<div class="vyc-chyba">V tento deň nemáš službu.</div>')
        : '<input type="text" id="vycKurz" placeholder="Kurz, napr. 9/4" value="' + esc(nast.kurz) + '" autocapitalize="off" autocomplete="off">') +
      '<div class="vyc-chyba" id="vycChyba"></div></div>' +
      '<button type="button" id="vycStart" class="profil-nacitat">Prejsť si službu</button>' +
      '<div class="profil-pozn">Prehliadka služby krok za krokom podľa grafikonu: výjazd, všetky jazdy, obratiská s koľajou, výhybky, prestávka, koniec. Nič sa nikam neodosiela.</div>';
    kt.querySelectorAll("[data-r]").forEach(function (b) { b.addEventListener("click", function () { nast.rezim = b.getAttribute("data-r"); kresliNastavenia(); }); });
    var d = kt.querySelector("#vycDen"); d.addEventListener("change", function () { if (d.value) { nast.den = d.value; nast.idx = 0; kresliNastavenia(); } });
    var s = kt.querySelector("#vycSl"); if (s) s.addEventListener("change", function () { nast.idx = +s.value; });
    var ku = kt.querySelector("#vycKurz"); if (ku) ku.addEventListener("input", function () { nast.kurz = ku.value; });
    kt.querySelector("#vycStart").addEventListener("click", function () {
      var ch = kt.querySelector("#vycChyba"), sv = null;
      if (m) sv = sl[nast.idx] || null; else sv = najdiInu(nast.den, nast.kurz);
      if (!sv) { ch.textContent = m ? "Vyber službu." : "Takú službu v tento deň nenachádzam."; return; }
      ch.textContent = "";
      var cp = Object.create(sv); cp.date = nast.den;
      otvor(cp);
    });
  }
  function pouziNastavenia() {
    var kt = kartaNastaveni();
    if (!kt) return;
    var ano = povolene();
    kt.style.display = ano ? "" : "none";
    if (ano) kresliNastavenia(); else kt.innerHTML = "";
  }
  document.addEventListener("dpb-prava", pouziNastavenia);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", pouziNastavenia); else pouziNastavenia();

  window.DpbVycvik = { pripoj: pripoj, otvor: otvor, povolene: povolene, _vstup: vstupZoSluzby };
})();
