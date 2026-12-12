// Kontrola odpočinku pre ponuku služieb z burzy (zákon 462/2007 Z. z., § 28 + týždenný odpočinok 24 + 11 h).
// Čistá logika bez DOM, všetko v CELÝCH MINÚTACH (bez posúvania okien):
//  - denný odpočinok medzi službami: >= 11 h v poriadku, 6–11 h skrátený (ukáže sa s upozornením), < 6 h nie
//  - týždenný (zákon 462/2007 § 2 ods. 6 a § 5 ods. 4: 24 h + denný 11 h = 35 h), kĺzavo od konca zmien (nie po kalendárnych týždňoch):
//    séria služieb (medzery medzi nimi < 35 h), v ktorej je ponúkaná služba, nesmie trvať dlhšie ako 6 × 24 h od jej začiatku
//    (= konca predošlého týždenného odpočinku) po jej koniec (= začiatok ďalšieho týždenného odpočinku >= 35 h). Po 6 dňoch teda musí nasledovať voľno 35 h.
// Čas mimo známych dát sa berie ako voľný.
(function (root) {
  var DEN_OK = 11 * 60, DEN_MIN = 6 * 60, PRACA_MAX = 12 * 60, TYD = 35 * 60, OKNO = 7 * 24 * 60, SERIA_MAX = 6 * 24 * 60;

  function abs(dateKey, min) {
    var p = String(dateKey).split("-").map(Number);
    return Date.UTC(p[0], p[1] - 1, p[2]) / 60000 + min;
  }
  function spoj(iv) {
    var a = iv.filter(function (x) { return x.do > x.od; }).sort(function (x, y) { return x.od - y.od; }), out = [];
    a.forEach(function (x) {
      var l = out[out.length - 1];
      if (l && x.od <= l.do) l.do = Math.max(l.do, x.do);
      else out.push({ od: x.od, do: x.do });
    });
    return out;
  }
  // Séria prác (medzery < 35 h), v ktorej leží kandidát k: B = zlúčená práca vrátane k (zoradená). Séria smie trvať najviac 6 × 24 h.
  function tyzdenOk(B, k) {
    var idx = -1;
    for (var i = 0; i < B.length; i++) if (B[i].od <= k.od && B[i].do >= k.do) { idx = i; break; }
    if (idx < 0) return true;
    var i0 = idx, i1 = idx;
    while (i0 > 0 && B[i0].od - B[i0 - 1].do < TYD) i0--;
    while (i1 < B.length - 1 && B[i1 + 1].od - B[i1].do < TYD) i1++;
    return B[i1].do - B[i0].od <= SERIA_MAX;
  }
  // prace: [{od,do}] v absolútnych minútach (už bez kandidáta); k: {od,do}
  function skontroluj(prace, k, bezVykonu) {
    var res = { ok: true, dovod: "", skrateny: null };
    var P = prace.filter(function (x) { return x.do > x.od; });
    // prekrytie s inou prácou
    if (P.some(function (x) { return x.od < k.do && x.do > k.od; })) return { ok: false, dovod: "prekrýva sa s inou službou", skrateny: null };
    // Práca v ten istý deň = jedna delená zmena (kandidát je jej ďalšia časť): odpočinok sa počíta pred celou zmenou a po nej
    var den = Math.floor(k.od / 1440);
    var rovnakyDen = P.filter(function (x) { return Math.floor(x.od / 1440) === den; });
    var zOd = k.od, zDo = k.do;
    rovnakyDen.forEach(function (x) { zOd = Math.min(zOd, x.od); zDo = Math.max(zDo, x.do); });
    res.delena = rovnakyDen.length > 0;
    // Denný výkon najviac 12 h (Zákonník práce § 87 ods. 4: pracovný čas v priebehu 24 hodín najviac 12 hodín):
    // súčet práce dňa nástupu vrátane delených častí; čas od–do, prestávky sa neodpočítavajú.
    // Čo leží v obálke pohotovosti (prekrývajúci sa čas) nie je samostatný výkon: počíta sa zjednotenie intervalov.
    var vykon = spoj(rovnakyDen.concat([k])).reduce(function (a, x) { return a + (x.do - x.od); }, 0);
    if (!bezVykonu && vykon > PRACA_MAX) return { ok: false, dovod: "viac ako 12 h práce za deň", skrateny: null };
    var pred = null, po = null;
    P.forEach(function (x) {
      if (Math.floor(x.od / 1440) === den) return;
      if (x.do <= zOd && (pred === null || x.do > pred)) pred = x.do;
      if (x.od >= zDo && (po === null || x.od < po)) po = x.od;
    });
    var restPred = pred === null ? Infinity : zOd - pred, restPo = po === null ? Infinity : po - zDo;
    var najmenej = Math.min(restPred, restPo);
    if (najmenej < DEN_MIN) return { ok: false, dovod: "odpočinok kratší ako 6 h", skrateny: null };
    if (najmenej < DEN_OK) res.skrateny = { pred: restPred, po: restPo, min: najmenej };
    // Limity skrátenia (§ 28 a § 5 ods. 3): skrátený odpočinok (6–11 h) najviac 3× v týždni a nie dva dni po sebe.
    // Skrátený odpočinok patrí do dňa nástupu, ktorý po ňom nasleduje. Náhrada skrátenia do konca nasledujúceho týždňa sa zatiaľ nekontroluje.
    if (res.skrateny) {
      var S = spoj(P.concat([{ od: k.od, do: k.do }])), dni = [];
      for (var q = 0; q + 1 < S.length; q++) {
        var med = S[q + 1].od - S[q].do;
        if (med >= DEN_MIN && med < DEN_OK) dni.push(Math.floor(S[q + 1].od / 1440));
      }
      var mojeD = [];
      if (restPred < DEN_OK) mojeD.push(Math.floor(zOd / 1440));
      if (restPo < DEN_OK) mojeD.push(Math.floor(po / 1440));
      for (var m = 0; m < mojeD.length; m++) {
        var dm = mojeD[m];
        var pocet = function (d) { return dni.filter(function (x) { return x === d; }).length; };
        if (pocet(dm - 1) > 0 || pocet(dm + 1) > 0) return { ok: false, dovod: "skrátený odpočinok dva dni po sebe", skrateny: null };
        for (var z = dm - 6; z <= dm; z++) {
          var c = dni.filter(function (x) { return x >= z && x <= z + 6; }).length;
          if (c > 3) return { ok: false, dovod: "viac ako 3 skrátené odpočinky v týždni", skrateny: null };
        }
      }
    }
    // týždenný odpočinok 35 h: séria služieb s kandidátom nesmie trvať viac ako 6 dní (dozadu aj dopredu od ponúkanej služby)
    var B = spoj(P.concat([{ od: k.od, do: k.do }]));
    if (!tyzdenOk(B, k)) return { ok: false, dovod: "po 6 dňoch by chýbal týždenný odpočinok 35 h", skrateny: null };
    return res;
  }

  // Práca vodiča z modelov (RAW.models[rid]) v absolútnych minútach
  var PRACA = ["SLUŽBA", "944", "STRIEDAČ", "POHOTOVOSŤ", "TRKR"];
  // Čas karty v minútach dňa: z od_min/do_min, inak z textu od/do (STRIEDAČ ich nemá); cez polnoc do += 1440
  function casKarty(k) {
    function hm(t) { var m = /^(\d{1,2}):(\d{2})/.exec(String(t == null ? "" : t)); return m ? (+m[1]) * 60 + (+m[2]) : null; }
    var a = k.od_min != null ? k.od_min : hm(k.od), b = k.do_min != null ? k.do_min : hm(k.do);
    if (a == null || b == null) return null;
    if (k.do_min == null) b = window.DpbCas.koniecPoPolnoci(a, b);
    return b > a ? { od: a, do: b } : null;
  }
  function praceVodica(models, rid) {
    var out = [];
    ((models && models[rid]) || []).forEach(function (den) {
      (den.karty || []).forEach(function (k) {
        if (PRACA.indexOf(k.vzor) < 0) return;
        var c = casKarty(k);
        if (c) out.push({ od: abs(den.datum, c.od), do: abs(den.datum, c.do) });
      });
    });
    return out;
  }
  // Dni, o ktorých vodič MÁ v dátach záznam (služba, voľno, neprítomnosť…): množina dateKey
  function znameDni(models, rid) {
    var out = {};
    ((models && models[rid]) || []).forEach(function (den) { if (den && den.datum) out[den.datum] = true; });
    return out;
  }
  function pridajDni(dateKey, n) {
    var p = String(dateKey).split("-").map(Number), d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n));
    return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0");
  }
  // Dni v okolí služby (±7 dní: všetky 7-dňové okná, ktoré ju obsahujú), o ktorých vodič nemá v dátach nič: odpočinok sa tam berie ako voľný, nedá sa overiť
  // znami = výstup znameDni; odDen = prvý deň, ktorý sa kontroluje (staršie dni sa nepočítajú, napr. dnešok)
  function neznameDni(znami, dateKey, odDen) {
    var out = [];
    for (var i = -7; i <= 7; i++) {
      var d = pridajDni(dateKey, i);
      if (odDen && d < odDen) continue;
      if (!znami[d]) out.push(d);
    }
    return out;
  }

  // Čo dovoľuje odpočinok (min. 6 h) v DEŇ bez práce: {nastupPo, ukoncenieDo} v minútach dňa, alebo null pri neznámom
  // (nastupPo = koniec poslednej práce pred dňom + 6 h; ukoncenieDo = nástup prvej práce po dni − 6 h)
  function okno(prace, dateKey) {
    var d0 = abs(dateKey, 0), d1 = d0 + 1440, pred = null, po = null;
    prace.forEach(function (x) {
      if (x.od < d0 && (pred === null || x.do > pred)) pred = x.do;
      if (x.od >= d1 && (po === null || x.od < po)) po = x.od;
    });
    var r = { nastupPo: null, ukoncenieDo: null };
    if (pred !== null && pred + DEN_MIN > d0) r.nastupPo = pred + DEN_MIN - d0;
    if (po !== null && po - DEN_MIN < d1) r.ukoncenieDo = po - DEN_MIN - d0;
    return r;
  }

  // Ako okno(), ale aj s týždenným odpočinkom 35 h a limitmi skrátenia (presne cez skontroluj).
  // Vráti {nastupPo, ukoncenieDo, plny, nemozne, poobedna:{od}|null, ranna:{do}|null}:
  //  plny = celý rozsah nastupPo–ukoncenieDo je v poriadku; inak je týždenný odpočinok obmedzením a platí
  //  poobedna.od (najskorší nástup, služba až do konca rozsahu) alebo ranna.do (najneskorší koniec, služba od začiatku rozsahu).
  // Prečo to nejde: "tyzden" = týždenné voľno po sérii dní (dniPred = počet dní služby tesne pred), inak "den" (málo voľna medzi službami)
  function priradDovod(prace, dateKey, d0, amin, bmax, res) {
    res.dovod = "den";
    if (bmax - amin >= 60) {
      var r = skontroluj(prace, { od: d0 + amin, do: d0 + amin + 60 }, true);
      if (!r.ok && /35 h/.test(r.dovod || "")) res.dovod = "tyzden";
    }
    if (res.dovod === "tyzden") {
      var n = 0, dm = d0;
      for (;;) {
        dm -= 1440;
        if (!prace.some(function (x) { return x.od >= dm && x.od < dm + 1440; })) break;
        n++; if (n > 14) break;
      }
      res.dniPred = n;
    }
  }
  function okno2(prace, dateKey) {
    var o = okno(prace, dateKey), d0 = abs(dateKey, 0);
    var amin = o.nastupPo != null ? Math.max(0, o.nastupPo) : 0;
    var bmax = o.ukoncenieDo != null ? Math.min(1440, o.ukoncenieDo) : 1440;
    var res = { nastupPo: o.nastupPo, ukoncenieDo: o.ukoncenieDo, plny: false, nemozne: false, poobedna: null, ranna: null };
    if (bmax - amin < 60) { res.nemozne = true; return res; }
    function ok(a, b) { return skontroluj(prace, { od: d0 + a, do: d0 + b }, true).ok; }
    if (ok(amin, bmax)) { res.plny = true; return res; }
    // podmienky nie sú vždy monotónne (týždenný odpočinok sa môže posunúť s koncom), preto sa skúša každá minúta
    for (var b1 = bmax; b1 >= amin + 60; b1--) if (ok(amin, b1)) { res.ranna = { do: b1 }; break; }
    for (var a1 = amin; a1 + 60 <= bmax; a1++) if (ok(a1, bmax)) { res.poobedna = { od: a1 }; break; }
    if (!res.ranna && !res.poobedna) {
      for (var a2 = amin; a2 + 60 <= bmax && !res.ina; a2 += 15)
        for (var b2 = a2 + 60; b2 <= bmax; b2 += 15) if (ok(a2, b2)) { res.ina = { od: a2, do: b2 }; break; }
      if (!res.ina) res.nemozne = true;
    }
    if (res.nemozne) priradDovod(prace, dateKey, d0, amin, bmax, res);
    return res;
  }

  root.DpbOdpocinok = { znameDni: znameDni, neznameDni: neznameDni, pridajDni: pridajDni, casKarty: casKarty, okno2: okno2, praceVodica: praceVodica, okno: okno, skontroluj: skontroluj, abs: abs, DEN_OK: DEN_OK, PRACA_MAX: PRACA_MAX, DEN_MIN: DEN_MIN, TYD: TYD, OKNO: OKNO };
})(typeof window !== "undefined" ? window : globalThis);
