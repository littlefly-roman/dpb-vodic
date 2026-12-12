/* Profil: údaje prihláseného vodiča a tlačidlo „Odhlásiť sa“.
   Odhlásenie teraz vráti na výber vodiča. Keď pribudne skutočné prihlasovanie,
   zmení sa len funkcia odhlas() – napr. presmerovanie na prihlasovaciu obrazovku. */
(function () {
  var TRAKCIE = { A: "Električka", T: "Autobus", O: "Trolejbus" };

  function el(id) { return document.getElementById(id); }

  function otvor() {
    var rid = window.appState && window.appState.currentDriver;
    var d = (window.DPBData ? DPBData.getDrivers() : []).filter(function (x) {
      return String(x.rid) === String(rid);
    })[0];
    el("profilMeno").textContent = d ? d.meno : rid || "";
    el("profilRid").textContent = rid || "";
    var k = window.DPBData && DPBData.getTrakciaKod ? DPBData.getTrakciaKod(rid) : null;
    el("profilTrakcia").textContent = (k && TRAKCIE[k]) || "–";
    el("burzaView").classList.add("hidden");
    var nv = el("nastaveniaView"); if (nv) nv.classList.add("hidden");
    el("profilView").classList.remove("hidden");
  }

  // Nastavenia: dáta, Disk Google, obrazovka, skúška upozornení, načítanie dát
  function otvorNastavenia() {
    el("burzaView").classList.add("hidden");
    el("profilView").classList.add("hidden");
    var hv = el("hladatView"); if (hv) hv.classList.add("hidden");
    el("nastaveniaView").classList.remove("hidden");
    obnovInfoODatach();
    diag();
  }

  function pred(ms) {
    var m = Math.max(0, Math.round((Date.now() - ms) / 60000));
    if (m < 60) return "pred " + m + " min";
    var h = Math.floor(m / 60);
    if (h < 48) return "pred " + h + " h";
    return "pred " + Math.floor(h / 24) + " dňami";
  }

  function obnovInfoODatach() {
    var i = el("profilDataInfo");
    if (!i) return;
    if (!window._infoODatach) { i.textContent = "–"; return; }
    window._infoODatach().then(function (z) {
      if (!z) { i.textContent = "–"; return; }
      var k = new Date(z.cas);
      i.textContent = "";
      var a = document.createElement("div");
      a.textContent = k.getDate() + ". " + (k.getMonth() + 1) + ". " + String(k.getHours()).padStart(2, "0") + ":" + String(k.getMinutes()).padStart(2, "0") + " (" + pred(z.cas) + ")";
      var b = document.createElement("div");
      b.style.cssText = "color:var(--text-3);font-size:0.9375rem;word-break:break-all";
      b.textContent = z.nazov;
      i.appendChild(a);
      i.appendChild(b);
    }).catch(function () { i.textContent = "–"; });
  }

  // Odhlásenie zmaže z tohto zariadenia všetko, čo sa tu uložilo z exportov a z Disku Google: CSV z IndexedDB,
  // PRAVA/SKUPINY/SPRAVY/OSOBY, druhú prácu (vodič, ktorý sa prihlási po tebe na zdieľanom telefóne, tak nič z toho nenájde) a token Google.
  var ODHLAS_KLUCE = ["dpb_prava_csv", "dpb_skupiny_csv", "dpb_spravy_csv", "dpb_spravy_precitane", "dpb_osoby_csv",
    "dpb_upozornenia", "zastObl", "zastNaposledy"];
  // kľúče patriace konkrétnemu vodičovi alebo výpravcovi (za predponou je osobné číslo alebo zdroj):
  // druhá práca (dpb_dp_<číslo>, dpb_dp_img_…, dpb_dp_on_…, dpb_dp_uv_…), notifikácie, snapshoty rozpisu (dpb-snap-),
  // dôvody prestávok (dpb-prest-), stav burzy a zmien (dpb-burza-, dpb-zmeny-), nastavenia VS, denníky výpravcu (localStorage)
  var ODHLAS_PREDPONY = ["dpb_dp_", "dpb-notif-", "dpb-snap-", "dpb-prest-", "dpb-burza-", "dpb-zmeny-", "dpb_vs_vodici_", "dpb_vypravca_"];
  // databázy IndexedDB: druhá práca a denníky výpravcu (dpb_vyprava = vzor, dpb_vyprava_data = reálne dáta)
  var ODHLAS_DB = ["dpb_druha_praca", "dpb_vyprava", "dpb_vyprava_data"];
  function zmazUlozene() {
    try {
      ODHLAS_KLUCE.forEach(function (k) { localStorage.removeItem(k); });
      for (var i = localStorage.length - 1; i >= 0; i--) {
        var k = localStorage.key(i);
        if (k && ODHLAS_PREDPONY.some(function (p) { return k.indexOf(p) === 0; })) localStorage.removeItem(k);
      }
    } catch (e) {}
    try { if (window.DpbDisk && DpbDisk.zabudniToken) DpbDisk.zabudniToken(); } catch (e) {}
    var cakaj = [];
    ODHLAS_DB.forEach(function (n) {
      cakaj.push(new Promise(function (ok) {
        try {
          var rq = indexedDB.deleteDatabase(n);
          rq.onsuccess = rq.onerror = rq.onblocked = function () { ok(); }; // blocked: zmaže sa po reloade stránky
        } catch (e) { ok(); }
      }));
    });
    // obrázky dopravných príkazov stiahnuté z Disku (vyrovnávacia pamäť prehliadača)
    try { if (window.caches) cakaj.push(caches.delete("dpb-prikaz-img").catch(function () {})); } catch (e) {}
    cakaj.push(window._zmazUlozeneData ? window._zmazUlozeneData().catch(function () {}) : Promise.resolve());
    return Promise.all(cakaj);
  }

  // Zruší reláciu vodiča a ukáže prihlasovaciu obrazovku, uložené dáta (export, práva…) nechá tak.
  // Používa sa aj pri importe, keď prihlásený vodič v nových dátach nie je (vtedy sa čerstvý CSV nesmie zmazať).
  function zrusRelaciu() {
    try { localStorage.removeItem("dpb_relacia"); } catch (e) {}
    // upozornenia (budíky, obratisko) patria vodičovi: po odhlásení sa vypnú
    try { if (window.DpbOdpocet && DpbOdpocet.zrusVsetko) DpbOdpocet.zrusVsetko(); if (window.DpbObratisko) DpbObratisko.zrusVsetko(); localStorage.removeItem("dpb_alarm_vodic"); } catch (e) {}
    // zavri všetko, čo môže byť otvorené
    ["cpModal", "grafikonModal"].forEach(function (id) {
      var m = el(id);
      if (m) m.classList.remove("active");
    });
    var ov = el("modalOverlay");
    if (ov) ov.classList.remove("active");
    if (window.Notif && Notif.zavriet) Notif.zavriet();
    if (window.Notif && Notif.nastavVodica) Notif.nastavVodica(null);
    var cal = el("calendarPanel");
    if (cal) cal.classList.add("hidden");
    var st = window.appState;
    if (st) {
      if (st.grafikonInterval) { clearInterval(st.grafikonInterval); st.grafikonInterval = null; }
      st.currentDriver = null;
      st.servicesByDate = {};
      st.viewMode = "cards";
      st.mainView = "services";
    }
    // pôvodný stav hlavnej obrazovky pre ďalšieho vodiča
    el("profilView").classList.add("hidden");
    var nv2 = el("nastaveniaView"); if (nv2) nv2.classList.add("hidden");
    el("burzaView").classList.add("hidden");
    el("employerView").classList.add("hidden");
    el("servicesView").classList.remove("hidden");
    var c = el("servicesContainer");
    if (c) c.innerHTML = "";
    var navs = document.querySelectorAll(".bottom-nav button");
    for (var i = 0; i < navs.length; i++) navs[i].classList.toggle("active", navs[i].dataset.nav === "today");
    var bl = el("btnList");
    if (bl) bl.style.color = "";
    if (window._ikonaPrepnutia && window.appState) window._ikonaPrepnutia(window.appState.viewMode);
    // výber vodiča
    var sel = el("loginDriverSel");
    if (sel) sel.value = "";
    var lb = el("loginBtn");
    if (lb) lb.disabled = true;
    el("loginScreen").classList.remove("hidden");
    if (window.DpbIkony) DpbIkony.prehraj();
  }

  // Úplné odhlásenie: po potvrdení zmaže uložené dáta zo zariadenia a stránku načíta odznova. Reload je dôležitý:
  // v pamäti inak zostane zoznam vodičov a načítané dáta a ďalší človek na zdieľanom telefóne by ich videl.
  function odhlas() {
    if (!window.confirm("Naozaj sa odhlásiť? Z tohto zariadenia sa zmažú uložené dáta a pri ďalšom otvorení treba načítať export znova.")) return;
    var hotovo = zmazUlozene();
    zrusRelaciu();
    // počkaj na zmazanie (najviac 2 s) a stránku načítaj odznova
    Promise.race([hotovo, new Promise(function (ok) { setTimeout(ok, 2000); })]).catch(function () {}).then(function () { location.reload(); });
  }

  document.addEventListener("DOMContentLoaded", function () {
    var b = el("profilOdhlasit");
    if (b) b.addEventListener("click", odhlas);
    var n = el("profilNacitat"), inp = el("profilCsvInput");
    if (n && inp) {
      n.addEventListener("click", function () { inp.click(); });
      inp.addEventListener("change", function () {
        var f = inp.files && inp.files[0];
        if (!f) return;
        var text = n.textContent;
        n.disabled = true;
        n.textContent = "Načítavam…";
        window._nacitajNoveData(f).then(function (meno) {
          if (window._showToast) window._showToast("Dáta načítané");
          obnovInfoODatach();
        }).catch(function (e) {
          if (window._showToast) window._showToast("Chyba: " + (e && e.message ? e.message : "súbor sa nepodarilo načítať"), 4000);
        }).then(function () {
          n.disabled = false;
          n.textContent = text;
          inp.value = "";
        });
      });
    }
  });

  function diag() {
    var d = document.getElementById("profilDiag");
    if (!d) return;
    var pr = document.createElement("div");
    pr.style.cssText = "position:fixed;visibility:hidden;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px) 0";
    document.body.appendChild(pr);
    var cs = getComputedStyle(pr), st = parseInt(cs.paddingTop, 10) || 0, sb = parseInt(cs.paddingBottom, 10) || 0;
    pr.remove();
    function mer(css) {
      var q = document.createElement("div");
      q.style.cssText = "position:fixed;left:0;width:1px;visibility:hidden;pointer-events:none;" + css;
      document.body.appendChild(q);
      var h = Math.round(q.getBoundingClientRect().height);
      q.remove();
      return h;
    }
    var vv = window.visualViewport ? Math.round(visualViewport.height) : "?";
    var m2 = "inset-fix " + mer("top:0;bottom:0") + " · lvh " + mer("top:0;height:100lvh") + " · svh " + mer("top:0;height:100svh") +
      " · dvh " + mer("top:0;height:100dvh") + " · vv " + vv + " · body " + Math.round(document.body.getBoundingClientRect().height);
    var sa = (window.navigator.standalone === true) || (window.matchMedia && matchMedia("(display-mode: standalone)").matches);
    d.textContent = "Zobrazenie: okno " + innerWidth + "×" + innerHeight + " · obrazovka " + screen.width + "×" + screen.height +
      " · okraje hore/dole " + st + "/" + sb + " · " + (sa ? "appka na ploche" : "prehliadač") + " · " + m2;
  }
  window.Profil = { otvor: otvor, otvorNastavenia: otvorNastavenia, odhlas: odhlas, zrusRelaciu: zrusRelaciu, obnovInfo: obnovInfoODatach };
})();

