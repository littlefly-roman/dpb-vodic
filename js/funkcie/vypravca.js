/* Výpravcovské zobrazenie (stránka vypravca.html). Logika je v js/funkcie/burza-sprava.js, úložisko v js/core/uloziste.js.
   Zatiaľ pracuje so VZOROVÝMI službami (aby sa dalo hrať) – napojenie na skutočné voľné služby z dát príde potom. */
(function () {
  "use strict";
  var B = window.DpbBurzaSprava, U = window.DpbUloziste, P = window.DpbPomocne;
  var esc = P.esc, ZB = "burza_dennik", ZZ = "ziadosti_dennik", Z = window.DpbZiadostiSprava;
  var OSOBY = {};   // skúšobné osoby pre každú rolu od výpravcu vyššie
  B.ROLE.slice(1).forEach(function (r, i) { OSOBY[r] = { cislo: "900" + (i + 1), meno: B.NAZVY_ROL[r] + " (Skúška)", rola: r }; });
  var VODICI = [{ cislo: "10", meno: "Vodič A", rola: "vodic" }, { cislo: "11", meno: "Vodič B", rola: "vodic" }, { cislo: "12", meno: "Vodič C", rola: "vodic" }, { cislo: "13", meno: "Vodič D", rola: "vodic" }];
  var SYSTEM = { cislo: "", meno: "Systém", rola: "system" };
  var KLUC_ZDROJ = "dpb_vypravca_zdroj";   // "vzor" | "data"
  var zdroj = "vzor";
  try { zdroj = localStorage.getItem(KLUC_ZDROJ) === "data" ? "data" : "vzor"; } catch (e) {}
  var KLUC_SIM = "dpb_vypravca_sim_" + zdroj;  // simulácia: pridané a „zmiznuté“ služby (zvlášť pre každý zdroj)
  U.pouzi(zdroj === "data" ? "dpb_vyprava_data" : "dpb_vyprava");   // denník je oddelený pre vzorové a skutočné dáta

  var st = { zlog: [], zsel: null, zf: { typ: "", vybavene: false, hladaj: "" }, zsort: null, vs: { k: "meno", d: 1, typ: "", bil: "" }, vsOtvor: false, dniD: null, mojeStredisko: (function () { try { return localStorage.getItem("dpb_vypravca_moje") || ""; } catch (e) { return ""; } })(), log: [], realne: [], simPridane: [], simZmizli: [], sluzby: [], rola: "vypravca", sel: null, tab: "volne", info: "", dni: 14 };
  var DNI = ["Ne", "Po", "Ut", "St", "Št", "Pi", "So"];

  function d2(n) { return (n < 10 ? "0" : "") + n; }
  function hhmm(min) { return d2(Math.floor(min / 60)) + ":" + d2(min % 60); }
  function dnes0() { var d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); }
  var DNI_PLNE = ["Nedeľa", "Pondelok", "Utorok", "Streda", "Štvrtok", "Piatok", "Sobota"];
  function datum(ms) { var d = new Date(ms); return d.getDate() + "." + (d.getMonth() + 1) + "."; }
  /* celý názov dňa v pevnom stĺpci, aby dátumy pod sebou začínali rovnako (HTML) */
  function denStlpec(ms) { return '<span class="vpr-dn">' + DNI_PLNE[new Date(ms).getDay()] + "</span>" + datum(ms); }
  function deň(ms) { var d = new Date(ms); return DNI[d.getDay()] + " " + d.getDate() + "." + (d.getMonth() + 1) + "."; }
  function cas(ms) { var d = new Date(ms); return d.getDate() + "." + (d.getMonth() + 1) + ". " + d2(d.getHours()) + ":" + d2(d.getMinutes()) + ":" + d2(d.getSeconds()); }

  /* ---- vzorové služby ---- */
  function vzor() {
    var z = [["4/5", "Zlaté piesky – Dp. Trnávka", 1, 861, 1229], ["3/12", "Rača – Dúbravka", 1, 277, 761], ["E2", "Dispozičný vodič (Sedavá záloha)", 2, 300, 780], ["1/7", "Karlova Ves – Hlavná stanica", 2, 790, 1265], ["9/3", "Krasňany – Hlavná stanica", 3, 290, 760], ["9/26", "Krasňany – Dúbravka", 4, 255, 745]];
    return z.map(function (x, i) { var t = dnes0() + x[2] * 86400000 + x[3] * 60000; return { id: "demo" + (i + 1), nazov: x[0], podnazov: x[1], dateKey: String(x[2]), odMin: x[3], doMin: x[4], startMs: t }; });
  }
  function nacitajSim() {
    try { var j = JSON.parse(localStorage.getItem(KLUC_SIM) || "null"); if (j) { st.simPridane = j.pridane || []; st.simZmizli = j.zmizli || []; return; } } catch (e) {}
    st.simPridane = zdroj === "vzor" ? vzor() : []; st.simZmizli = [];
  }
  function ulozSim() { try { localStorage.setItem(KLUC_SIM, JSON.stringify({ pridane: st.simPridane, zmizli: st.simZmizli })); } catch (e) {} }
  /* Služby, ktoré výpravca vidí = skutočné z exportu (bez simulovane „zmiznutých“) + simulované pridané. */
  function zlozSluzby() {
    st.sluzby = st.realne.filter(function (s) { return st.simZmizli.indexOf(s.id) < 0; }).concat(st.simPridane.filter(function (s) { return st.simZmizli.indexOf(s.id) < 0; }));
  }

  /* ---- skutočné dáta (hodinový export D_VYPR_POL.csv) ---- */
  function dekoduj(buf) {
    var t; try { t = new TextDecoder("utf-8", { fatal: true }).decode(buf); } catch (e) { t = new TextDecoder("windows-1250").decode(buf); }
    return t.charCodeAt(0) === 0xfeff ? t.slice(1) : t;
  }
  /* dni, v ktorých export obsahuje riadky z D_ tabuliek (dispečing) – ostatné dni sú len plán zo S_ */
  function dniZD(text) {
    var out = {}, riadky = text.split("\n"), h = (riadky[0] || "").replace(/\r/, "").split(";"), iz = h.indexOf("ZDROJ"), id = h.indexOf("DATUM");
    if (iz < 0 || id < 0) return null;
    for (var i = 1; i < riadky.length; i++) { var c = riadky[i].split(";"); if ((c[iz] || "").trim() === "D") out[(c[id] || "").substring(0, 10)] = 1; }
    return out;
  }
  function zCsv(text, popis) {
    st.dniD = dniZD(text);
    var raw = window._csv2raw(text);
    DPBData._replaceRAW(raw.drivers, raw.models, raw.trakcie, raw);
    var teraz = Date.now();
    /* len skutočné dáta z D_ tabuliek (nie plán zo S_) a len budúce – aj o minútu */
    st.realne = DPBData.getVolneSluzby().filter(function (x) { return !x.plan && x.startMs > teraz; }).map(function (x) {
      return { id: x.id, nazov: x.nazov || x.line, podnazov: x.podnazov || [x.stanicaOd, x.stanicaDo].filter(Boolean).join(" – "), dateKey: x.dateKey, odMin: x.odMin, doMin: x.doMin, startMs: x.startMs, trakcia: x.trakcia || "" };
    });
    st.info = popis + " · " + st.realne.length + " voľných služieb z D_ tabuliek (plán zo S_ sa nezobrazuje)";
  }
  function dbSkladu() {
    return new Promise(function (ok, zle) { var rq = indexedDB.open("dpb-dashboard", 1); rq.onupgradeneeded = function () { rq.result.createObjectStore("kv"); }; rq.onsuccess = function () { ok(rq.result); }; rq.onerror = function () { zle(rq.error); }; });
  }
  /* posledný CSV, ktorý si uložila appka vodiča v tomto prehliadači */
  function zUlozenia() {
    return dbSkladu().then(function (db) { return new Promise(function (ok) { var r = db.transaction("kv").objectStore("kv").get("csv"); r.onsuccess = function () { ok(r.result || null); }; r.onerror = function () { ok(null); }; }); })
      .then(function (z) { if (!z || !z.text) return false; zCsv(z.text, z.nazov + " (uložené v zariadení, " + cas(z.cas) + ")"); return true; }).catch(function () { return false; });
  }
  function zDisku(ticho) {
    if (!window.DpbDisk) return Promise.resolve(false);
    return window.DpbDisk.subor("D_VYPR_POL.csv").then(function (b) { return b.arrayBuffer(); }).then(function (buf) { zCsv(dekoduj(buf), "D_VYPR_POL.csv z Disku Google (" + cas(Date.now()) + ")"); return true; })
      .catch(function (e) { if (!ticho) toast("Disk Google: " + (e && e.message ? e.message : "chyba") + " – pripoj Disk najprv v appke (Profil → Disk Google)"); return false; });
  }
  function obnovDat(ticho) {
    if (zdroj !== "data") return Promise.resolve();
    return zDisku(ticho).then(function (ok) { return ok ? true : zUlozenia(); }).then(function () { zlozSluzby(); return zosuladit(); }).then(render);
  }

  /* ---- zápis do denníka ---- */
  function zapis(zaznamy) {
    st.log = st.log.concat(zaznamy);
    return zaznamy.reduce(function (p, z) { return p.then(function () { return U.pridaj(ZB, z); }); }, Promise.resolve());
  }
  function udalost(sluzba, typ, osoba, detail) {
    var r = B.vytvor(st.log, sluzba, typ, osoba, detail);
    if (!r.ok) { toast(r.dovod); return Promise.resolve(false); }
    return zapis([r.zaznam]).then(function () { return true; });
  }
  function zosuladit() {
    var nove = B.zosuladSData(st.log, st.sluzby);
    return nove.length ? zapis(nove) : Promise.resolve();
  }
  function toast(t) {
    var e = document.getElementById("vprToast"); e.textContent = t; e.classList.add("on");
    clearTimeout(toast._t); toast._t = setTimeout(function () { e.classList.remove("on"); }, 2600);
  }
  function kto() { return OSOBY[st.rola]; }

  /* ---- vykreslenie ---- */
  function nazovSluzby(id) { var s = st.sluzby.filter(function (x) { return x.id === id; })[0]; return s ? s.nazov : id; }
  function pocetCaka() { return B.zoradene(st.sluzby, st.log, "vyprava").filter(function (x) { return x.stav.stav === "caka"; }).length; }

  function render() {
    document.getElementById("vprTabs").innerHTML =
      '<button class="vpr-tab' + (st.tab === "volne" ? " on" : "") + '" data-tab="volne">Voľné služby</button>' +
      '<button class="vpr-tab' + (st.tab === "ziadosti" ? " on" : "") + '" data-tab="ziadosti">Žiadosti' + (pocetZCaka() ? "<i>" + pocetZCaka() + "</i>" : "") + "</button>" +
      '<button class="vpr-tab" disabled title="Zatiaľ vypnuté">Hlásenia</button>';
    document.getElementById("vprRola").innerHTML = "Prihlásený: <b>" + esc(kto().meno) + "</b>" + (B.skryvanieZakazane(st.log) ? " · výpravcovi je skrývanie zakázané" : "") + (B.strediskaObmedzene(st.log) ? " · výpravca vidí len svoje stredisko" : "") + (B.uroven(kto()) >= 2 ? ' <button class="vpr-btn" id="vprDennik">Denník</button>' : "");
    document.getElementById("vprMain").innerHTML = st.tab === "volne" ? htmlVolne() : htmlZiadosti();
  }

  /* strediská služby: každé „Dp. …“ na začiatku alebo konci; striedači a služby bez depa nemajú žiadne */
  function strediskaSluzby(s) {
    var m = String(s.podnazov || "").match(/Dp\. [^–]+/g) || [];
    return m.map(function (x) { return x.trim(); });
  }
  var KLUC_DEPA = "dpb_vypravca_depa", BEZ_DEPA = "__bez";
  function skryteDepa() { try { return JSON.parse(localStorage.getItem(KLUC_DEPA) || "[]"); } catch (e) { return []; } }
  function ulozSkryteDepa(a) { try { localStorage.setItem(KLUC_DEPA, JSON.stringify(a)); } catch (e) {} }
  function htmlVolne() {
    var hranica = Date.now() + st.dni * 86400000, vsetko = B.zoradene(st.sluzby, st.log, "vyprava");
    var rows = vsetko.filter(function (r) { return !st.dni || r.sluzba.startMs <= hranica || r.stav.stav === "caka"; });
    /* strediská: obmedzený výpravca vidí len svoje stredisko (+ striedačov); inak si ich filtruje fajkami */
    var obmedzeny = B.uroven(kto()) < 2 && B.strediskaObmedzene(st.log), skryte = skryteDepa(), depa = {};
    vsetko.forEach(function (r) { strediskaSluzby(r.sluzba).forEach(function (d) { depa[d] = 1; }); });
    if (st.mojeStredisko && !depa[st.mojeStredisko]) depa[st.mojeStredisko] = 1;
    var zoznamDep = Object.keys(depa).sort(function (a, b) { return a.localeCompare(b, "sk"); });
    function viditelneDepo(r) {
      var d = strediskaSluzby(r.sluzba);
      if (!d.length) return obmedzeny || skryte.indexOf(BEZ_DEPA) < 0;
      if (obmedzeny) return d.indexOf(st.mojeStredisko) >= 0;
      return d.some(function (x) { return skryte.indexOf(x) < 0; });
    }
    var pocetPredDepom = rows.length;
    rows = rows.filter(viditelneDepo);
    var depaHtml = obmedzeny
      ? '<span class="vpr-muted">Vidíš len stredisko <b>' + esc(st.mojeStredisko || "(nenastavené)") + "</b> a striedačov – nastavila vyššia úroveň.</span>"
      : '<span class="vpr-muted">Strediská:</span>' + zoznamDep.map(function (d) { return '<label class="vpr-dep"><input type="checkbox" data-dep="' + esc(d) + '"' + (skryte.indexOf(d) < 0 ? " checked" : "") + "> " + esc(d.replace(/^Dp\.\s*/, "")) + "</label>"; }).join("") + '<label class="vpr-dep"><input type="checkbox" data-dep="' + BEZ_DEPA + '"' + (skryte.indexOf(BEZ_DEPA) < 0 ? " checked" : "") + "> Striedači / bez depa</label>";
    if (!st.sel || !rows.some(function (r) { return r.sluzba.id === st.sel; })) st.sel = rows.length ? rows[0].sluzba.id : null;
    var smieSkryt = B.smie("skryta", kto(), st.log);
    var h = '<div class="vpr-wrap"><div class="vpr-card"><div class="vpr-bar"><span class="vpr-muted">Zobraziť na:</span><select class="vpr-sel" id="vprDni">' + [[7, "7 dní"], [14, "14 dní"], [30, "30 dní"], [0, "všetky dni"]].map(function (x) { return '<option value="' + x[0] + '"' + (st.dni === x[0] ? " selected" : "") + ">" + x[1] + "</option>"; }).join("") + '</select><span class="vpr-muted">' + rows.length + " z " + vsetko.length + ' služieb</span></div><div class="vpr-bar">' + depaHtml + '</div><div class="vpr-scroll"><table class="vpr-table"><tr><th>Deň</th><th>Služba</th><th>Čas</th><th>Stav</th><th>Viditeľná</th></tr>';
    if (!rows.length) h += '<tr><td colspan="5" class="vpr-muted">Žiadne voľné služby.</td></tr>';
    rows.forEach(function (r) {
      var s = r.sluzba, c = r.stav;
      h += '<tr class="row' + (s.id === st.sel ? " sel" : "") + (c.stav === "caka" ? " caka" : "") + (c.viditelna ? "" : " skryta") + '" data-sl="' + esc(s.id) + '">' +
        '<td class="vpr-big">' + denStlpec(s.startMs) + '</td><td><span class="vpr-big">' + esc(s.nazov) + '</span><div class="vpr-muted">' + esc(s.podnazov) + "</div></td>" +
        "<td>" + hhmm(s.odMin) + "–" + hhmm(s.doMin) + "</td><td>" + (c.stav === "caka" ? '<span class="vpr-pill">čaká ' + c.rezervacie.length + "</span>" : '<span class="vpr-muted">voľná</span>') + "</td>" +
        '<td><button class="vpr-sw' + (c.viditelna ? " on" : "") + '" data-skry="' + esc(s.id) + '"' + (smieSkryt ? "" : " disabled") + ' title="' + (smieSkryt ? "" : "Skrývanie ti nadriadený zakázal") + '"></button></td></tr>';
    });
    h += '</table></div><p class="vpr-muted" style="margin:10px 0 0">Poradie: najprv služby, o ktoré je záujem, potom od najbližšej po najvzdialenejšiu.</p></div>';
    h += '<div class="vpr-card r">' + htmlDetail(rows) + "</div></div>";
    return h;
  }

  /* odhad bilancie mesiaca služby z plánu v dátach: odpracované (služby bez prekrytia, bez PJO) − (fond mesiaca − dni neprítomnosti × denný úväzok); minúty, null = nevieme */
  function bilancia(models, rid, dateKey, uvHod) {
    var O = window.DpbOdpocinok, dni = (models && models[rid]) || [], mes = String(dateKey).slice(0, 7), den = Math.round(uvHod / 5 * 60);
    var iv = [], pjo = 0, nepr = {}, lo = O.abs(mes + "-01", 0), p = mes.split("-").map(Number), hi = lo + new Date(Date.UTC(p[0], p[1], 0)).getUTCDate() * 1440;
    dni.forEach(function (d) {
      if (!d || !d.datum || d.datum.slice(0, 7) !== mes) return;
      (d.karty || []).forEach(function (k) {
        if (k.vzor === "NEPRÍTOMNOSŤ") { nepr[d.datum] = 1; return; }
        if (k.vzor === "VOLNO") return;
        var c = O.casKarty(k); if (!c) return;
        iv.push([O.abs(d.datum, c.od), O.abs(d.datum, c.do)]); pjo += k.pjo || 0;
      });
    });
    iv.sort(function (a, b) { return a[0] - b[0]; });
    var spolu = 0, cur = null;
    iv.forEach(function (x) { if (cur && x[0] <= cur[1]) { if (x[1] > cur[1]) cur[1] = x[1]; } else { if (cur) spolu += cur[1] - cur[0]; cur = [x[0], x[1]]; } });
    if (cur) spolu += cur[1] - cur[0];
    var pd = 0; for (var q = 1; q <= (hi - lo) / 1440; q++) { var w = new Date(Date.UTC(p[0], p[1] - 1, q)).getUTCDay(); if (w !== 0 && w !== 6) pd++; }
    var fond = pd * den - Object.keys(nepr).filter(function (k) { var w = new Date(k + "T00:00:00Z").getUTCDay(); return w !== 0 && w !== 6; }).length * den;
    return { bil: spolu - pjo - Math.max(0, fond), fond: pd * den };
  }
  /* jeden vodič: null = službu by nedostal ponúknutú, inak { rid, meno, tr, pozn } (pozn = skrátený odpočinok) */
  function kontrolaVodica(d, s, models) {
    var O = window.DpbOdpocinok, D = window.DPBData;
    if (/^\d+\s*[A-Za-z]$/.test(d.meno.trim())) return null; // zástupné záznamy („10 A“, „2 A“…), nie skutoční vodiči
    var pp = window.DpbPPVDen ? window.DpbPPVDen(d.rid, s.dateKey) : null; // pracovný pomer musí v deň služby trvať
    if (pp === false) return null;
    var tr = D.getTrakciaKod ? D.getTrakciaKod(d.rid) : null;
    if (tr && s.trakcia && tr !== s.trakcia) return null;
    // neprítomnosť v ten deň (dovolenka, PN…) = nevhodný; „voľno“ nie je neprítomnosť
    var dni = (models && models[d.rid]) || [];
    for (var i = 0; i < dni.length; i++) if (dni[i] && dni[i].datum === s.dateKey && (dni[i].karty || []).some(function (k) { return k.vzor === "NEPRÍTOMNOSŤ"; })) return null;
    var r = O.skontroluj(O.praceVodica(models, d.rid), { od: O.abs(s.dateKey, s.odMin), do: O.abs(s.dateKey, s.doMin) });
    if (!r.ok) return null;
    var pozn = "";
    if (r.skrateny) {
      var f = function (m) { return Math.floor(m / 60) + ":" + d2(Math.round(m % 60)) + " h"; };
      var pred = r.skrateny.pred !== Infinity && r.skrateny.pred < O.DEN_OK ? "pred službou " + f(r.skrateny.pred) : "", po = r.skrateny.po !== Infinity && r.skrateny.po < O.DEN_OK ? "po službe " + f(r.skrateny.po) : "";
      pozn = "skrátený odpočinok: " + [pred, po].filter(Boolean).join(", ");
    }
    var dv = (window.DpbMenaDvojica || {})[d.rid], tk = d.meno.trim().split(/\s+/), pz = dv ? dv.priezvisko : tk[tk.length - 1], jm = dv ? dv.meno : tk.slice(0, -1).join(" ");
    var uv = (window.DpbUvazok || {})[d.rid] || null, typ = pp ? pp.typ : "", bl = uv ? bilancia(models, d.rid, s.dateKey, uv) : null; // úväzok len z exportu, nič sa nedomýšľa
    return { rid: d.rid, meno: (pz + " " + jm).trim(), priez: pz, tr: tr || "", typ: typPP(typ), uv: uv, fond: bl ? bl.fond : null, bil: bl ? bl.bil : null, pozn: pozn };
  }
  /* vodiči, ktorým by dashboard túto službu ponúkol: rovnaká trakcia + povinný odpočinok (rovnaké kritérium ako v Burze vodiča) */
  function vhodniVodici(s) {
    var O = window.DpbOdpocinok, D = window.DPBData, out = [];
    if (!O || !D || !D.getDrivers || !s.dateKey || !/^\d{4}-/.test(s.dateKey)) return null;
    var models = window.RAW && window.RAW.models;
    if (st.vcache && st.vcache.id === s.id && st.vcache.models === models) return st.vcache.out; // zoradenie/filter nepočíta znova
    D.getDrivers().forEach(function (d) { var k = kontrolaVodica(d, s, models); if (k) out.push(k); });
    st.vcache = { id: s.id, models: models, out: out };
    return out;
  }
  /* druh pomeru skratkou: HPP; DPČ = KPČ súbežný (S), DPP = KPČ cudzí (C) */
  function typPP(t) { t = String(t || "").trim(); if (/^dp[čc]/i.test(t)) return "KPČ S"; if (/^dpp/i.test(t)) return "KPČ C"; return t; }
  function fh(min) { var a = Math.abs(Math.round(min)); return Math.floor(a / 60) + ":" + d2(a % 60); }
  function bilText(x) {
    if (x.bil == null) return "";
    if (Math.abs(x.bil) < 30) return '<span class="vpr-muted">±0</span>';
    return x.bil < 0 ? '<span class="vpr-chyba" title="Odhad z plánu mesiaca: do úväzku mu chýba">−' + fh(x.bil) + "</span>" : '<span class="vpr-nadcas" title="Odhad z plánu mesiaca: je nad úväzkom">+' + fh(x.bil) + "</span>";
  }
  function vhodniRadene(v) {
    var f = st.vs, k = f.k, d = f.d;
    var l = v.filter(function (x) { return (!f.typ || x.typ === f.typ) && (!f.bil || (f.bil === "chyba" ? x.bil != null && x.bil < -30 : x.bil != null && x.bil > 30)); });
    var val = function (x) { return k === "rid" ? +x.rid : k === "pp" ? (x.bil == null ? 1e9 : x.bil) : k === "uv" ? (x.fond == null ? 1e9 : x.fond) : x.meno; };
    return l.sort(function (a, b) {
      var A = val(a), B2 = val(b), c = typeof A === "string" ? A.localeCompare(B2, "sk") : A - B2;
      return (c * d) || a.meno.localeCompare(b.meno, "sk");
    });
  }
  function htmlVhodni(s) {
    var v = vhodniVodici(s);
    if (!v) return '<div class="vpr-muted">Vhodných vodičov vieme určiť len zo skutočných dát (hodinový export). Vo vzorových službách nie sú skutoční vodiči – prepni zdroj dát v paneli dole.</div>';
    var f = st.vs, l = vhodniRadene(v), typy = {};
    v.forEach(function (x) { if (x.typ) typy[x.typ] = 1; });
    var sip = function (k) { return f.k === k ? (f.d > 0 ? " ▲" : " ▼") : ""; };
    var h = '<div class="vpr-muted" style="margin-bottom:8px">Tí, ktorým by sa služba v ich Burze ponúkla (rovnaká trakcia, povinný odpočinok, aktívny pracovný pomer). Spolu: <b>' + l.length + "</b>" + (l.length !== v.length ? " z " + v.length : "") + ' · <span class="vpr-muted">Úväzok = hodiny fondu na mesiac služby; ± = odhad z plánu mesiaca</span></div>';
    h += '<table class="vpr-table"><tr><th class="vpr-zs" data-vpp="1">PP' + (f.typ || f.bil ? " ●" : "") + '</th><th class="vpr-zs vpr-r" data-vsort="uv">Úväzok' + sip("uv") + '</th><th class="vpr-zs vpr-r" data-vsort="pp">±' + sip("pp") + '</th><th class="vpr-zs vpr-r" data-vsort="rid">Č.' + sip("rid") + '</th><th class="vpr-zs" data-vsort="meno">Vodič' + sip("meno") + '</th><th></th></tr>';
    if (st.vsOtvor) {
      h += '<tr><td colspan="6" class="vpr-minif">Zoradiť: <button class="vpr-btn" data-vsort="pp">podľa ± hodín</button> · Druh: <select id="vsTyp"><option value="">všetky</option>' + Object.keys(typy).sort().map(function (t2) { return '<option' + (f.typ === t2 ? " selected" : "") + ">" + esc(t2) + "</option>"; }).join("") + '</select> · Hodiny: <select id="vsBil"><option value="">všetci</option><option value="chyba"' + (f.bil === "chyba" ? " selected" : "") + '>chýbajú</option><option value="nadcas"' + (f.bil === "nadcas" ? " selected" : "") + '>nadčas</option></select> <button class="vpr-btn" data-vreset="1">Reset</button></td></tr>';
    }
    h += l.map(function (x) {
      var fu = x.fond != null ? String(Math.round(x.fond / 60 * 10) / 10).replace(".", ",") : "—";
      return '<tr><td class="vpr-pp">' + esc(x.typ) + '</td><td class="vpr-r" title="' + (x.uv ? "týždenný úväzok " + String(x.uv).replace(".", ",") + " h" : "úväzok export neobsahuje") + '">' + fu + '</td><td class="vpr-r">' + bilText(x) + '</td><td class="vpr-r">' + esc(x.rid) + "</td><td>" + esc(x.meno) + '</td><td class="vpr-muted">' + esc(x.pozn) + "</td></tr>";
    }).join("") + "</table>";
    return h;
  }

  function htmlDetail(rows) {
    var r = rows.filter(function (x) { return x.sluzba.id === st.sel; })[0];
    if (!r) return '<p class="vpr-muted">Vyber službu v zozname.</p>';
    var s = r.sluzba, h = '<p class="vpr-h">' + DNI_PLNE[new Date(s.startMs).getDay()] + " " + datum(s.startMs) + " · " + esc(s.nazov) + " · " + hhmm(s.odMin) + "–" + hhmm(s.doMin) + "</p>";
    h += '<div class="vpr-pod"><button class="vpr-podtab' + (st.detTab !== "vodici" ? " on" : "") + '" data-dettab="burza">Burza</button><button class="vpr-podtab' + (st.detTab === "vodici" ? " on" : "") + '" data-dettab="vodici">Vhodní vodiči</button></div>';
    if (st.detTab === "vodici") return h + htmlVhodni(s);
    h += '<p class="vpr-typ">Rezervácie</p>';
    if (!r.stav.rezervacie.length) h += '<div class="vpr-muted">Nikto si ju zatiaľ nerezervoval.</div>';
    r.stav.rezervacie.forEach(function (z) {
      h += '<div class="vpr-rez"><div><b>' + esc(z.vodicMeno) + '</b><div class="vpr-muted">odoslaná ' + cas(z.cas) + " · v riešení" + "</div></div><div>" +
        '<button class="vpr-btn pri" data-rez="' + esc(z.id) + '" data-akcia="schvalena">Schváliť</button> <button class="vpr-btn no" data-rez="' + esc(z.id) + '" data-akcia="zamietnuta">Zamietnuť</button></div></div>';
    });
    h += '<p class="vpr-typ">História služby</p><ul class="vpr-log">';
    B.historia(st.log, s.id).slice().reverse().forEach(function (e) {
      var extra = (e.detail && e.detail.dovod ? " – " + esc(e.detail.dovod) : "") + (e.detail && e.detail.poznamka ? '<div class="vpr-pozn">Poznámka: ' + esc(e.detail.poznamka) + "</div>" : ""), rez = e.kto.rola === "vodic" || (e.detail && e.detail.vodic) ? "" : "";
      h += "<li><time>" + cas(e.cas) + "</time><div>" + esc(e.text) + extra + '<div class="vpr-muted">' + esc(e.kto.meno || "") + (e.kto.cislo ? " (" + esc(e.kto.cislo) + ")" : "") + "</div></div></li>";
    });
    return h + "</ul>";
  }

  /* ---- Žiadosti vodičov ---- */
  var POLIA = { chcem: "Chcem", nechcem: "Nechcem", terajsia: "Terajšia služba", stav: "Nový stav", od: "Od", "do": "Do", sluzba: "Chce pridelenie služby v ten deň", appka: "Appka hlási", text: "Text" };
  var KDE = { vypravca: "Výpravca", operator: "Operátor dopravy / hlavný výpravca" };
  function jeVD(den) {
    if (st.dniD) return !!st.dniD[den];
    return den <= Z.iso(Date.now() + 4 * 86400000);   // vzorové dáta: dispečing je 4 dni dopredu
  }
  function zoznamZ() { return Z.zoznam(st.zlog, Date.now(), jeVD); }
  function zViditelne() { return zoznamZ().filter(function (z) { return Z.vidiZ(st.rola, z); }); }
  function pocetZCaka() { return zViditelne().filter(function (z) { return !Z.skrytaPreRolu(st.rola, z); }).length; }
  function denMs(d) { var p = d.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]).getTime(); }
  function denTxt(z) { return z.den === z.denDo ? denStlpec(denMs(z.den)) : denStlpec(denMs(z.den)) + " – " + datum(denMs(z.denDo)); }
  function zRadene() {
    var f = st.zf, l = zViditelne().filter(function (z) {
      if (!f.vybavene && Z.skrytaPreRolu(st.rola, z)) return false;
      if (f.typ && z.typ !== f.typ) return false;
      if (f.hladaj && (z.vodic.meno + " " + z.vodic.cislo).toLowerCase().indexOf(f.hladaj.toLowerCase()) < 0) return false;
      return true;
    });
    if (!st.zsort) return l.sort(function (a, b) { return (Z.skrytaPreRolu(st.rola, a) - Z.skrytaPreRolu(st.rola, b)) || Z.predvolene(a, b); });
    var k = st.zsort.k, d = st.zsort.d;
    var h = { den: function (z) { return z.den; }, typ: function (z) { return Z.TYPY[z.typ] || ""; }, vodic: function (z) { return z.vodic.meno; }, odoslana: function (z) { return z.odoslana; }, kde: function (z) { return z.kde; }, stav: function (z) { return z.stav; } }[k];
    return l.sort(function (a, b) { var x = h(a), y = h(b); return (x < y ? -1 : x > y ? 1 : 0) * d || Z.predvolene(a, b); });
  }
  function poliaHtml(z) {
    var h = "";
    Object.keys(z.polia).forEach(function (k) { if (k === "chcemS" || k === "nechcemS" || z.polia[k] === "" || z.polia[k] == null) return; h += '<div class="vpr-pole"><span class="vpr-muted">' + esc(POLIA[k] || k) + "</span> " + esc((k === "od" || k === "do") && /^\d{4}-\d\d-\d\d$/.test(z.polia[k]) ? datum(denMs(z.polia[k])) : z.polia[k]) + "</div>"; });
    if (z.poznamka) h += '<div class="vpr-pole"><span class="vpr-muted">Poznámka vodiča</span> ' + esc(z.poznamka) + "</div>";
    return h || '<div class="vpr-muted">Bez ďalších údajov.</div>';
  }
  /* Vhodné služby z Burzy k žiadosti o službu / zmenu služby: len ponuka pre výpravcu, nič sa nepridelí.
     Zhoda: ten istý deň, služba je v Burze viditeľná a voľná, vyhovuje „chcem / nechcem“ (ranná = nástup pred 10:00, poobedná = nástup od 10:00;
     nástup po, ukončenie do) a vodič ju podľa trakcie a odpočinku smie dostať (ak ho poznáme z dát). */
  function vhodneSluzby(z) {
    if (z.typ !== "sluzba" && z.typ !== "zmena_sluzby") return [];
    var ch = z.polia.chcemS || {}, nch = z.polia.nechcemS || {}, d = null, models = window.RAW && window.RAW.models;
    if (window.DPBData && DPBData.getDrivers && st.dniD) d = DPBData.getDrivers().filter(function (x) { return String(x.rid) === String(z.vodic.cislo); })[0] || null;
    var kedy = function (s) { return s.odMin < 600 ? "ranna" : "poobedna"; };
    return B.zoradene(st.sluzby, st.log, "vyprava").filter(function (r) {
      var s = r.sluzba;
      if (Z.iso(s.startMs) !== z.den || !r.stav.viditelna || r.stav.stav === "vybavena") return false;
      if (ch.kedy && kedy(s) !== ch.kedy) return false;
      if (ch.nastupPo != null && s.odMin < ch.nastupPo) return false;
      if (ch.ukoncenieDo != null && s.doMin > ch.ukoncenieDo) return false;
      if (nch.kedy && kedy(s) === nch.kedy) return false;
      if (d && !kontrolaVodica(d, s, models)) return false;
      return true;
    }).map(function (r) { return r.sluzba; });
  }
  function htmlVhodneK(z) {
    var l = vhodneSluzby(z);
    var h = '<p class="vpr-typ">Vhodné voľné služby z Burzy</p>';
    if (!l.length) return h + '<div class="vpr-muted">Pre tento deň nie je v Burze žiadna vhodná voľná služba.</div>';
    h += '<div class="vpr-muted" style="margin-bottom:6px">Len upozornenie a ponuka – nič sa nepridelí automaticky. Klikni na službu, ak ju chceš otvoriť v Burze.</div>';
    return h + l.map(function (s) { return '<div class="vpr-hist vpr-pon" data-pon="' + esc(s.id) + '"><b>' + esc(s.nazov) + '</b><span class="vpr-muted">' + hhmm(s.odMin) + "–" + hhmm(s.doMin) + " · " + esc(s.podnazov) + "</span></div>"; }).join("");
  }
  function htmlZiadosti() {
    var l = zRadene(), vsetko = zViditelne(), f = st.zf;
    if (!st.zsel || !l.some(function (z) { return z.id === st.zsel; })) st.zsel = l.length ? l[0].id : null;
    var sip = function (k) { return st.zsort && st.zsort.k === k ? (st.zsort.d > 0 ? " ▲" : " ▼") : ""; };
    var th = function (k, t) { return '<th class="vpr-zs" data-zsort="' + k + '">' + t + sip(k) + "</th>"; };
    var h = '<div class="vpr-wrap"><div class="vpr-card"><div class="vpr-bar"><select class="vpr-sel" id="zfTyp"><option value="">Všetky typy</option>' + Object.keys(Z.TYPY).map(function (k) { return '<option value="' + k + '"' + (f.typ === k ? " selected" : "") + ">" + Z.TYPY[k] + "</option>"; }).join("") + '</select>' +
      '<input class="vpr-sel" id="zfHladaj" placeholder="Vodič (meno alebo č.)" value="' + esc(f.hladaj) + '">' +
      '<label class="vpr-dep"><input type="checkbox" id="zfVybavene"' + (f.vybavene ? " checked" : "") + '> Zobraziť vybavené</label>' +
      '<button class="vpr-btn" id="zfReset">Reset filtrov</button><span class="vpr-muted">' + l.length + " z " + vsetko.length + ' žiadostí</span></div>' +
      '<div class="vpr-scroll"><table class="vpr-table"><tr>' + th("den", "Deň") + th("typ", "Typ") + th("vodic", "Vodič") + th("odoslana", "Odoslaná") + th("kde", "Rieši") + th("stav", "Stav") + "</tr>" +
      (l.length ? l.map(function (z) {
        return '<tr class="' + (z.id === st.zsel ? "sel" : "") + '" data-zid="' + esc(z.id) + '"><td class="vpr-big">' + denTxt(z) + "</td><td>" + esc(Z.TYPY[z.typ] || z.typ) + "</td><td>" + esc(z.vodic.meno) + ' <span class="vpr-muted">' + esc(z.vodic.cislo) + "</span></td><td>" + cas(z.odoslana) + '</td><td class="vpr-muted">' + (z.kde === "vypravca" ? "výpravca" : "operátor") + '</td><td class="vpr-muted">' + esc(Z.textStavu(z)) + (!z.vybavena && !Z.skrytaPreRolu(st.rola, z) && vhodneSluzby(z).length ? ' <span class="vpr-pill">' + vhodneSluzby(z).length + " vhodné</span>" : "") + "</td></tr>";
      }).join("") : '<tr><td colspan="6" class="vpr-muted">Žiadne žiadosti.</td></tr>') +
      '</table></div><p class="vpr-muted" style="margin:10px 0 0">Predvolene: nevybavené od najbližšieho dňa. Vybavené sú skryté, ale ostávajú v evidencii (Zobraziť vybavené).</p></div>';
    var z = l.filter(function (x) { return x.id === st.zsel; })[0];
    h += '<div class="vpr-card r">' + (z ? htmlDetailZ(z) : '<div class="vpr-muted">Vyber žiadosť v zozname.</div>') + "</div></div>";
    return h;
  }
  function htmlDetailZ(z) {
    var smie = !z.vybavena && Z.smieRiesit(st.rola, z.kde) && !Z.skrytaPreRolu(st.rola, z);
    var h = '<p class="vpr-h">' + esc(Z.TYPY[z.typ] || z.typ) + " · " + esc(z.vodic.meno) + "</p>";
    h += '<div class="vpr-pole"><span class="vpr-muted">Deň</span> ' + denTxt(z) + '</div><div class="vpr-pole"><span class="vpr-muted">Rieši</span> ' + KDE[z.kde] + "</div>" + poliaHtml(z);
    if (z.vybavena || Z.skrytaPreRolu(st.rola, z)) h += '<p class="vpr-typ">Stav: ' + esc(Z.textStavu(z)) + "</p>";
    else if (smie && z.typ === "zmena_stavu" && st.rola === "vypravca") h += '<div class="vpr-bar" style="margin-top:12px"><button class="vpr-btn pri" data-zakcia="odovzdana">Zapísať neurčenú neprítomnosť</button>' + (Z.vypravcaMozeZamietnut({ detail: { polia: z.polia } }) ? ' <button class="vpr-btn no" data-zakcia="zamietnuta">Zamietnuť</button>' : "") + '</div><p class="vpr-muted">Výpravca stav neurčuje: dovolenku, voľno, PN ani OČR. Žiadosť sa eviduje ako neurčená neprítomnosť a odovzdá operátorovi. Dovolenku a voľno môže výpravca aj zamietnuť.</p>';
    else if (smie) h += '<div class="vpr-bar" style="margin-top:12px"><button class="vpr-btn pri" data-zakcia="vyhovena">Vyhovieť</button> <button class="vpr-btn no" data-zakcia="zamietnuta">Zamietnuť</button></div>';
    else h += '<p class="vpr-muted" style="margin-top:12px">Túto žiadosť rieši: ' + KDE[z.kde] + ". Ty ju len vidíš.</p>";
    if (!z.vybavena && !Z.skrytaPreRolu(st.rola, z)) h += htmlVhodneK(z);
    h += '<p class="vpr-typ">História</p>' + z.historia.slice().reverse().map(function (e) {
      var d = e.detail || {};
      return '<div class="vpr-hist"><span class="vpr-muted">' + cas(e.cas) + "</span><div>" + esc(Z.TEXT[e.typ] || e.typ) + '<div class="vpr-muted">' + esc(e.kto.meno || "") + (e.kto.cislo ? " (" + esc(e.kto.cislo) + ")" : "") + "</div>" + (d.stavNazov ? '<div class="vpr-pozn">Určená neprítomnosť: ' + esc(d.stavNazov) + "</div>" : "") + (d.poznamka && e.typ !== "prijata" ? '<div class="vpr-pozn">Poznámka: ' + esc(d.poznamka) + "</div>" : "") + "</div></div>";
    }).join("");
    return h;
  }
  function zapisZ(zaznam) { st.zlog = st.zlog.concat([zaznam]); return U.pridaj(ZZ, zaznam); }
  function zUdalost(id, typ, osoba, detail, kde) {
    var r = Z.vytvor(st.zlog, id, typ, osoba, detail, null, kde);
    if (!r.ok) { toast(r.dovod); return Promise.resolve(false); }
    return zapisZ(r.zaznam).then(function () { return true; });
  }
  /* neprítomnosti, ktoré smie operátor zadať (číselník stavov turnusu); neurčená neprítomnosť (13) sa nenúka, tá je len výzva */
  function stavyNepritomnosti() {
    var C = window.DpbCiselnikStavov, k = C && C.kody ? C.kody : {};
    return Object.keys(k).filter(function (c) { return k[c].zobraz && c !== "0" && c !== "13"; }).sort(function (a, b) { return a - b; }).map(function (c) { return { kod: c, nazov: k[c].nazov }; });
  }
  function ziadostModal(akcia, id) {
    var odov = akcia === "odovzdana", ano = akcia === "vyhovena" || odov, z = zoznamZ().filter(function (x) { return x.id === id; })[0]; if (!z) return;
    var o = document.createElement("div"); o.className = "vpr-modal";
    o.innerHTML = '<div class="vpr-modal-box"><p class="vpr-h">' + (odov ? "Zapísať neurčenú neprítomnosť" : ano ? "Vyhovieť žiadosti" : "Zamietnuť žiadosť") + '</p>' + (ano && !odov && z.typ === "zmena_stavu" ? '<label class="vpr-muted" for="vprZstav">Určiť neprítomnosť</label><select class="vpr-sel" id="vprZstav" style="width:100%;margin:4px 0 8px">' + stavyNepritomnosti().map(function (x) { return '<option value="' + x.kod + '">' + esc(x.nazov) + "</option>"; }).join("") + "</select>" : "") + '<label class="vpr-muted" for="vprZpozn">Poznámka (nepovinná – zapíše sa do histórie a uvidí ju vodič)</label>' +
      '<textarea id="vprZpozn" rows="3" maxlength="300"></textarea><div class="vpr-bar"><button class="vpr-btn" id="vprZNie">Späť</button> <button class="vpr-btn ' + (ano ? "pri" : "no") + '" id="vprZAno">' + (odov ? "Zapísať neurčenú neprítomnosť" : ano ? "Vyhovieť" : "Zamietnuť") + "</button></div>" + (odov ? '<p class="vpr-muted" style="margin:8px 0 0">Nejde o dovolenku, PN ani OČR. Žiadosť sa odovzdá operátorovi dopravy, ktorý od vodiča vyžiada ospravedlnenie a určí skutočný stav.</p>' : "") + "</div>";
    document.body.appendChild(o);
    var ta = o.querySelector("textarea"); ta.focus();
    function zavri() { o.remove(); }
    o.addEventListener("click", function (e) { if (e.target === o) zavri(); });
    o.querySelector("#vprZNie").onclick = zavri;
    o.querySelector("#vprZAno").onclick = function () { var d = {}, t = ta.value.trim(), sel = o.querySelector("#vprZstav"); if (t) d.poznamka = t; if (sel) { d.stavKod = sel.value; d.stavNazov = sel.options[sel.selectedIndex].text; } zavri(); zUdalost(id, akcia, kto(), d, z.kde).then(render); };
  }

  /* ---- hra (simulácia vodičov a dát) ---- */
  function htmlHra() {
    var op = VODICI.map(function (v) { return '<option value="' + esc(v.cislo) + '">' + esc(v.meno) + "</option>"; }).join("");
    var dat = '<b>Zdroj dát</b>: <select class="vpr-sel" id="hraZdroj"><option value="vzor"' + (zdroj === "vzor" ? " selected" : "") + '>Vzorové služby</option><option value="data"' + (zdroj === "data" ? " selected" : "") + '>Skutočné dáta (hodinový export)</option></select>' +
      (zdroj === "data" ? ' <button class="vpr-btn" id="datDisk">Načítať z Disku Google</button> <button class="vpr-btn" id="datSubor">Načítať súbor…</button><input type="file" id="datCsv" accept=".csv" hidden> <span class="vpr-muted">' + esc(st.info || "zatiaľ nič nenačítané") + "</span>" : "") +
      '<div class="vpr-muted" style="margin:6px 0 10px">Denník udalostí je pre vzorové a skutočné dáta oddelený. Simulácia (nižšie) beží nad oboma.</div>';
    return dat + '<b>Hra (skúška bez servera)</b> – takto by sa správali vodiči a dáta:<div class="vpr-bar">' +
      '<select class="vpr-sel" id="hraRola">' + B.ROLE.slice(1).map(function (r) { return '<option value="' + r + '"' + (st.rola === r ? " selected" : "") + ">Som: " + B.NAZVY_ROL[r] + "</option>"; }).join("") + "</select>" +
      '<select class="vpr-sel" id="hraVodic">' + op + "</select>" +
      '<button class="vpr-btn" id="hraRez">Vodič rezervuje vybranú službu</button>' +
      '<button class="vpr-btn" id="hraZrus">Vodič zruší rezerváciu</button>' +
      '<button class="vpr-btn" id="hraPrida">Pridať voľnú službu</button>' +
      '<button class="vpr-btn" id="hraZmizne">Vybraná služba zmizne z dát</button>' +
      '<button class="vpr-btn" id="hraZakaz">Zakázať/povoliť skrývanie výpravcovi</button>' +
      '<select class="vpr-sel" id="hraZTyp">' + Object.keys(Z.TYPY).map(function (k) { return '<option value="' + k + '">Žiadosť: ' + Z.TYPY[k] + "</option>"; }).join("") + "</select>" +
      '<select class="vpr-sel" id="hraZStav"><option value="dovolenka">stav: Dovolenka</option><option value="volno">stav: Voľno</option><option value="pn">stav: PN</option><option value="ocr">stav: OČR</option><option value="lekar">stav: Lekár</option></select>' +
      '<select class="vpr-sel" id="hraZDen"><option value="-4">na deň pred 4 dňami</option><option value="-1">na včera</option><option value="0">na dnes</option><option value="1" selected>na zajtra</option><option value="3">na pozajtra+1</option><option value="20">o 20 dní (mimo dispečingu)</option></select>' +
      '<button class="vpr-btn" id="hraZ">Vodič pošle žiadosť</button>' +
      '<button class="vpr-btn" id="hraStred">Obmedziť/povoliť výpravcovi všetky strediská</button>' +
      '<select class="vpr-sel" id="hraMoje"><option value="">Moje stredisko: (nenastavené)</option>' + ["Dp. Krasňany", "Dp. Trnávka", "Dp. Južné mesto"].map(function (d) { return '<option value="' + d + '"' + (st.mojeStredisko === d ? " selected" : "") + ">Moje stredisko: " + d + "</option>"; }).join("") + "</select>" +
      '<button class="vpr-btn" id="hraImp">Import denníka</button><input type="file" id="hraSubor" accept=".json" hidden>' +
      '<button class="vpr-btn no" id="hraReset">Vymazať všetko</button></div>';
  }
  function vodic() { var c = document.getElementById("hraVodic").value; return VODICI.filter(function (v) { return v.cislo === c; })[0]; }
  var _rezN = 0;
  function nastavHru() {
    var h = document.getElementById("vprHra"); h.innerHTML = '<details' + (st.hraOtvorena ? " open" : "") + '><summary>Zdroj dát a hra (skúška bez servera)</summary>' + htmlHra() + "</details>";
    h.querySelector("details").addEventListener("toggle", function () { st.hraOtvorena = this.open; });
    var q = function (id) { return document.getElementById(id); };
    q("hraZdroj").onchange = function () { try { localStorage.setItem(KLUC_ZDROJ, this.value); } catch (e) {} location.reload(); };
    if (q("datDisk")) {
      q("datDisk").onclick = function () { obnovDat(false); };
      q("datSubor").onclick = function () { q("datCsv").click(); };
      q("datCsv").onchange = function () {
        var f = this.files[0]; if (!f) return;
        f.arrayBuffer().then(function (buf) { zCsv(dekoduj(buf), f.name + " (súbor, " + cas(Date.now()) + ")"); zlozSluzby(); return zosuladit(); }).then(function () { nastavHru(); render(); }).catch(function (e) { toast("Súbor sa nepodarilo načítať: " + (e && e.message ? e.message : "chyba")); });
      };
    }
    q("hraRola").onchange = function () { st.rola = this.value; render(); };
    q("hraRez").onclick = function () {
      if (!st.sel) return toast("Najprv vyber službu");
      var v = vodic(), mam = B.stavRezervacii(st.log, st.sel);
      if (Object.keys(mam).some(function (k) { return mam[k].vodic === v.cislo && (mam[k].stav === "odoslana" || mam[k].stav === "v_rieseni"); })) return toast(v.meno + " ju už rezervoval");
      udalost(st.sel, "rezervovana", v, { rez: "r" + Date.now().toString(36) + (++_rezN) }).then(render);
    };
    q("hraZrus").onclick = function () {
      if (!st.sel) return;
      var v = vodic(), mam = B.stavRezervacii(st.log, st.sel), k = Object.keys(mam).filter(function (x) { return mam[x].vodic === v.cislo && (mam[x].stav === "odoslana" || mam[x].stav === "v_rieseni"); })[0];
      if (!k) return toast(v.meno + " tu nemá aktívnu rezerváciu");
      udalost(st.sel, "zrusena_vodicom", v, { rez: k }).then(render);
    };
    q("hraPrida").onclick = function () {
      var n = st.sluzby.length + 1, t = dnes0() + (1 + (n % 5)) * 86400000 + (300 + n * 17 % 600) * 60000;
      st.simPridane.push({ id: "sim" + Date.now().toString(36), nazov: "9/" + (n + 20), podnazov: "Nová voľná služba (simulovaná)", dateKey: "", odMin: Math.floor((t - dnes0()) / 60000) % 1440, doMin: (Math.floor((t - dnes0()) / 60000) + 480) % 1440, startMs: t });
      ulozSim(); zlozSluzby(); zosuladit().then(render);
    };
    q("hraZmizne").onclick = function () {
      if (!st.sel) return;
      st.simZmizli.push(st.sel); ulozSim(); st.sel = null; zlozSluzby();
      zosuladit().then(render);
    };
    q("hraZakaz").onclick = function () {
      var z = B.skryvanieZakazane(st.log);
      udalost("*", z ? "povolenie_skryvania" : "zakaz_skryvania", kto()).then(render);
    };
    q("hraZ").onclick = function () {
      var typ = q("hraZTyp").value, off = parseInt(q("hraZDen").value, 10), v = vodic(), den = Z.iso(Date.now() + off * 86400000), polia = {};
      if (typ === "sluzba") polia = { chcem: "ranná, ukončenie do 14:00", chcemS: { kedy: "ranna", ukoncenieDo: 840 } };
      else if (typ === "zmena_sluzby") polia = { terajsia: "3/26 14:16–18:47", chcem: "poobedná", nechcem: "ranná", chcemS: { kedy: "poobedna" }, nechcemS: { kedy: "ranna" } };
      else if (typ === "zmena_stavu") polia = { stav: q("hraZStav").selectedOptions[0].textContent, kod: q("hraZStav").value, od: den, "do": Z.iso(Date.now() + (off + 2) * 86400000) };
      else polia = { text: "Prosím o prezvonenie." };
      var r = Z.vytvor(st.zlog, "z" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), "prijata", v, { typ: typ, den: den, denDo: typ === "zmena_stavu" ? polia["do"] : den, polia: polia, poznamka: "" }, null);
      zapisZ(r.zaznam).then(function () {
        st.tab = "ziadosti"; st.zsel = r.zaznam.sluzba; render();
        var zz = zoznamZ().filter(function (x) { return x.id === r.zaznam.sluzba; })[0], n = zz ? vhodneSluzby(zz).length : 0;
        toast("Žiadosť od " + v.meno + " odoslaná" + (zz && (zz.typ === "sluzba" || zz.typ === "zmena_sluzby") ? (n ? " · v Burze " + (n === 1 ? "je 1 vhodná služba" : n < 5 ? "sú " + n + " vhodné služby" : "je " + n + " vhodných služieb") : " · v Burze nie je vhodná služba") : ""));
      });
    };
    q("hraStred").onclick = function () { udalost("*", B.strediskaObmedzene(st.log) ? "povolenie_vsetkych_stredisk" : "zakaz_vsetkych_stredisk", kto()).then(render); };
    q("hraMoje").onchange = function () { st.mojeStredisko = this.value; try { localStorage.setItem("dpb_vypravca_moje", this.value); } catch (e) {} render(); };
    q("hraImp").onclick = function () { q("hraSubor").click(); };
    q("hraSubor").onchange = function () {
      var f = this.files[0]; if (!f) return;
      f.text().then(function (t) { return U.importuj(t); }).then(function (n) { toast("Pridaných záznamov: " + n); return nacitaj(); }).then(render).catch(function () { toast("Súbor sa nepodarilo načítať"); });
    };
    q("hraReset").onclick = function () {
      if (!confirm("Vymazať celý denník a vzorové služby?")) return;
      indexedDB.deleteDatabase(zdroj === "data" ? "dpb_vyprava_data" : "dpb_vyprava").onsuccess = function () { try { localStorage.removeItem(KLUC_SIM); } catch (e) {} location.reload(); };
    };
  }

  /* ---- denník (od operátora dopravy vyššie) ---- */
  function dnesISO(ms) { var d = new Date(ms); return d.getFullYear() + "-" + d2(d.getMonth() + 1) + "-" + d2(d.getDate()); }
  /* deň, na ktorý služba platí (nie kedy sa s ňou niečo robilo) */
  function denSluzby(id, log) {
    var ms = null;
    log.forEach(function (e) { if (e.sluzba === id && e.typ === "pridana" && e.detail && e.detail.startMs) ms = e.detail.startMs; });
    if (ms == null) { var z = st.sluzby.filter(function (x) { return x.id === id; })[0]; if (z) ms = z.startMs; }
    return ms;
  }
  function riadkyDennika(od, doo) {
    var nazvy = {}; st.sluzby.forEach(function (x) { nazvy[x.id] = x.nazov; });
    st.log.forEach(function (e) { if (e.typ === "pridana" && e.detail && e.detail.nazov) nazvy[e.sluzba] = e.detail.nazov; });
    var out = [];
    st.log.slice().forEach(function (e) {
      var ms = e.sluzba === "*" ? e.cas : denSluzby(e.sluzba, st.log); if (ms == null) ms = e.cas;
      var d = dnesISO(ms);
      if (od && d < od) return; if (doo && d > doo) return;
      out.push({ e: e, den: d, ms: ms, nazov: e.sluzba === "*" ? "(všetky služby)" : (nazvy[e.sluzba] || e.sluzba) });
    });
    out.sort(function (a, b) { return a.ms - b.ms || String(a.e.sluzba).localeCompare(String(b.e.sluzba)) || a.e.cas - b.e.cas; });
    return out;
  }
  function stiahni(nazov, text, typ) { var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: typ })); a.download = nazov; a.click(); }
  function dennikModal() {
    var o = document.createElement("div"); o.className = "vpr-modal";
    o.innerHTML = '<div class="vpr-modal-box vpr-dennik"><p class="vpr-h">Denník Burzy</p>' +
      '<div class="vpr-bar"><label>Služby na deň od <input type="date" id="dnOd"></label> <label>do <input type="date" id="dnDo"></label><span class="vpr-muted" id="dnPocet"></span></div>' +
      '<div class="vpr-scroll" id="dnTab"></div>' +
      '<div class="vpr-bar"><button class="vpr-btn" id="dnCsv">Export do Excelu (CSV)</button> <button class="vpr-btn" id="dnJson">Export zálohy (JSON)</button><span class="vpr-sp"></span><button class="vpr-btn" id="dnZavri">Zavrieť</button></div>' +
      '<div class="vpr-muted">Filter aj export sa riadia dňom, na ktorý služba v Burze platila – nie časom, kedy sa s ňou niečo robilo. Prázdne „od/do“ = bez obmedzenia.</div></div>';
    document.body.appendChild(o);
    var q = function (i) { return o.querySelector("#" + i); };
    function riadky() { return riadkyDennika(q("dnOd").value, q("dnDo").value); }
    function kresli() {
      var r = riadky();
      q("dnPocet").textContent = r.length + " záznamov";
      q("dnTab").innerHTML = '<table class="vpr-table"><tr><th>Deň služby</th><th>Služba</th><th>Kedy</th><th>Udalosť</th><th>Kto</th><th>Poznámka</th></tr>' +
        r.map(function (x) {
          var d = x.e.detail || {};
          return "<tr><td>" + denStlpec(x.ms) + "</td><td>" + esc(x.nazov) + "</td><td>" + cas(x.e.cas) + "</td><td>" + esc(B.TEXT[x.e.typ] || x.e.typ) + "</td><td>" + esc(x.e.kto.meno || "") + (x.e.kto.cislo ? " (" + esc(x.e.kto.cislo) + ")" : "") + "</td><td>" + esc(d.poznamka || d.dovod || "") + "</td></tr>";
        }).join("") + "</table>";
    }
    q("dnOd").onchange = q("dnDo").onchange = kresli; kresli();
    q("dnZavri").onclick = function () { o.remove(); };
    o.addEventListener("click", function (e) { if (e.target === o) o.remove(); });
    function sufix() { return (q("dnOd").value || "zaciatok") + "_" + (q("dnDo").value || "koniec"); }
    q("dnCsv").onclick = function () {
      function c(v) { v = String(v == null ? "" : v).replace(/"/g, '""'); return '"' + v + '"'; }
      var h = ["Deň služby", "Služba", "Kedy", "Udalosť", "Kto", "Číslo", "Rola", "Poznámka"].map(c).join(";");
      var l = riadky().map(function (x) { var d = x.e.detail || {}; return [x.den, x.nazov, cas(x.e.cas), B.TEXT[x.e.typ] || x.e.typ, x.e.kto.meno, x.e.kto.cislo, x.e.kto.rola, d.poznamka || d.dovod || ""].map(c).join(";"); });
      stiahni("burza-dennik_" + sufix() + ".csv", "\ufeff" + [h].concat(l).join("\r\n"), "text/csv;charset=utf-8");
    };
    q("dnJson").onclick = function () {
      stiahni("burza-dennik_" + sufix() + ".json", JSON.stringify({ verzia: 1, vytvorene: new Date().toISOString(), burza_dennik: riadky().map(function (x) { return x.e; }) }), "application/json");
    };
  }

  /* ---- okno s poznámkou pri schválení / zamietnutí ---- */
  function poznamkaModal(akcia, rez) {
    var ano = akcia === "schvalena", sl = st.sel;
    var o = document.createElement("div"); o.className = "vpr-modal";
    o.innerHTML = '<div class="vpr-modal-box"><p class="vpr-h">' + (ano ? "Schváliť rezerváciu" : "Zamietnuť rezerváciu") + '</p>' +
      '<label class="vpr-muted" for="vprPozn">Poznámka (nepovinná – zapíše sa do histórie služby)</label>' +
      '<textarea id="vprPozn" rows="3" maxlength="300"></textarea>' +
      '<div class="vpr-bar"><button class="vpr-btn" id="vprPoznNie">Späť</button> <button class="vpr-btn ' + (ano ? "pri" : "no") + '" id="vprPoznAno">' + (ano ? "Schváliť" : "Zamietnuť") + "</button></div></div>";
    document.body.appendChild(o);
    var ta = o.querySelector("textarea"); ta.focus();
    function zavri() { o.remove(); }
    o.addEventListener("click", function (e) { if (e.target === o) zavri(); });
    o.querySelector("#vprPoznNie").onclick = zavri;
    o.querySelector("#vprPoznAno").onclick = function () {
      var d = { rez: rez }, t = ta.value.trim(); if (t) d.poznamka = t;
      zavri(); udalost(sl, akcia, kto(), d).then(render);
    };
  }

  /* ---- udalosti kliknutí ---- */
  document.addEventListener("change", function (e) {
    var i = e.target.id;
    if (i === "vsTyp") { st.vs.typ = e.target.value; return render(); }
    if (i === "vsBil") { st.vs.bil = e.target.value; return render(); }
    if (i === "zfTyp") { st.zf.typ = e.target.value; return render(); }
    if (i === "zfHladaj") { st.zf.hladaj = e.target.value; return render(); }
    if (i === "zfVybavene") { st.zf.vybavene = e.target.checked; return render(); }
    if (e.target.id === "vprDni") { st.dni = parseInt(e.target.value, 10); render(); } });
  document.addEventListener("click", function (e) {
    if (e.target.id === "vprDennik") return dennikModal();
    if (e.target.id === "zfReset") { st.zf = { typ: "", vybavene: false, hladaj: "" }; st.zsort = null; return render(); }
    var vs = e.target.closest && e.target.closest("[data-vsort]");
    if (vs) { var vk = vs.dataset.vsort; st.vs = Object.assign({}, st.vs, st.vs.k === vk ? { d: -st.vs.d } : { k: vk, d: 1 }); return render(); }
    if (e.target.closest && e.target.closest("[data-vpp]")) { st.vsOtvor = !st.vsOtvor; return render(); }
    if (e.target.dataset && e.target.dataset.vreset) { st.vs = { k: "meno", d: 1, typ: "", bil: "" }; return render(); }
    var zs = e.target.closest && e.target.closest("[data-zsort]");
    if (zs) { var k = zs.dataset.zsort; st.zsort = st.zsort && st.zsort.k === k ? { k: k, d: -st.zsort.d } : { k: k, d: 1 }; return render(); }
    var po = e.target.closest && e.target.closest("[data-pon]");
    if (po) { st.tab = "volne"; st.sel = po.dataset.pon; st.dni = 0; return render(); }
    var zr = e.target.closest && e.target.closest("[data-zid]");
    if (zr) { st.zsel = zr.dataset.zid; return render(); }
    var za = e.target.closest && e.target.closest("[data-zakcia]");
    if (za) return ziadostModal(za.dataset.zakcia, st.zsel);
    if (e.target.dataset && e.target.dataset.dep) { var a = skryteDepa(), i = a.indexOf(e.target.dataset.dep); if (e.target.checked) { if (i >= 0) a.splice(i, 1); } else if (i < 0) a.push(e.target.dataset.dep); ulozSkryteDepa(a); return render(); }
    if (e.target.dataset && e.target.dataset.dettab) { st.detTab = e.target.dataset.dettab; return render(); }
    var t = e.target.closest("[data-tab],[data-skry],[data-sl],[data-akcia],[data-otvor]"); if (!t) return;
    if (t.dataset.tab) { st.tab = t.dataset.tab; return render(); }
    if (t.dataset.otvor) { st.sel = t.dataset.otvor; st.tab = "volne"; return render(); }
    if (t.dataset.skry) {
      var sl = t.dataset.skry, vid = B.stavSluzby(st.log, sl).viditelna;
      return udalost(sl, vid ? "skryta" : "zverejnena", kto()).then(render);
    }
    if (t.dataset.akcia) return poznamkaModal(t.dataset.akcia, t.dataset.rez);
    if (t.dataset.sl) { st.sel = t.dataset.sl; render(); }
  });

  function nacitaj() { return U.zoznam(ZB).then(function (l) { st.log = l; return U.zoznam(ZZ); }).then(function (l) { st.zlog = l; }); }
  nacitajSim();
  nacitaj()
    .then(function () { return zdroj === "data" ? (zDisku(true).then(function (ok) { return ok || zUlozenia(); })) : null; })
    .then(function () { zlozSluzby(); return zosuladit(); })
    .then(function () { nastavHru(); render(); });
  // skutočné dáta: kontrola Disku každých 10 minút a pri návrate do popredia (export sa robí raz za hodinu)
  if (zdroj === "data") {
    var posl = Date.now();
    var obnov = function () { if (Date.now() - posl < 600000) return; posl = Date.now(); obnovDat(true).then(nastavHru); };
    setInterval(obnov, 60000);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) obnov(); });
  }
})();
