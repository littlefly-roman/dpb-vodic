/* Výhybky: parsovanie popisu "posledná zastávka; vetva A/vetva B" a určenie vetvy z trasy jazdy.
   Použité v appke aj v simulácii (tools/vyhybky-sim.js). */
(function (root) {
  // tvoje názvy -> názvy v grafikone
  var ALIAS = { "kalovske udolie": "kralovske udolie", "urad vlady": "urad vlady sr" };
  function norm(s) {
    var n = norm0(s); return ALIAS[n] || n;
  }
  function norm0(s) {
    return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
      .replace(/[.]/g, " ").replace(/\s+/g, " ").trim();
  }
  // "Dp. Krasňany; Depo Krasňany/Stn. Vinohrady" -> {zast, vetvy:[{text,cielNorm}], obratisko}
  function parsuj(v) {
    var p = String(v.popis || ""), dojazd = /^dojazd\s+/i.test(p);   // "dojazd ..." = výhybka platí aj pre dojazd do vozovne (jazda bez medzizastávky)
    if (dojazd) p = p.replace(/^dojazd\s+/i, "");
    var i = p.indexOf(";");
    if (i < 0) return null;
    var zast = p.slice(0, i).trim(), zv = p.slice(i + 1).trim();
    var kusy = zv.indexOf("/") >= 0 ? zv.split("/") : zv.split(",");
    var vetvy = kusy.map(function (t) {
      t = t.trim(); var k = /^obratisko\s/i.test(t), q = t.replace(/^obratisko\s+/i, "").split(">"), ciel = q[q.length - 1];
      // k = vetva "obratisko X": jazda tu končí
      var cn = norm(ciel), cv = /^centrum\s*\(/.test(cn) ? (/snp/.test(cn) ? 0 : 1) : -1;   // Centrum(nám. SNP) / Centrum(Kamenné nám.)
      return { text: t, ciel: cv >= 0 ? "centrum" : cn, via: q.length > 1 ? norm(q[0]) : "", k: k, cv: cv };
    }).filter(function (b) { return b.text; });
    var ob = /ko[ľl]aj/i.test(p);   // výber koľaje rieši okno obratiska
    var zn = norm(zast.replace(/^obratisko\s+/i, "")), zcv = /^centrum\s*\(/.test(zn) ? (/snp/.test(zn) ? 0 : 1) : -1;
    return { dojazd: dojazd, zast: zast, zastN: zcv >= 0 ? "centrum" : zn, zastCv: zcv, vetvy: vetvy, obratisko: ob, lat: v.lat, lon: v.lon, popis: p };
  }
  // miestne názvy (ulica), nie zastávky. Vetva "Štúrova" platí len ak jazda pokračuje na Jesenského / Šafárikovo nám. / Nám. Ľ. Štúra
  var LOKALNE = { "sturova": { "jesenskeho": 1, "safarikovo nam": 1, "nam l stura": 1 }, "florianske nam": { "stu": 1 } };
  // Výhybka 56 (Krížna): obe vetvy idú cez Trnavské mýto, líšia sa zastávkou hneď za ním: Česká = smer Vajnorská, Saleziáni = smer Ružinov
  var NASLEDUJE = { "trnavske myto>vajnorska": { "ceska": 1 }, "trnavske myto>ruzinov": { "saleziani": 1 } };
  // Neobsluhovaná "posledná zastávka" s miestnym názvom: výhybka platí len po týchto zastávkach (podľa Romana)
  function povolenePred(sw) {
    if (sw.zastN === "krasnany") return { "stn vinohrady": 1 };
    if (sw.zastN === "florianske nam") return { "blumental": 1 };   // miestny názov pri Blumentáli (smer STU)   // miestny názov za Stn. Vinohrady (Krasňany)
    if (sw.zastN !== "sturova") return null;
    return sw.vetvy.every(function (b) { return b.ciel === "centrum"; }) ? { "safarikovo nam": 1, "jesenskeho": 1 } : { "centrum": 1 };
  }
  // Zastávky, cez ktoré sa pri danom prechode prechádza bez zastavenia a v grafikone nie sú (podľa Romana)
  var VIRTUALNE = { "017301>008001": ["045501"], "008002>017302": ["045502"],   // Krížna → Blumentál a späť: prechádza sa cez Vazovovú
    "015602>091002": ["046501"] };   // dojazd Komisárky → Dp Krasňany: prechádza sa popri zastávke Depo Krasňany (46501) a výhybka za ňou ide na Dp Krasňany
  function vloz(kody) {
    var o = [];
    kody.forEach(function (k, i) {
      o.push(k);
      var v = i + 1 < kody.length && VIRTUALNE[k + ">" + kody[i + 1]];
      if (v) v.forEach(function (x) { o.push(x); });
    });
    return o;
  }
  var CENTRUM_KOD = { "013903": 0, "013904": 0, "013901": 1, "013902": 1 };   // 0 = nám. SNP, 1 = Kamenné nám. (podľa kódu zastávky)
  var CENTRUM = [{ lat: 48.1448, lon: 17.1124 }, { lat: 48.1449, lon: 17.1130 }];   // 0 = nám. SNP, 1 = Kamenné nám.
  // Body 41 a 42 na hlavnej trati pri Stn. Vinohrady. Jazdy idú vždy cez Stn. Vinohrady (052202) ďalej na Dp./Depo Krasňany, preto je
  // v oboch bodoch "rovno". Jazda končiaca na Stn. Vinohrady (obratisko) sa tu nerieši; koľaje obratísk ostávajú v okne obratiska.
  function zhodaKolaj(sw, trasa) {
    var tn = trasa.map(norm), L = tn.length - 1, v = tn.indexOf("stn vinohrady");
    if (v < 0 || v === L) return null;
    if (sw.zastN === "nam biely kriz") {
      var b = tn.indexOf("nam biely kriz");
      if (b < 0 || v !== b + 1) return null;
      return { i: b, j: v, vetva: "Stn. Vinohrady (rovno)", nepriamy: false };
    }
    if (sw.zastN === "stn vinohrady") {
      // bod 42 platí len smerom na sever: príjazd od Nám. Biely kríž, alebo jazda začínajúca na Stn. Vinohrady smer Krasňany/depo
      var odSevera = v > 0 ? tn[v - 1] === "nam biely kriz" : (tn[1] === "depo krasnany" || tn[1] === "dp krasnany");
      if (!odSevera) return null;
      return { i: v, j: v + 1, vetva: "Krasňany (rovno)", nepriamy: false };
    }
    return null;
  }
  // trasa = pole názvov zastávok jazdy, znam = množina známych názvov zastávok, polohy[j] = {lat,lon} zastávky j
  // Ak "posledná zastávka" výhybky nie je v jazde (prechádza sa bez zastavenia), ako zastávka pred výhybkou sa berie zastávka
  // pred prvou zhodnou zastávkou vetvy (nepriamy = true).
  function zhoda(sw, trasa, znam, polohy) {
    if (sw.obratisko) return zhodaKolaj(sw, trasa) || { chyba: "obratisko/koľaje" };
    // Výhybka č. 708 pri Depo Krasňany: pri dojazde Komisárky > Dp Krasňany (po obratisku) smer Dp. Krasňany; pri bežnej jazde sa vetva určí podľa ďalšej zastávky (Stn. Vinohrady)
    if (sw.dojazd) {
      var tk = trasa.map(norm);
      if (tk.length === 2 && tk[0] === "komisarky" && tk[1] === "dp krasnany") {
        var vk = sw.vetvy.filter(function (b) { return b.ciel === "dp krasnany"; })[0];
        if (vk) return { i: 0, j: 1, vetva: vk.text, nepriamy: false };
      }
    }
    // Dojazd do vozovne (Stn. Nové Mesto > Dp Trnávka) ide aj cez výhybku pri Magnetovej do Depo Jurajov dvor (nie je medzizastávka)
    if (sw.zastN === "magnetova") {
      var td = trasa.map(norm);
      if (td.length === 2 && td[0] === "stn nove mesto" && td[1] === "dp trnavka") {
        var vd = sw.vetvy.filter(function (b) { return b.ciel === "depo jurajov dvor"; })[0];
        if (vd) return { i: 0, j: 1, vetva: vd.text, nepriamy: false };
      }
    }
    // Dojazd do vozovne Zlaté piesky > Dp Trnávka (po obratisku): ide cez výhybku pri Jurajovom dvore do Depo Jurajov dvor
    if (sw.zastN === "jurajov dvor") {
      var tj = trasa.map(norm);
      if (tj.length === 2 && tj[0] === "zlate piesky" && tj[1] === "dp trnavka") {
        var vj = sw.vetvy.filter(function (b) { return b.ciel === "depo jurajov dvor"; })[0];
        if (vj) return { i: 0, j: 1, vetva: vj.text, nepriamy: false };
      }
    }
    // Výhybka pri Stn. Nové Mesto (Kuchajda / Odborárska): pri dojazde do vozovne (Stn. Nové Mesto > Dp Trnávka, bez medzizastávky) ide cez Odborárska; pri bežnej jazde sa vetva určí podľa ďalšej zastávky (Kuchajda)
    if (sw.zastN === "stn nove mesto" && sw.vetvy.length === 2) {
      var tz = trasa.map(norm);
      if (tz.length === 2 && tz[0] === "stn nove mesto" && tz[1] === "dp trnavka") {
        var vo = sw.vetvy.filter(function (b) { return b.ciel === "odborarska"; })[0];
        if (vo) return { i: 0, j: 1, vetva: vo.text, nepriamy: false };
      }
    }
    if (sw.vetvy.length < 2) return { chyba: "menej ako 2 vetvy" };
    var tn = trasa.map(norm), L = tn.length - 1, i = -1;
    function varCentrum(j) {
      var pp = polohy && polohy[j]; if (!pp) return -1;
      if (pp.kod && CENTRUM_KOD[pp.kod] != null) return CENTRUM_KOD[pp.kod];
      return dm(pp.lat, pp.lon, CENTRUM[0].lat, CENTRUM[0].lon) <= dm(pp.lat, pp.lon, CENTRUM[1].lat, CENTRUM[1].lon) ? 0 : 1;
    }
    for (var q = 0; q < tn.length; q++) if (tn[q] === sw.zastN && (sw.zastCv < 0 || varCentrum(q) === sw.zastCv)) { i = q; break; }
    var nepriamy = i < 0, pov0 = nepriamy ? povolenePred(sw) : null;
    if (pov0) {   // miestny názov: zastávka pred výhybkou je tá z povolených, ktorú jazda obsahuje
      for (var q0 = 0; q0 < L; q0++) if (pov0[tn[q0]]) { i = q0; break; }
      if (i < 0) return { chyba: "zastávka nie je v trase" };
    }
    if (nepriamy && !pov0 && znam && znam[sw.zastN]) return { chyba: "zastávka v jazde nie je (je to existujúca zastávka, ktorá sa nezastavuje)" };
    var res = null;
    function hit(b, d, j) {
      if (!b[d] || b[d] !== tn[j]) return false;
      if (b.cv >= 0 && varCentrum(j) !== b.cv) return false;
      if (b.k) return j === L;
      return j < L || !sw.vetvy.some(function (o) { return o.k && o.ciel === b.ciel; });
    }
    outer: for (var d = 0; d < 2; d++) {
      var dr = d ? "via" : "ciel";
      for (var j = i + 1; j < tn.length; j++) {
        var h = sw.vetvy.filter(function (b) { return hit(b, dr, j); });
        if (!h.length) continue;
        if (h.length > 1) {   // vetvy s rovnakým "via": rozhodne zastávka za ním (NASLEDUJE)
          var nz = h.filter(function (b) { var n = NASLEDUJE[b.via + ">" + b.ciel]; return n && n[tn[j + 1]]; });
          if (nz.length === 1) h = nz;
        }
        if (h.length > 1 && znam) {
          var iny = h.filter(function (b) { return !znam[b.ciel]; });
          if (iny.length === 1) h = iny;
        }
        if (h.length === 1) { res = { i: (nepriamy && !pov0) ? j - 1 : i, j: j, vetva: h[0].text, nepriamy: nepriamy }; break outer; }
      }
    }
    if (!res && !nepriamy && i < L) {
      var lok = sw.vetvy.filter(function (b) { return LOKALNE[b.ciel]; });
      var ine = sw.vetvy.filter(function (b) { return !LOKALNE[b.ciel]; });
      var nasl = tn[i + 1];
      if (lok.length === 1 && LOKALNE[lok[0].ciel][nasl] && !ine.some(function (b) { return b.ciel === nasl || b.via === nasl; })) res = { i: i, j: i + 1, vetva: lok[0].text, nepriamy: false };
    }
    if (!res) return { chyba: nepriamy ? "zastávka nie je v trase" : "žiadna vetva nesedí s ďalšími zastávkami" };
    if (res.i < 0) return { chyba: "nie je zastávka pred výhybkou" };
    if (!nepriamy && res.i < L && polohy && polohy[res.i] && polohy[res.i + 1]) {   // výhybka musí ležať ZA zastávkou v smere jazdy
      var S0 = polohy[res.i], N0 = polohy[res.i + 1], ky = 111000, kx = 111000 * Math.cos(S0.lat * Math.PI / 180);
      var dot = ((N0.lat - S0.lat) * ky) * ((sw.lat - S0.lat) * ky) + ((N0.lon - S0.lon) * kx) * ((sw.lon - S0.lon) * kx);
      if (dot <= 0) return { chyba: "výhybka leží pred zastávkou (opačný smer)" };
    }
    if (nepriamy) {
      var pov = povolenePred(sw);
      if (!pov || !pov[tn[res.i]]) return { chyba: "neobsluhovaná zastávka: nie je určené, po ktorej zastávke platí" };
    }
    if (nepriamy) {   // neobsluhovaná zastávka: výhybka musí ležať na úseku medzi zastávkou pred ňou a zastávkou za ňou
      var A = polohy && polohy[res.i], B = polohy && polohy[pov0 ? res.i + 1 : res.j];
      if (!A || !B) return { chyba: "chýba poloha zastávok" };
      var cez = dm(A.lat, A.lon, sw.lat, sw.lon) + dm(sw.lat, sw.lon, B.lat, B.lon), priamo = dm(A.lat, A.lon, B.lat, B.lon);
      if (cez > priamo * 1.5 + 80) return { chyba: "výhybka neleží medzi zastávkami" };
    }
    return res;
  }
  // Krok stavu polohy (jedno GPS meranie). st = {videl, odisiel}; vráti true, keď sa má okno ukázať.
  var R_ZAST = 30, R_VYH = 100;
  function dm(a, b, c, d) {
    var p = Math.PI / 180, x = (d - b) * p * Math.cos((a + c) / 2 * p), y = (c - a) * p;
    return 6371000 * Math.hypot(x, y);
  }
  function krok(st, zast, sw, lat, lon) {
    var dz = dm(lat, lon, zast.lat, zast.lon);
    // správny smer jazdy: električka prešla zastávkou pred výhybkou, alebo zastávkou ešte pred ňou (ak je výhybka tesne za zastávkou)
    if (zast.p1 && dm(lat, lon, zast.p1.lat, zast.p1.lon) <= R_ZAST) st.videl = 1;
    if (dz <= R_ZAST) st.videl = 1;                            // pri zastávke pred výhybkou (správny smer jazdy)
    if (!st.videl) return false;
    var d = dm(lat, lon, sw.lat, sw.lon), blizi = st.d == null || d <= st.d + 3; st.d = d;
    return d <= R_VYH && blizi;                                // odišla zo zastávky, približuje sa a je 100 m pred výhybkou
  }
  var R_PO = 30;
  // Smer výhybky v oknách a itinerári: vlastné názvy (kľúč = normalizovaný text z popisu) a jednotné medzery
  // (pred „(“ je medzera, okolo „>“ sú medzery), aby text nebol nalepený na seba. Platí pre všetky smery, aj budúce.
  var SMER_TEXT = {
    "nam l stura>safarikovo": "Šafárikovo nám.", "nam l stura>most snp": "Most SNP",
    "centrum(nam snp)": "Centrum (Nám. SNP)"
  };
  // Jednotný zápis názvov: "nám." vždy s bodkou, medzera po bodke (Stn. Vinohrady, Dp. Krasňany), medzery okolo ">" a pred zátvorkou
  function medzery(s) {
    return String(s || "")
      .replace(/(^|[\s(>])([Nn])ám(?=$|[\s>)\/,])/g, "$1$2ám.")
      .replace(/(^|\s)Dp(?=\s)/g, "$1Dp.")
      .replace(/\.(?=[^\s\d.)>,;\/])/g, ". ")
      .replace(/\(nám\. SNP\)/g, "(Nám. SNP)").replace(/Račianske Mýto/g, "Račianske mýto").replace(/Trnavské Mýto/g, "Trnavské mýto").replace(/Chatám Sófer/g, "Chatam Sófer").replace(/Jurajov Dvor/g, "Jurajov dvor")
      .replace(/\s*>\s*/g, " > ").replace(/(\S)\(/g, "$1 (").replace(/\s+/g, " ").trim();
  }
  function nazovText(v) { return medzery(v); }
  // smer "Depo Krasňany" sa ukazuje ako "Rača" (podľa Romana: vodič ide smerom na Rača, aj keď ďalšia zastávka je Depo Krasňany)
  function smerText(v) {
    var t = medzery(String(SMER_TEXT[norm(v)] || v).replace(/^obratisko\s+/i, ""));
    return t.split(" > ").map(function (c) { return norm(c) === "depo krasnany" ? "Rača" : c; }).join(" > ");
  }
  // záznam zmizne, keď je električka ≥30 m za výhybkou (najprv sa jej priblížila, potom sa vzďaľuje)
  function prejdena(st, sw, lat, lon) {
    var d = dm(lat, lon, sw.lat, sw.lon);
    if (st.min == null || d < st.min) st.min = d;
    return st.min <= R_VYH && d >= R_PO && d > st.min + 3;
  }
  root.VYHYBKY_MODEL = { smerText: smerText, nazovText: nazovText, prejdena: prejdena, R_PO: R_PO, vloz: vloz, norm: norm, parsuj: parsuj, zhoda: zhoda, krok: krok, dm: dm, R_VYH: R_VYH, R_ZAST: R_ZAST };
  if (typeof module !== "undefined") module.exports = root.VYHYBKY_MODEL;
})(typeof window !== "undefined" ? window : globalThis);
