/* Výcvik – „Prejdi si službu vopred“: čistá logika (bez DOM a bez načítavania súborov).
   Zo vstupných údajov (jazdy kurzu z grafikonu, obratiská s koľajou, prestávky a striedania z karty) zostaví
   zoznam krokov dňa služby: nástup, výjazd z depa, prvá zastávka, obratiská s koľajou, výhybky, všetky jazdy, striedanie, prestávka, príjazd do depa, koniec.
   Žiadne nové dáta: čo vo vstupe chýba (napr. koľaj), ten krok sa jednoducho vynechá – nikdy prázdny riadok ani chyba.
   Načítanie vstupu a okno sú v vycvik.js; tu je len výpočet, aby sa dal testovať v Node (tools/testy/vycvik.test.mjs).

   Vstup:
   {
     od: "H:MM", do: "H:MM",                       // nástup a koniec služby (z karty)
     jazdy: [{ z: [{ nazov, t }, ...] }],          // jazdy kurzu v rozsahu služby; t = sekundy od polnoci (môže byť > 86400)
     obratiska: [{ t | cas, nazov, kolaj, vyhybka, smer, cislo, hl }],   // výstup obratiskaKurzu: obratiská s koľajou aj výhybky
     prestavky: [{ prebera, odovzdava, zastavka, striedac }],
     striedania: [{ kurz, prebera, odovzdava, meno }]   // len pri striedačovi: úseky, ktoré preberá
   }
   Výstup: [{ t (sekundy), cas "H:MM", druh, miesto, veta }] zoradené podľa času. */