// Profil: výber obdobia štatistiky – ťuk na rok, štvrťrok (I–IV) alebo mesiac (1–12); polia sa naplnia neskôr z FS DB alebo METISu
(function () {
  var vyber = document.getElementById("profilVyber");
  if (!vyber) return;
  var RIM = ["I", "II", "III", "IV"];
  var MES = ["január", "február", "marec", "apríl", "máj", "jún", "júl", "august", "september", "október", "november", "december"];
  var now = new Date(), st = { ob: "mesiac", rok: now.getFullYear(), i: now.getMonth() }, hotovo = false;
  // mesiace, za ktoré má prihlásený vodič nejaké dáta ("YYYY-M", mesiac 0–11); ostatné obdobia sú neviditeľné
  function dostupne() {
    var out = {}, rid = window.appState && window.appState.currentDriver, m = window.RAW && window.RAW.models && window.RAW.models[rid];
    (m || []).forEach(function (d) {
      var x = /^(\d{4})-(\d{2})/.exec(String(d.datum || ""));
      if (x) out[+x[1] + "-" + (+x[2] - 1)] = 1;
    });
    return out;
  }
  function kresli() {
    var D = dostupne(), roky = Object.keys(D).map(function (k) { return +k.split("-")[0]; });
    var maM = function (r, mm) { return !!D[r + "-" + mm]; };
    var maQ = function (r, q) { return maM(r, q * 3) || maM(r, q * 3 + 1) || maM(r, q * 3 + 2); };
    if (!hotovo && roky.length) {   // prvé zobrazenie s dátami: aktuálny mesiac, inak najnovší dostupný
      hotovo = true;
      if (!maM(st.rok, st.i)) {
        var posl = Object.keys(D).map(function (k) { var a = k.split("-"); return +a[0] * 12 + +a[1]; }).sort(function (a, b) { return a - b; }).pop();
        st.rok = Math.floor(posl / 12); st.i = posl % 12; st.ob = "mesiac";
      }
    }
    var mn = roky.length ? Math.min.apply(null, roky) : st.rok, mx = roky.length ? Math.max.apply(null, roky) : st.rok;
    document.getElementById("profilRokMinus").style.visibility = st.rok > mn ? "" : "hidden";
    document.getElementById("profilRokPlus").style.visibility = st.rok < mx ? "" : "hidden";
    var rb = document.getElementById("profilRokTxt");
    rb.textContent = st.rok; rb.classList.toggle("on", st.ob === "rok");
    vyber.innerHTML = "";
    for (var q = 0; q < 4; q++) {
      var rad = document.createElement("div");
      rad.className = "pf-rad";
      var bq = document.createElement("button");
      bq.type = "button"; bq.dataset.ob = "stvrtrok"; bq.dataset.i = q; bq.textContent = RIM[q];
      bq.className = "pf-q" + (st.ob === "stvrtrok" && st.i === q ? " on" : "");
      if (!maQ(st.rok, q)) { bq.style.visibility = "hidden"; rad.style.visibility = "hidden"; }
      rad.appendChild(bq);
      for (var m = q * 3; m < q * 3 + 3; m++) {
        var bm = document.createElement("button");
        bm.type = "button"; bm.dataset.ob = "mesiac"; bm.dataset.i = m; bm.textContent = m + 1;
        if (st.ob === "mesiac" && st.i === m) bm.className = "on";
        if (!maM(st.rok, m)) bm.style.visibility = "hidden";
        rad.appendChild(bm);
      }
      vyber.appendChild(rad);
    }
    var zv = document.getElementById("profilZvolene"), popis =
      st.ob === "rok" ? "Rok " + st.rok : st.ob === "stvrtrok" ? RIM[st.i] + ". štvrťrok " + st.rok : MES[st.i].charAt(0).toUpperCase() + MES[st.i].slice(1) + " " + st.rok;
    zv.innerHTML = "";
    var zt = document.createElement("span"); zt.textContent = popis; zv.appendChild(zt);
    if (st.ob === "mesiac") {   // odkaz na výkaz zvoleného mesiaca
      var vb = document.createElement("button");
      vb.type = "button"; vb.className = "pf-vykaz-odkaz"; vb.textContent = "Výkaz ›";
      var rk = st.rok, mi = st.i;
      vb.addEventListener("click", function (e) { e.stopPropagation(); if (window.DpbVykaz) window.DpbVykaz.otvor(new Date(rk, mi, 1)); });
      zv.appendChild(vb);
    }
    dopln();
  }
  // štatistika zvoleného obdobia: súčet mesačných výkazov (DpbVykaz._zber)
  function hm(min) { var z = min < 0 ? "−" : "", a = Math.abs(Math.round(min)); return z + Math.floor(a / 60) + ":" + String(a % 60).padStart(2, "0"); }
  function druh(n) {
    if (/dovolen/i.test(n)) return "dov";
    if (/nemoc|karant|izol/i.test(n)) return "pn";
    if (/ošetrov/i.test(n)) return "ocr";
    if (/lek[aá]r|prehliadk|psycholog/i.test(n)) return "lek";
    if (/doprov|sprievod/i.test(n)) return "dop";
    return "ine";
  }
  // riadok, ktorý sa po ťuknutí rozbalí a vypíše podpoložky
  function rozbalitelny(key) {
    var el = document.querySelector("[data-pf=st_" + key + "]"), rad = el && el.parentNode, box = null;
    if (!rad) return function () {};
    box = document.createElement("div"); box.className = "pf-ine"; box.hidden = true;
    rad.parentNode.insertBefore(box, rad.nextSibling);
    rad.classList.add("pf-klik");
    rad.addEventListener("click", function () { if (rad.classList.contains("maobsah")) { box.hidden = !box.hidden; rad.classList.toggle("otvorene", !box.hidden); el.style.display = box.hidden ? "" : "none"; } });
    return function (polozky) {
      box.innerHTML = "";
      polozky.forEach(function (p) { var r = document.createElement("div"); r.className = "employer-detail-row"; r.innerHTML = "<span></span><span class='pf-hod'></span>"; r.firstChild.textContent = p[0]; r.lastChild.textContent = p[1]; box.appendChild(r); });
      rad.classList.toggle("maobsah", polozky.length > 0);
      if (!polozky.length) { box.hidden = true; rad.classList.remove("otvorene"); el.style.display = ""; }
    };
  }
  var vypisIne = rozbalitelny("ine"), vypisPlat = rozbalitelny("plat");
  function dopln() {
    var mes = st.ob === "rok" ? [0,1,2,3,4,5,6,7,8,9,10,11] : st.ob === "stvrtrok" ? [st.i * 3, st.i * 3 + 1, st.i * 3 + 2] : [st.i];
    var S = { vykon: 0, nadcas: 0, svozom: 0, nocne: 0, so: 0, ne: 0, sviatky: 0, stravne: 0, pocet: 0, dov: 0, pn: 0, ocr: 0, lek: 0, dop: 0, ine: 0, plat: 0, uvazok: 0 }, mal = false, ineD = {}, platD = {};
    if (window.DpbVykaz && DpbVykaz._zber) mes.forEach(function (mm) {
      try {
        var X = DpbVykaz._zber(new Date(st.rok, mm, 1)), T = X.T, kl = Object.keys(X.nepr || {});
        if (!(T.dni > 0 || kl.length)) return;
        mal = true;
        S.vykon += T.cisty; S.nadcas += T.nadcas; S.svozom += T.voz; S.nocne += T.noc; S.so += T.so; S.ne += T.ne; S.sviatky += T.sv; S.stravne += T.str; S.pocet += T.dni; S.plat += T.plat; S.uvazok += T.fond || 0;
        (X.rows || []).forEach(function (r) { if (r.nepr && r.kredit > 0) { var d = druh(r.sl || ""); platD[d] = (platD[d] || 0) + r.kredit; } });
        kl.forEach(function (k) {
          var d = druh(k); S[d] += X.nepr[k];
          if (d === "ine") ineD[k] = (ineD[k] || 0) + X.nepr[k];
        });
      } catch (e) {}
    });
    var HM = { uvazok: 1, plat: 1, vykon: 1, nadcas: 1, svozom: 1, nocne: 1, so: 1, ne: 1, sviatky: 1 };
    Object.keys(S).forEach(function (k) {
      var el = document.querySelector("[data-pf=st_" + k + "]");
      if (el) el.textContent = !mal ? "–" : HM[k] ? hm(S[k]) : String(S[k]);
    });
    vypisIne(mal ? Object.keys(ineD).map(function (n) { return [n, ineD[n]]; }) : []);
    // „Platené neprítomnosti“ = len tie, ktoré platí zamestnávateľ (bez PN a OČR, tie platí Sociálna poisťovňa)
    var ZAM = ["dov", "lek", "dop", "ine"], NAZP = { dov: "Dovolenka", lek: "Lekár", dop: "Sprievod", ine: "Iné platené neprítomnosti" }, sp = 0;
    ZAM.forEach(function (d) { sp += platD[d] || 0; });
    var elp = document.querySelector("[data-pf=st_plat]"); if (elp) elp.textContent = mal ? hm(sp) : "–";
    vypisPlat(mal ? ZAM.filter(function (d) { return platD[d] > 0; }).map(function (d) { return [NAZP[d], hm(platD[d])]; }) : []);
    // nulové hodnoty sa nezobrazujú, ani ich riadky (a nadpis bloku, ak v ňom nič nezostane)
    S.plat = sp;
    var zivych = 0, nepr = 0;
    Object.keys(S).forEach(function (k) {
      var el = document.querySelector("[data-pf=st_" + k + "]"), rad = el && el.parentNode; if (!rad) return;
      var skry = !mal || Math.round(S[k]) === 0;
      rad.style.display = skry ? "none" : "";
      if (!skry) { zivych++; if (/^(dov|pn|ocr|lek|dop|ine)$/.test(k)) nepr++; }
    });
    var nad = document.getElementById("profilNeprNadpis"); if (nad) nad.style.display = nepr ? "" : "none";
    var pr = document.getElementById("profilStatPrazdno"); if (pr) pr.style.display = zivych ? "none" : "";
  }
  vyber.addEventListener("click", function (e) {
    var b = e.target.closest("button[data-ob]"); if (!b) return;
    st.ob = b.dataset.ob; st.i = +b.dataset.i; kresli();
  });
  document.getElementById("profilRokTxt").addEventListener("click", function () { st.ob = "rok"; kresli(); });
  document.getElementById("profilRokMinus").addEventListener("click", function () { st.rok--; kresli(); });
  document.getElementById("profilRokPlus").addEventListener("click", function () { st.rok++; kresli(); });
  // swipe v zozname štatistiky: mesiac ±1 mesiac, štvrťrok ±1 štvrťrok, rok ±1 rok (len na obdobia s dátami)
  function posun(smer) {
    var D = dostupne(), maM = function (r, mm) { return !!D[r + "-" + mm]; };
    var maQ = function (r, q) { return maM(r, q * 3) || maM(r, q * 3 + 1) || maM(r, q * 3 + 2); };
    var roky = Object.keys(D).map(function (k) { return +k.split("-")[0]; });
    if (!roky.length) return;
    var r = st.rok, i = st.i;
    for (var n = 0; n < 60; n++) {
      if (st.ob === "rok") r += smer;
      else if (st.ob === "stvrtrok") { i += smer; if (i < 0) { i = 3; r--; } else if (i > 3) { i = 0; r++; } }
      else { i += smer; if (i < 0) { i = 11; r--; } else if (i > 11) { i = 0; r++; } }
      if (r < Math.min.apply(null, roky) || r > Math.max.apply(null, roky)) return;
      var ok = st.ob === "rok" ? roky.indexOf(r) >= 0 : st.ob === "stvrtrok" ? maQ(r, i) : maM(r, i);
      if (ok) { st.rok = r; st.i = i; kresli(); return; }
    }
  }
  (function () {
    var sek = document.getElementById("profilStatistika"), telo = document.getElementById("profilStatTelo"), x0 = 0, y0 = 0, sled = false, tahaj = false, bezi = false;
    if (!sek || !telo) return;
    sek.addEventListener("touchstart", function (e) {
      if (e.touches.length !== 1 || bezi) { sled = false; return; }
      sled = true; tahaj = false; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
    }, { passive: true });
    // údaje sa hýbu spolu s prstom
    sek.addEventListener("touchmove", function (e) {
      if (!sled) return;
      var dx = e.touches[0].clientX - x0, dy = e.touches[0].clientY - y0;
      if (!tahaj && (Math.abs(dx) < 12 || Math.abs(dx) < 1.5 * Math.abs(dy))) return;
      tahaj = true; sek.style.overflowX = "hidden";
      telo.style.transition = "none"; telo.style.transform = "translateX(" + dx + "px)"; telo.style.opacity = String(Math.max(0.3, 1 - Math.abs(dx) / 400));
    }, { passive: true });
    ["touchend", "touchcancel"].forEach(function (ev) {
      sek.addEventListener(ev, function (e) {
        if (!sled) return; sled = false;
        if (!tahaj) return;
        var dx = e.changedTouches[0].clientX - x0, sir = sek.clientWidth || 360;
        var koniec = function () { telo.style.transition = ""; telo.style.transform = ""; telo.style.opacity = ""; sek.style.overflowX = ""; bezi = false; };
        bezi = true;
        if (Math.abs(dx) < 50 || ev === "touchcancel") {
          telo.style.transition = "transform .18s ease-out, opacity .18s ease-out"; telo.style.transform = ""; telo.style.opacity = "";
          setTimeout(koniec, 190); return;
        }
        var smer = dx < 0 ? 1 : -1;
        telo.style.transition = "transform .15s ease-in, opacity .15s ease-in";
        telo.style.transform = "translateX(" + (-smer * sir) + "px)"; telo.style.opacity = "0";
        setTimeout(function () {
          posun(smer);   // prepíše údaje na nové obdobie
          telo.style.transition = "none"; telo.style.transform = "translateX(" + (smer * sir) + "px)"; telo.style.opacity = "0";
          void telo.offsetWidth;
          telo.style.transition = "transform .18s ease-out, opacity .18s ease-out"; telo.style.transform = ""; telo.style.opacity = "";
          setTimeout(koniec, 190);
        }, 150);
      }, { passive: true });
    });
  })();
  kresli();
  // pri otvorení Profilu a po načítaní dát sa dostupné obdobia obnovia
  document.addEventListener("click", function (e) { if (e.target.closest("[data-nav=profil]")) setTimeout(kresli, 50); });
  window.DpbProfilStat = { obnov: kresli };
})();
