/* Upozornenie na prejazd obratiskom (koľaj).
   Pred príchodom na koniec jazdy, kde grafikon uvádza koľaj, vyskočí okno „Prejazd obratiskom … KOĽAJ“,
   ktoré sa zavrie len tlačidlom „Rozumiem“. Zapína sa ikonou pod budíkom na karte (ťuk), dlhé podržanie = nastavenia (čo hlásiť: konečné / výhybky / oboje).
   Ak beží aj okno odpočtu odchodu, pripojí sa nad neho ako jedno spoločné okno (zavrie sa len koľaj).
   DpbObratisko.tlacidlo(service) · .sekcia(service, kam, hl) */
(function () {
  "use strict";
  var KL = "dpb-obratisko";
  var CHIPS = [[180, "3 min"], [120, "2 min"], [90, "1,5 min"], [60, "1 min"], [30, "30 s"]];
  var IK = '<svg width="{S}" height="{S}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21v-8"/><path d="M12 13 6 5"/><path d="M12 13l6-8"/><path d="M6 5v3M6 5h3M18 5v3M18 5h-3"/></svg>';
  var NAST = { zvuk: true, vibr: false, predstih: [120], on: false, reg: {}, spust: "cas", co: "oboje" };
  try {
    var u = JSON.parse(localStorage.getItem(KL) || "{}");
    if (typeof u.zvuk === "boolean") NAST.zvuk = u.zvuk;
    if (typeof u.vibr === "boolean") NAST.vibr = u.vibr;
    if (Array.isArray(u.predstih)) NAST.predstih = u.predstih.filter(function (x) { return typeof x === "number"; });
    if (typeof u.on === "boolean") NAST.on = u.on;
    if (u.spust === "cas" || u.spust === "poloha" || u.spust === "oboje") NAST.spust = u.spust;
    if (u.co === "oboje" || u.co === "obratiska" || u.co === "vyhybky") NAST.co = u.co;
    if (u.reg && typeof u.reg === "object") NAST.reg = u.reg;
  } catch (e) {}
  // čo sa hlási: konečné (obratiská), výhybky alebo oboje
  // Výhybky sú voliteľná funkcia: zapína ich operátor v PRAVA.csv (stĺpec vyhybky = 1, subjekt os:/skupina:/stredisko:/pp:/*). Bez práva sa nehlásia a nie sú v nastaveniach.
  function vyhybkyPovolene() { return !!(window.DpbPrava && window.DpbPrava.vyhybky && window.DpbPrava.vyhybky()); }
  function co() { return vyhybkyPovolene() ? NAST.co : "obratiska"; }
  function hlasi(a) { return a.vyhybka ? co() !== "obratiska" : co() !== "vyhybky"; }
  function uloz() { try { localStorage.setItem(KL, JSON.stringify(NAST)); } catch (e) {} try { document.dispatchEvent(new Event("dpb-obratisko-zmena")); } catch (e) {} }
  var el = window.DpbPomocne.el;
  var dnesKey = window.DpbPomocne.dnes;
  function kluc(s) { var k = (s && s._karta) || {}; return (s.date || "") + "|" + (k.kurz || "") + "|" + (k.od || ""); }
  function velke(kolaj) { return window.DpbPomocne.esc(String(kolaj || "").toUpperCase().replace(/Č\.\s*(\d)/, "Č. $1").replace("VONKAJŠIA", "VONKAJŠIU").replace("VNÚTORNÁ", "VNÚTORNÚ")); }
  function sekHms(t) { var q = String(t).split(":"); return (+q[0] || 0) * 3600 + (+q[1] || 0) * 60 + (+q[2] || 0); }
  function zostava(cas) {
    var n = new Date(), now = n.getHours() * 3600 + n.getMinutes() * 60 + n.getSeconds(), d = sekHms(cas);
    d = window.DpbCas.skoreRanoDnes(d, now);
    return d - now;
  }

  // ── poloha (GPS): upozornenie po príchode na predposlednú zastávku pred obratiskom ──
  var SPUST = [["cas", "Podľa času"], ["poloha", "Podľa polohy"], ["oboje", "Oboje"]];
  var POLOHA_R = 25;            // m od zastávky
  var OKNO_PRED = 1500, OKNO_PO = 600;   // s pred / po plánovanom príchode na konečnú, v ktorých sa poloha vyhodnocuje
  var gps = { id: null, last: null, t: 0, hlasene: false }, hotove = {}, ukazane = {}, videne = {}, daleko = {};
  var ODCHOD_R = 40, PRIBLIZ_R = 60, PRED0_R = 30;   // PRIBLIZ_R: obratisko sa ukáže, len keď sa električka k zastávke priblížila zďaleka (nie keď od nej odchádza)
             // m: vzdialenosť od zastávky, od ktorej sa ráta odchod
  function dm(a1, o1, a2, o2) {
    var x = (o2 - o1) * Math.PI / 180 * Math.cos((a1 + a2) / 2 * Math.PI / 180), y = (a2 - a1) * Math.PI / 180;
    return 6371000 * Math.sqrt(x * x + y * y);
  }
  function gpsOk() { return !!gps.last && Date.now() - gps.t < 20000 && gps.last.accuracy < 30; }
  // červená ikona GPS: ukáže sa, keď je zapnuté upozornenie podľa polohy/oboje a GPS nie je k dispozícii
  var ikona = null;
  function gpsIkona() {
    var treba = NAST.on && NAST.spust !== "cas" && !gpsOk();
    if (!treba) { if (ikona) ikona.style.display = "none"; return; }
    if (!ikona) {
      ikona = document.createElement("div");
      ikona.setAttribute("aria-label", "GPS nie je k dispozícii");
      ikona.style.cssText = "position:fixed;top:calc(env(safe-area-inset-top,0px) + 8px);right:8px;z-index:9000;width:34px;height:34px;border-radius:50%;background:var(--surface,#fff);box-shadow:0 1px 6px rgba(0,0,0,.25);display:flex;align-items:center;justify-content:center;pointer-events:none";
      ikona.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#e5a100" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-6-5.6-6-10.5a6 6 0 0 1 12 0C18 15.4 12 21 12 21z"/><circle cx="12" cy="10.5" r="2.2"/><path d="M4 4l16 16"/></svg>';
      document.body.appendChild(ikona);
    }
    ikona.style.display = "flex";
  }
  function gpsStart() {
    if (gps.id != null || !navigator.geolocation) return;
    try {
      gps.id = navigator.geolocation.watchPosition(function (p) {
        gps.last = p.coords; gps.t = Date.now(); naPolohe();
      }, function (e) {
        if (e && e.code === 1 && !gps.hlasene) {
          gps.hlasene = true;
          if (window._showToast) window._showToast("Poloha nie je povolená, upozornenie ide podľa času", 3500);
        }
      }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
    } catch (e) {}
  }
  function gpsStop() {
    if (gps.id != null) { try { navigator.geolocation.clearWatch(gps.id); } catch (e) {} }
    gps.id = null; gps.last = null;
  }
  // výhybky jednej skupiny (za sebou, bez obsluhovanej zastávky) sa ukážu v jednom okne pod sebou
  function skupina(key, a) {
    var res = [a];
    if (a.skup) (hotove[key] || []).forEach(function (b) {
      if (b === a || !b.vyhybka || b.skup !== a.skup || b.cas !== a.cas) return;
      var k2 = key + "|" + b.cas + (b.id || "");
      if (ukazane[k2]) return;
      ukazane[k2] = 1; res.push(b);
    });
    return res.map(function (b) { return { id: b.id, x: b.x, cislo: b.cislo, nazov: b.nazov, smer: b.smer, cas: b.cas, tunel: b.tunel, st: {} }; });
  }
  // záznam zmizne 30 m za výhybkou; keď nezostane žiadny, okno sa zavrie
  function vyhybkyPoloha(c) {
    if (!okno || !okno.vyh || !window.VYHYBKY_MODEL) return;
    var n = okno.vyh.length;
    okno.vyh = okno.vyh.filter(function (r) { return !(r.x && window.VYHYBKY_MODEL.prejdena(r.st, r.x, c.latitude, c.longitude)); });
    if (okno.vyh.length !== n) kresliVyh();
  }
  // bez polohy (čas): záznam zmizne 90 s po čase zastávky pred výhybkou
  function vyhybkyCas() {
    if (!okno || !okno.vyh || (gps.last && Date.now() - gps.t < 20000)) return;
    var n = okno.vyh.length;
    okno.vyh = okno.vyh.filter(function (r) { return zostava(r.cas) >= (r.tunel ? -200 : -90); });
    if (okno.vyh.length !== n) kresliVyh();
  }
  function naPolohe() {
    if (!NAST.on) return;
    var c0 = gps.last; if (c0 && c0.accuracy < 30) vyhybkyPoloha(c0);
    if (NAST.spust === "cas") return;
    var c = gps.last; if (!c || c.accuracy >= 30) return;
    Object.keys(NAST.reg).forEach(function (key) {
      var z = NAST.reg[key], arr = hotove[key];
      if (!z || !arr || skoncila(z)) return;
      arr.forEach(function (a) {
        if (!a.pred || !hlasi(a)) return;
        var kc = key + "|" + a.cas + (a.id || "");
        if (ukazane[kc]) return;
        var zo = zostava(a.cas);
        if (zo > OKNO_PRED || zo < -OKNO_PO) return;
        var vz = dm(c.latitude, c.longitude, a.pred.lat, a.pred.lon);
        if (a.vyhybka) {
          // výhybka sa ukáže pri odchode: najprv musí byť pri zastávke, potom sa od nej vzdialiť
          if (a.x && window.VYHYBKY_MODEL) {
            // známa poloha výhybky: okno ~100 m pred ňou, ak električka predtým prešla zastávkou pred výhybkou (správny smer)
            var st = videne[kc] || (videne[kc] = {});
            var predch = a.pozadu && ukazane[key + "|" + a.cas + a.pozadu];   // výhybka tesne za predchádzajúcou: ukáže sa hneď po nej
            if (!predch && !window.VYHYBKY_MODEL.krok(st, a.pred, a.x, c.latitude, c.longitude)) return;
          } else {
          if (vz <= POLOHA_R) { videne[kc] = 1; return; }
          if (!videne[kc] || vz < ODCHOD_R) return;
          }
        } else {
          // obratisko: električka musí byť najprv pri zastávke PRED spúšťacou zastávkou (správny smer jazdy),
          // až potom pri spúšťacej (pri odchode z konečnej sa tak okno nespustí znova)
          if (a.pred0) {
            if (dm(c.latitude, c.longitude, a.pred0.lat, a.pred0.lon) <= PRED0_R) daleko[kc] = 1;
            if (vz > POLOHA_R || !daleko[kc]) return;
          } else {
            if (vz > PRIBLIZ_R) { daleko[kc] = 1; return; }
            if (vz > POLOHA_R || !daleko[kc]) return;
          }
        }
        if (window.DpbItinerar && window.DpbItinerar.zobrazeny()) return;   // itinerár je na očiach: informácie sú v zozname, okno netreba
        ukazane[kc] = 1;
        signal(NAST.predstih[0] || 120);
        if (a.vyhybka) { ukazOkno({ vyhybka: true, polozky: skupina(key, a) }); return; }
        ukazOkno({ pred: 0, nazov: a.nazov, kolaj: a.kolaj, vyhybka: a.vyhybka, smer: a.smer, hl: a.hl });
      });
    });
  }

  // ── príchody (z grafikonu), cache podľa kľúča služby ──
  var cache = {}, btns = [];
  function priechody(s) {
    var k = (s && s._karta) || {}, key = kluc(s);
    if (!cache[key]) cache[key] = (window.obratiskaKurzu && k.kurz) ? window.obratiskaKurzu(k.kurz, s.date, k.od, k.do) : Promise.resolve([]);
    return cache[key];
  }
  function priechodyKey(key, z) {
    if (!cache[key]) cache[key] = window.obratiskaKurzu ? window.obratiskaKurzu(z.kurz, z.d, z.od, z.do) : Promise.resolve([]);
    return cache[key];
  }
  function skoncila(z) {
    var od = sekHms(z.od ? z.od + ":00" : "0:00:00"), q = String(z.do || "").split(":"), kon = q.length > 1 ? (+q[0]) * 3600 + (+q[1]) * 60 : null;
    if (kon == null || kon <= od) return false;
    var n = new Date(); return z.d === dnesKey() && n.getHours() * 3600 + n.getMinutes() * 60 + n.getSeconds() >= kon;
  }
  function skoncilaS(s) { var k = (s && s._karta) || {}; return skoncila({ d: s.date, od: k.od, do: k.do }); }
  function zapnute() { return !!NAST.on; }
  function obnovBtn() { btns.forEach(function (b) { if (b._fn) b._fn(); }); }

  // ── zvuk ──
  function signal(st, forceZvuk) {
    var O = window.DpbOdpocet;
    if (O && O.signal) O.signal(st, NAST.zvuk || forceZvuk, NAST.vibr);
  }

  // ── okno upozornenia ──
  var okno = null;   // { ov, box }
  function radius(box, v) { box.style.borderRadius = v; }
  var fronta = [];   // ďalšie okná čakajú, kým sa zavrie aktuálne
  function zavriOkno() { if (!okno) return; try { if (okno.ov) okno.ov.remove(); else okno.box.remove(); } catch (e) {} okno = null; if (fronta.length) { var dalsie = fronta.shift(); setTimeout(function () { ukazOkno(dalsie); }, 0); return; } var O = window.DpbOdpocet; if (O && O.ovWrap && O.ovWrap()) { /* odpočet zostáva */ var b = O.ovBox && O.ovBox(); if (b) { b.style.borderRadius = "20px";  } } }
  function kresliVyh() {
    if (!okno || !okno.vyh) return;
    if (!okno.vyh.length) { zavriOkno(); return; }
    var box = okno.box, v = okno.vyh, h = "";
    v.forEach(function (r, i) {
      h += '<div style="' + (i ? 'border-top:0.5px solid var(--border);' : '') + 'padding:' + (i ? '10px' : '0') + ' 0 ' + (i === v.length - 1 ? '2px' : '10px') + '">' +
        '<div style="font-size:1rem;color:var(--text-2)">' + (r.cislo ? "Výhybka č. " + window.DpbPomocne.esc(r.cislo) : "Výhybka") + '</div>' +
        '<div style="font-size:' + (v.length > 1 ? "1.5rem" : "1.75rem") + ';font-weight:800;line-height:1.15;margin:4px 0 0">Smer ' + window.DpbPomocne.esc(r.smer || "") + '</div></div>';
    });
    box.innerHTML = h;
    // vodič mohol vystúpiť pred výhybkou: okno sa dá zavrieť tlačidlom alebo ťuknutím mimo okna
    var z = el("button", "width:100%;min-height:44px;margin-top:14px;border-radius:12px;border:0;background:var(--surface-2);color:var(--text-1);font:inherit;font-size:0.9375rem;font-weight:600;cursor:pointer", "Zavrieť");
    z.type = "button"; z.className = "obr-zavriet";
    z.addEventListener("click", zavriOkno);
    box.appendChild(z);
  }
  function naplnBox(box, p) {
    if (p.vyhybka) { kresliVyh(); return; }
    box.innerHTML =
      '<div style="font-size:1.0625rem;color:var(--text-2)">' + (p.vyhybka ? window.DpbPomocne.esc(p.hl || "Výhybka za zastávkou") : "Nasledujúci prejazd obratiskom") + '</div>' +
      '<div style="font-size:1.375rem;font-weight:700;margin:2px 0 0">' + window.DpbPomocne.esc(p.nazov || "") + '</div>' +
      (p.vyhybka
        ? '<div style="font-size:1.75rem;font-weight:800;line-height:1.15;margin:12px 0 16px">Nastav cestu: smer ' + window.DpbPomocne.esc(p.smer || "") + '.</div>'
        : '<div style="font-size:1.75rem;font-weight:800;line-height:1.15;margin:12px 0 16px">cez ' + velke(p.kolaj) + '.</div>');
    var b = el("button", "width:100%;min-height:52px;border-radius:14px;border:0;background:var(--text-1);color:var(--surface);font:inherit;font-size:1rem;font-weight:600;cursor:pointer", "Rozumiem");
    b.type = "button"; b.className = "obr-rozumiem";
    b.addEventListener("click", zavriOkno);
    box.appendChild(b);
  }
  function ukazOkno(p) {
    if (p.vyhybka && p.polozky) {
      if (okno && okno.box.isConnected && okno.vyh) {     // výhybkové okno už je otvorené: pridá sa pod existujúce
        p.polozky.forEach(function (r) { if (!okno.vyh.some(function (q) { return q.id === r.id && q.cas === r.cas; })) okno.vyh.push(r); });
        kresliVyh(); return;
      }
    }
    if (okno && okno.box.isConnected) { fronta.push(p); return; }
    var box = el("div", "position:relative;background:var(--surface);color:var(--text-1);border-radius:20px;width:100%;padding:20px 18px 18px;box-sizing:border-box;text-align:center");
    box.className = "obr-okno";
    var vyh = (p.vyhybka && p.polozky) ? p.polozky.slice() : null;
    okno = vyh ? { ov: null, box: box, vyh: vyh } : okno;
    naplnBox(box, p);
    var O = window.DpbOdpocet, w = O && O.ovWrap && O.ovWrap();
    if (w) {
      w.insertBefore(box, w.firstChild);
      radius(box, "20px 20px 0 0");
      var ob = O.ovBox && O.ovBox(); if (ob) { ob.style.borderRadius = "0 0 20px 20px"; }
      okno = { ov: null, box: box, vyh: vyh };
    } else {
      var ov = el("div", "position:fixed;inset:0;z-index:10051;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box");
      var wrap = el("div", "width:100%;max-width:440px;display:flex;flex-direction:column");
      wrap.appendChild(box); ov.appendChild(wrap); document.body.appendChild(ov);
      okno = { ov: ov, box: box, vyh: vyh };
      if (vyh) ov.addEventListener("click", function (e) { if (e.target === ov) zavriOkno(); });   // ťuknutie mimo okna výhybky ho zavrie
    }
    if (vyh) kresliVyh();
  }
  // volá odpocet.js, keď otvára svoje okno: obratisko sa pripojí nad neho
  function pripoj(wrap, odpBox) {
    if (!okno || !okno.box.isConnected) return;
    var star = okno.ov; wrap.insertBefore(okno.box, wrap.firstChild);
    radius(okno.box, "20px 20px 0 0");
    if (odpBox) { odpBox.style.borderRadius = "0 0 20px 20px"; }
    if (star) { star.remove(); okno.ov = null; }
  }
  // volá odpocet.js pred zatvorením svojho okna: obratisko ostane samostatne
  function odpoj() {
    if (!okno || okno.ov || !okno.box.isConnected) return;
    var ov = el("div", "position:fixed;inset:0;z-index:10051;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box");
    var wrap = el("div", "width:100%;max-width:440px;display:flex;flex-direction:column");
    radius(okno.box, "20px");
    wrap.appendChild(okno.box); ov.appendChild(wrap); document.body.appendChild(ov);
    okno.ov = ov;
    if (okno.vyh) ov.addEventListener("click", function (e) { if (e.target === ov) zavriOkno(); });
  }

  // ── nastavenia (dlhé podržanie) ──
  // ── nastavenia: jeden panel pre kartu v Nastaveniach aj okno po dlhom podržaní čipu v itineráre ──
  function prepinac(id, text, on, pozn) {
    return '<label class="employer-detail-row profil-prepinac"><span>' + text + '</span><input type="checkbox" data-p="' + id + '"' + (on ? " checked" : "") + ' /></label>' +
      (pozn ? '<div class="profil-pozn">' + pozn + '</div>' : "");
  }
  function pytajPolohu() { try { navigator.geolocation.getCurrentPosition(function () {}, function () {}, { timeout: 10000 }); } catch (e) {} }
  function panel(kt, bezNadpisu) {
    var I = window.DpbItinerar && window.DpbItinerar.nast ? window.DpbItinerar : null;
    function kresli() {
      var st = stavPrep(), pv = vyhybkyPovolene(), polVyh = st.vyh && NAST.spust !== "cas", polObr = st.obr && NAST.spust !== "cas";
      var pop = "font-size:0.8125rem;color:var(--text-3);margin:8px 0 6px";
      var h = (bezNadpisu ? "" : '<div class="employer-detail-row"><span>Itinerár a upozornenia</span><span></span></div>') +
        (pv ? prepinac("polVyh", "Výhybky podľa polohy", polVyh, "Okno „Nastav cestu“ sa ukáže asi 100 m pred výhybkou. Poloha ostáva len v telefóne.") : "") +
        prepinac("polObr", "Obratiská podľa polohy", polObr, "Okno sa ukáže po príchode na konečnú pred obratiskom.");
      if (I) {
        h += prepinac("it", "Itinerár v CP služby", I.nast("zap"), "Do zoznamu zastávok pridá obratiská, výhybky, prestávky a striedanie. Vypnutý: CP služby je len zoznam zastávok.");
        if (I.nast("zap")) {
          h += prepinac("obr", "Obratiská", st.obr) + (pv ? prepinac("vyh", "Výhybky", st.vyh) : "") +
            prepinac("prest", "Prestávky", I.nast("prest")) + prepinac("strieda", "Striedanie a vozidlo", I.nast("strieda"), "Preberanie a odovzdanie vozidla, striedač pri prestávke.");
        }
      }
      h += '<div style="' + pop + '">Spustiť okná</div>' +
        '<div class="odp-chips" style="margin-bottom:6px">' + SPUST.map(function (c) { return '<button type="button" class="odp-chip' + (NAST.spust === c[0] ? " odp-chip-on" : "") + '" data-sp="' + c[0] + '" style="font-size:0.9375rem">' + c[1] + '</button>'; }).join("") + '</div>' +
        '<div class="profil-pozn">Podľa polohy: len poloha, okno sa ukáže po príchode na konečnú pred obratiskom (pri Zlatých pieskoch, Hlavnej stanici a Stn. Vinohrady na zastávku pred ňou). Pri výpadku GPS sa ukáže žltá ikona a upozornenie nepríde. Zatvorí sa len tlačidlom Rozumiem.</div>' +
        '<div style="' + pop + '">Koľko pred koncom jazdy (platí pre Podľa času a Oboje)</div>' +
        '<div class="odp-chips" style="margin-bottom:6px">' + CHIPS.map(function (c) { return '<button type="button" class="odp-chip' + (NAST.predstih.indexOf(c[0]) >= 0 ? " odp-chip-on" : "") + '" data-st="' + c[0] + '">' + c[1] + '</button>'; }).join("") + '</div>';
      kt.innerHTML = h;
      kt.querySelectorAll("input[data-p]").forEach(function (c) {
        c.addEventListener("change", function () {
          var k = c.getAttribute("data-p"), on = c.checked, s2 = stavPrep(), o = s2.obr, v = s2.vyh;
          if (k === "polVyh") { v = on; if (on) { NAST.spust = "poloha"; pytajPolohu(); } }
          else if (k === "polObr") { o = on; if (on) { NAST.spust = "poloha"; pytajPolohu(); } }
          else if (k === "obr") o = on;
          else if (k === "vyh") v = on;
          else if (k === "it") { I.nast("zap", on); kresli(); return; }
          else if (k === "prest") { I.nast("prest", on); kresli(); return; }
          else if (k === "strieda") { I.nast("strieda", on); kresli(); return; }
          nastavPrep(o, v);
          if (NAST.on) tik();
          kresli();
        });
      });
      kt.querySelectorAll(".odp-chip[data-st]").forEach(function (b) {
        b.addEventListener("click", function () { var s2 = +b.getAttribute("data-st"); NAST.predstih = [s2]; signal(s2, true); uloz(); kresli(); });
      });
      kt.querySelectorAll(".odp-chip[data-sp]").forEach(function (b) {
        b.addEventListener("click", function () {
          NAST.spust = b.getAttribute("data-sp"); uloz();
          if (NAST.spust !== "cas") { pytajPolohu(); if (NAST.on) tik(); } else gpsStop();
          kresli();
        });
      });
    }
    kresli();
    return kresli;
  }
  function nastavenia() {
    var bg = el("div", ""); bg.className = "odp-okno-bg"; bg.style.zIndex = "100002";
    var ok = el("div", ""); ok.className = "odp-okno";
    var kt = el("div", ""); kt.style.cssText = "overflow:auto;-webkit-overflow-scrolling:touch";
    ok.innerHTML = '<div class="odp-okno-h">Itinerár a upozornenia</div>';
    ok.appendChild(kt);
    var z = el("button", "", "Hotovo"); z.type = "button"; z.className = "odp-okno-zavri"; z.style.cssText = "background:var(--text-1);color:var(--surface);margin-top:10px";
    ok.appendChild(z);
    var kr = panel(kt, true), po = function () { kr(); };
    document.addEventListener("dpb-obratisko-zmena", po);
    function zatvor() { document.removeEventListener("dpb-obratisko-zmena", po); bg.remove(); }
    z.addEventListener("click", zatvor);
    bg.addEventListener("click", function (e) { if (e.target === bg) zatvor(); });
    bg.appendChild(ok); document.body.appendChild(bg);
  }
  // karta v Nastaveniach
  function kartaNastaveni() {
    var kt = document.getElementById("profilUpozKarta"); if (!kt) return;
    var kr = panel(kt);
    document.addEventListener("dpb-obratisko-zmena", kr);
    document.addEventListener("dpb-prava", kr);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", kartaNastaveni); else kartaNastaveni();

  // dlhé podržanie (550 ms) – ako pri ostatných ikonách s bodkou
  var podrz = window.DpbPomocne.podrz;

  function prepni(zap) {
    NAST.on = !!zap; uloz(); obnovBtn(); if (zap) tik(); else gpsStop();
  }
  function registruj(s) {
    var k = (s && s._karta) || {};
    if (s.date !== dnesKey() || !k.kurz) return;
    var key = kluc(s);
    if (!NAST.reg[key]) { NAST.reg[key] = { kurz: k.kurz, d: s.date, od: k.od, do: k.do }; uloz(); }
    if (NAST.on) tik();
  }

  // ── ikona na karte (pod budíkom) ──
  function tlacidlo(s) {
    var b = el("button", ""); b.type = "button"; b.className = "card-zvonec card-obrat podrz";
    b.setAttribute("aria-label", "Upozornenia: koľaje na konečných a výhybky"); b.hidden = true;
    b.innerHTML = IK.replace(/\{S\}/g, "20");
    b._fn = function () { if (b._arr) b.hidden = !b._arr.some(hlasi); var sk = skoncilaS(s); b.disabled = sk; b.classList.toggle("off", sk); b.classList.toggle("zap", !sk && zapnute()); };
    var _t = setInterval(function () { if (!b.isConnected) { clearInterval(_t); return; } b._fn(); }, 30000);
    var k = (s && s._karta) || {};
    if (s.date !== dnesKey() || !k.kurz) return b;
    priechody(s).then(function (arr) { if (arr && arr.length) { b._arr = arr; b._fn(); if (b._poloz) b._poloz(); registruj(s); } });
    podrz(b, function () {
      if (skoncilaS(s)) return;
      var zap = !zapnute(); prepni(zap);
      if (window._showToast) window._showToast(zap ? "Upozornenia zapnuté" : "Upozornenia vypnuté", 2200);
    }, nastavenia);
    btns.push(b); b._fn();
    return b;
  }

  // ── sekcia v okne Upozornenia (lokálne menu): globálne zapnúť / vypnúť, podržanie = čas ──
  function sekcia(s, kam, hl) {
    var k = (s && s._karta) || {};
    if (s.date !== dnesKey() || !k.kurz) return;
    priechody(s).then(function (arr) {
      if (!arr || !arr.length || !kam.isConnected) return;
      kam.innerHTML = "";
      if (!arr.some(hlasi)) return;
      kam.appendChild(hl(vyhybkyPovolene() ? "Obratisko a výhybky" : "Obratisko"));
      var r = el("button", "width:100%;display:flex;flex-direction:column;gap:2px;padding:10px 14px;border-radius:12px;font-size:1.0625rem;font-family:inherit;text-align:left;border:2px solid var(--border);background:transparent;color:var(--text-1)");
      r.type = "button";
      function kresli() {
        var sk = skoncilaS(s), zap = zapnute() && !sk;
        r.disabled = sk; r.style.opacity = sk ? ".4" : "";
        r.style.borderColor = zap ? "var(--red)" : "var(--border)";
        r.innerHTML = '<span style="font-weight:700">' + (sk ? "Služba skončila" : zap ? "Zapnuté" : "Vypnuté") + ' · ' + (NAST.predstih.map(function (p) { return p >= 60 ? (p / 60 + "").replace(".", ",") + " min" : p + " s"; }).join(", ") || "bez času") + ' pred koncom jazdy' + (NAST.spust === "poloha" ? " · podľa polohy" : NAST.spust === "oboje" ? " · čas aj poloha" : "") + '</span>';
      }
      kresli();
      podrz(r, function () { if (skoncilaS(s)) return; prepni(!zapnute()); kresli(); }, nastavenia);
      kam.appendChild(r);
      kam.appendChild(el("div", "font-size:0.9375rem;color:var(--text-2);margin-top:8px", "Platí pre všetky jazdy. Ťuk = zapnúť / vypnúť, podržanie = zmena času."));
    });
  }

  // ── časovač ──
  var tm = null, odpal = {};
  function tik() {
    if (tm) return;
    tm = setInterval(vykonaj, 1000);
    vykonaj();
  }
  function vykonaj() {
    if (!NAST.on) { clearInterval(tm); tm = null; gpsStop(); gpsIkona(); return; }
    if (NAST.spust !== "cas") gpsStart(); else gpsStop();
    gpsIkona(); vyhybkyCas();
    var dnes = dnesKey(), zmena = false;
    Object.keys(NAST.reg).forEach(function (key) {
      var z = NAST.reg[key];
      if (!z || z.d !== dnes) { delete NAST.reg[key]; zmena = true; return; }
      if (skoncila(z)) return;
      priechodyKey(key, z).then(function (arr) {
        hotove[key] = arr || [];
        (arr || []).forEach(function (a) {
          if (!hlasi(a)) return;
          var kc = key + "|" + a.cas + (a.id || ""), zo = zostava(a.cas);
          (a.vyhybka ? [0] : NAST.predstih).forEach(function (p) {
            var id = kc + "|" + p;
            if (odpal[id] || zo > p || zo <= p - 20) return;
            if (NAST.spust === "poloha") return;               // len poloha, čas sa nepoužije
            if (window.DpbItinerar && window.DpbItinerar.zobrazeny()) return;   // itinerár je na očiach: informácie sú v zozname, okno netreba
            odpal[id] = 1;
            if (ukazane[kc]) return;                           // okno už ukázala poloha
            ukazane[kc] = 1;
            if (a.vyhybka) { signal(NAST.predstih[0] || 120); ukazOkno({ vyhybka: true, polozky: skupina(key, a) }); return; }
            signal(p); ukazOkno({ pred: p, nazov: a.nazov, kolaj: a.kolaj, vyhybka: a.vyhybka, smer: a.smer, hl: a.hl });
          });
        });
      });
    });
    if (zmena) uloz();
  }
  if (NAST.on) setTimeout(tik, 1500);

  function zrusVsetko() {
    NAST.on = false; NAST.reg = {}; odpal = {}; ukazane = {}; videne = {}; daleko = {}; hotove = {}; uloz(); gpsStop();
    if (tm) { clearInterval(tm); tm = null; }
    zavriOkno(); obnovBtn();
  }

  // ── prepínače z itineráru: obratiská / výhybky ──
  function stavPrep() { var on = !!NAST.on; return { obr: on && co() !== "vyhybky", vyh: on && vyhybkyPovolene() && co() !== "obratiska", vyhPovolene: vyhybkyPovolene() }; }
  function nastavPrep(obr, vyh) {
    if (!vyhybkyPovolene()) vyh = false;
    if (!obr && !vyh) { prepni(false); return; }
    NAST.co = obr && vyh ? "oboje" : obr ? "obratiska" : "vyhybky";
    prepni(true);
  }
  // služba sa zaregistruje (bez ikony na karte), aby modaly fungovali aj keď itinerár nie je otvorený
  function priprav(s) {
    var k = (s && s._karta) || {};
    if (!s || s.date !== dnesKey() || !k.kurz) return;
    priechody(s).then(function (arr) { if (arr && arr.length) registruj(s); });
  }

  window.DpbObratisko = { zrusVsetko: zrusVsetko, stav: stavPrep, nastav: nastavPrep, priprav: priprav, tlacidlo: tlacidlo, sekcia: sekcia, pripoj: pripoj, odpoj: odpoj, nastavenia: nastavenia, _ukaz: ukazOkno };
})();