(function () {
  function sek(t) {
    if (t == null || t === "") return null;
    var q = String(t).trim().split(":");
    if (!/^\d+$/.test(q[0]) || (q.length > 1 && !/^\d+$/.test(q[1]))) return null;
    return (+q[0]) * 3600 + (+q[1] || 0) * 60 + (+q[2] || 0);
  }
  // čas cez polnoc: vždy cez jediné miesto – DpbCas (ak nie je načítaný, rovnaké pravidlo)
  function poCase(ref, t) {
    var C = (typeof window !== "undefined" && window.DpbCas) || (typeof globalThis !== "undefined" && globalThis.DpbCas);
    if (C && C.casPoCase) return C.casPoCase(ref, t, 86400);
    return t < ref ? t + 86400 : t;
  }
  function hm(s) {
    var m = Math.floor((s % 86400) / 60);
    return Math.floor(m / 60) + ":" + String(m % 60).padStart(2, "0");
  }
  var jeDepo = function (n) { return /^(Dp|Depo)[.\s]/i.test(String(n || "")); };
  function dlzka(min) {
    if (min < 60) return min + " min";
    return Math.floor(min / 60) + " h" + (min % 60 ? " " + (min % 60) + " min" : "");
  }

  function zostav(v) {
    v = v || {};
    var out = [];
    var odS = sek(v.od), doS = sek(v.do);
    if (odS == null) return out;
    if (doS != null) doS = poCase(odS, doS);
    // polia = samostatné údaje kroku (koľaj, číslo a smer výhybky, časy prestávky…); veta sa skladá z nich, nikdy sa nerozoberá späť
    function pridaj(t, druh, miesto, veta, polia) {
      if (t == null || isNaN(t) || !veta) return;
      var k = { t: t, cas: hm(t), druh: druh, miesto: miesto || "", veta: veta };
      if (polia) Object.keys(polia).forEach(function (n) { k[n] = polia[n]; });
      out.push(k);
    }
    function relat(t) { return t == null ? null : poCase(odS, t); }   // čas po nástupe, aj cez polnoc

    // jazdy zoradené podľa prvého času
    var jazdy = (v.jazdy || []).filter(function (j) { return j && j.z && j.z.length > 1 && j.z[0].t != null; })
      .map(function (j) { return { z: j.z, t0: relat(j.z[0].t) }; })
      .sort(function (a, b) { return a.t0 - b.t0; });
    var prva = jazdy[0] || null;
    var vyjazd = !!(prva && prva.z.length <= 2 && jeDepo(prva.z[0].nazov));
    var posl = jazdy.length ? jazdy[jazdy.length - 1] : null;
    var prijazd = !!(posl && posl.z.length <= 2 && jeDepo(posl.z[posl.z.length - 1].nazov));

    pridaj(odS, "nastup", "", "Nástup služby o " + hm(odS) + ".");
    if (vyjazd) pridaj(prva.t0, "vyjazd", prva.z[0].nazov, "Výjazd z depa (" + prva.z[0].nazov + ") o " + hm(prva.t0) + ".");
    // všetky jazdy služby (okrem výjazdu a príjazdu z depa, tie majú vlastné kroky); prvá jazda s cestujúcimi je „prvý odchod“
    var prvaJ = jazdy.filter(function (j) { return !(j.z.length <= 2 && (jeDepo(j.z[0].nazov) || jeDepo(j.z[j.z.length - 1].nazov))); })[0];
    jazdy.forEach(function (j) {
      var za = j.z[0], ko = j.z[j.z.length - 1];
      if (j.z.length <= 2 && (jeDepo(za.nazov) || jeDepo(ko.nazov))) return;
      var tk = ko.t != null ? relat(ko.t) : null;
      var kam = " → " + ko.nazov + (tk != null ? ", príchod " + hm(tk) : "") + " (" + (j.z.length - 1) + " " + (j.z.length - 1 === 1 ? "úsek" : j.z.length - 1 < 5 ? "úseky" : "úsekov") + ")";
      if (j === prvaJ) pridaj(j.t0, "prva", za.nazov, "Prvý odchod zo zastávky " + za.nazov + " o " + hm(j.t0) + kam + ".");
      else pridaj(j.t0, "jazda", za.nazov, "Jazda zo zastávky " + za.nazov + " o " + hm(j.t0) + kam + ".");
    });

    // obratiská (len s koľajou) a výhybky (smer); bez údaju sa krok vynechá
    (v.obratiska || []).forEach(function (o) {
      if (!o || !o.nazov) return;
      var t = o.t != null ? relat(o.t) : relat(sek(o.cas));
      if (t == null || isNaN(t)) return;
      if (o.vyhybka) {
        var ci = String(o.cislo || "").trim(), sm = String(o.smer || "").trim(), op = String(o.hl || "").trim();
        pridaj(t, "vyhybka", o.nazov, "Výhybka" + (ci ? " č. " + ci : "") + " pri zastávke " + o.nazov + " o " + hm(t) + (sm ? " – smer: " + sm : "") + (op && !sm ? " (" + op + ")" : "") + ".", { cislo: ci, smer: sm, popis: op });
        return;
      }
      if (!String(o.kolaj || "").trim()) return;
      pridaj(t, "obratisko", o.nazov, "Obratisko " + o.nazov + ", príchod o " + hm(t) + " – koľaj: " + String(o.kolaj).trim() + ".", { kolaj: String(o.kolaj).trim() });
    });

    // prestávky (v rozsahu služby) – kde, ako dlho a kto ťa strieda
    (v.prestavky || []).forEach(function (p) {
      var a = sek(p && p.prebera), b = sek(p && p.odovzdava);
      if (a == null || b == null) return;
      a = relat(a); b = poCase(a, b);
      if (doS != null && (a < odS || a > doS)) return;
      var min = Math.round((b - a) / 60);
      var kde = String(p.zastavka || "").trim();
      var kto = String(p.striedac || "").trim();
      // po prestávke preberáš vozidlo späť (striedač ti ho vracia)
      pridaj(b, "po_prestavke", kde, "Preberáš vozidlo po prestávke o " + hm(b) + (kde ? " na zastávke " + kde : "") + ".", { striedac: kto });
      pridaj(a, "prestavka", kde, "Prestávka " + (kde ? "na zastávke " + kde + " " : "") + hm(a) + "–" + hm(b) + " (" + dlzka(min) + ")." + (kto ? " Striedač: " + kto + "." : ""), { od: hm(a), do: hm(b), dlzka: dlzka(min), striedac: kto });
    });

    // začiatok služby: preberáš vozidlo od kolegu; koniec: odovzdávaš ho ďalšiemu (miesto z karty, inak z grafikonu)
    var prvaZ = prva && prva.z[0] && prva.z[0].nazov, poslZ = posl && posl.z.length && posl.z[posl.z.length - 1].nazov;
    if (v.pred && v.pred.meno) {
      var mp = String(v.pred.miesto || prvaZ || "").trim();
      pridaj(odS, "prevzatie_voz", mp, "Preberáš vozidlo od " + v.pred.meno + (mp ? " na zastávke " + mp : "") + " o " + hm(odS) + ".", { meno: v.pred.meno });
    }
    if (v.nasl && v.nasl.meno && doS != null) {
      var mn = String(v.nasl.miesto || poslZ || "").trim();
      pridaj(doS, "odovzdanie_voz", mn, "Odovzdávaš vozidlo " + v.nasl.meno + (mn ? " na zastávke " + mn : "") + " o " + hm(doS) + ".", { meno: v.nasl.meno });
    }

    // striedačova služba: každé prevzatie a odovzdanie kurzu
    (v.striedania || []).forEach(function (s) {
      var a = sek(s && s.prebera), b = sek(s && s.odovzdava);
      if (a == null || !s.kurz) return;
      a = relat(a);
      pridaj(a, "striedanie", s.kurz, "Preberáš kurz " + s.kurz + " o " + hm(a) + "." );
      if (b != null) { b = poCase(a, b); pridaj(b, "odovzdanie", s.kurz, "Odovzdávaš kurz " + s.kurz + " o " + hm(b) + "." + (s.meno ? " Preberá " + s.meno + "." : "")); }
    });

    if (prijazd) pridaj(posl.z[posl.z.length - 1].t != null ? relat(posl.z[posl.z.length - 1].t) : null, "prijazd", posl.z[posl.z.length - 1].nazov, "Príjazd do depa (" + posl.z[posl.z.length - 1].nazov + ").");
    if (doS != null) pridaj(doS, "koniec", "", "Koniec služby o " + hm(doS) + ".");

    // poradie podľa času; pri rovnakom čase drží poradie vzniku (nástup pred výjazdom a pod.)
    return out.map(function (x, i) { x.i = i; return x; })
      .sort(function (a, b) { return a.t - b.t || a.i - b.i; })
      .map(function (x) { delete x.i; return x; });
  }

  // Text riadkov itinerára: skladá sa len z údajov kroku (koľaj, číslo, smer, časy), nie z vety – zmena formulácie vety ho nezmení.
  // Výstup { hlavny, pod }; prázdny hlavny = krok sa nezobrazí.
  function itText(x) {
    x = x || {};
    var d = x.druh === "odovzdanie" ? "striedanie" : x.druh;
    if (d === "obratisko") {
      var k = String(x.kolaj || "").trim();
      return { hlavny: "Obratisko" + (k ? " · " + (/koľaj/i.test(k) ? k : "koľaj " + k) : ""), pod: "" };
    }
    if (d === "vyhybka") {
      var ci = String(x.cislo || "").trim(), sm = String(x.smer || "").trim(), op = String(x.popis || "").trim(), mi = String(x.miesto || "").trim();
      if (ci && sm) return { hlavny: "Výhybka " + ci + " → " + sm, pod: "" };
      // údaje chýbajú (bez čísla alebo smeru): ukáže sa aspoň to, čo grafikon o výhybke vie
      return { hlavny: "Výhybka" + (ci ? " č. " + ci : "") + (mi ? " pri zastávke " + mi : "") + (sm ? " – smer: " + sm : "") + (op && !sm ? " (" + op + ")" : ""), pod: "" };
    }
    if (d === "prestavka") {
      var kto = String(x.striedac || "").trim();
      return { hlavny: "Prestávka" + (x.miesto ? " · " + x.miesto : ""), pod: x.od && x.do ? x.od + "–" + x.do + (x.dlzka ? " (" + x.dlzka + ")." : "") + (kto ? " Striedač: " + kto + "." : "") : "" };
    }
    var mi2 = String(x.miesto || "").trim(), me = String(x.meno || "").trim();
    if (d === "prevzatie_voz") return { hlavny: "Preberáš vozidlo" + (mi2 ? " · " + mi2 : ""), pod: me ? "Striedaš: " + me : "" };
    if (d === "odovzdanie_voz") return { hlavny: "Odovzdávaš vozidlo" + (mi2 ? " · " + mi2 : ""), pod: me ? "Strieda ťa: " + me : "" };
    if (d === "po_prestavke") { var st = String(x.striedac || "").trim(); return { hlavny: "Preberáš vozidlo po prestávke" + (mi2 ? " · " + mi2 : ""), pod: st ? "Odovzdá ti ho: " + st : "" }; }
    return { hlavny: String(x.veta || ""), pod: "" };
  }

  var API = { zostav: zostav, itText: itText, _hm: hm, _sek: sek };
  if (typeof window !== "undefined") window.DpbVycvikKroky = API;
  else if (typeof globalThis !== "undefined") globalThis.DpbVycvikKroky = API;
  if (typeof module !== "undefined" && module.exports) module.exports = API;
})();
