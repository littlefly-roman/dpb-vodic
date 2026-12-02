/* Správa Burzy pre výpravcu: denník udalostí + z neho odvodený stav (čisté funkcie, bez DOM).
   Princíp: ukladá sa len DENNÍK (pridať, nikdy nemeniť ani mazať) – kto, čo a kedy so službou urobil.
   Stav služby (viditeľná/skrytá, čaká na schválenie, vybavená) sa z denníka vždy vypočíta.
   Rovnaký tvar záznamu pôjde neskôr na server, appka sa nezmení – zmení sa len úložisko (js/core/uloziste.js).

   Záznam: { id, sluzba, typ, kto:{cislo,meno,rola}, cas (ms), detail:{...} }
   typ: pridana | zverejnena | skryta | odobrata | rezervovana | v_rieseni | schvalena | zamietnuta | zrusena_vodicom | rezervacia_zanikla | odstranena_z_dat
        | zakaz_skryvania | povolenie_skryvania  (sluzba = "*", zapisuje len nadriadený)
   rola: "operator" | "nadriadeny" | "system" | "vodic" */
(function (root) {
  "use strict";

  var AKTIVNE = { odoslana: 1, v_rieseni: 1 };
  var TYP_STAV_REZ = { rezervovana: "odoslana", v_rieseni: "v_rieseni", schvalena: "schvalena", zamietnuta: "zamietnuta", zrusena_vodicom: "zrusena", rezervacia_zanikla: "zanikla" };
  var TEXT = {
    pridana: "Pridaná voľná služba",
    zverejnena: "Zverejnená v Burze",
    skryta: "Skrytá z Burzy",
    odobrata: "Odobratá z Burzy (obsadená inou cestou)",
    rezervacia_zanikla: "Rezervácia zanikla (služba obsadená inou cestou)",
    rezervovana: "Rezervovaná vodičom",
    v_rieseni: "Rezervácia v riešení",
    schvalena: "Rezervácia schválená",
    zamietnuta: "Rezervácia zamietnutá",
    zrusena_vodicom: "Rezerváciu zrušil vodič",
    odstranena_z_dat: "Zmizla z dát dispečingu",
    zakaz_skryvania: "Operátorovi zakázané skrývanie",
    povolenie_skryvania: "Operátorovi povolené skrývanie",
  };

  function jeNadriadeny(u) { return !!u && u.rola === "nadriadeny"; }
  function jeVyprava(u) { return !!u && (u.rola === "operator" || u.rola === "nadriadeny"); }

  /* Skrývanie môže nadriadený vždy; operátor, kým mu to nadriadený nezakázal (posledná udalosť zakaz/povolenie rozhoduje). */
  function skryvanieZakazane(log) {
    var z = false;
    log.slice().sort(function (a, b) { return a.cas - b.cas || String(a.id).localeCompare(String(b.id)); }).forEach(function (e) {
      if (e.typ === "zakaz_skryvania") z = true;
      else if (e.typ === "povolenie_skryvania") z = false;
    });
    return z;
  }
  function smie(typ, pouzivatel, log) {
    if (typ === "zverejnena" || typ === "skryta") return jeNadriadeny(pouzivatel) || (jeVyprava(pouzivatel) && !skryvanieZakazane(log));
    if (typ === "v_rieseni" || typ === "schvalena" || typ === "zamietnuta" || typ === "odobrata" || typ === "rezervacia_zanikla") return jeVyprava(pouzivatel) || (typ === "rezervacia_zanikla" && !!pouzivatel && pouzivatel.rola === "system");
    if (typ === "zakaz_skryvania" || typ === "povolenie_skryvania") return jeNadriadeny(pouzivatel);
    if (typ === "rezervovana" || typ === "zrusena_vodicom") return !!pouzivatel; // vodič
    if (typ === "pridana" || typ === "odstranena_z_dat") return !!pouzivatel && pouzivatel.rola === "system";
    return false;
  }

  var _n = 0;
  function noveId() { return "u" + Date.now().toString(36) + "-" + (++_n).toString(36); }

  /* Vytvorí záznam (nezapisuje). Vráti { ok, zaznam } alebo { ok:false, dovod }. */
  function vytvor(log, sluzba, typ, pouzivatel, detail, cas) {
    if (!TEXT[typ]) return { ok: false, dovod: "Neznámy typ udalosti" };
    if (!smie(typ, pouzivatel, log)) {
      return { ok: false, dovod: (typ === "skryta" || typ === "zverejnena") && jeVyprava(pouzivatel) ? "Skrývanie ti nadriadený zakázal" : "Nemáš na to právo" };
    }
    if (typ === "schvalena" || typ === "zamietnuta" || typ === "v_rieseni" || typ === "rezervacia_zanikla") {
      var rez = detail && detail.rez;
      var s = stavRezervacii(log, sluzba);
      if (!rez || !s[rez]) return { ok: false, dovod: "Rezervácia neexistuje" };
      if (!AKTIVNE[s[rez].stav]) return { ok: false, dovod: "Rezervácia je už vybavená" };
      if (typ === "schvalena" && Object.keys(s).some(function (k) { return s[k].stav === "schvalena"; })) return { ok: false, dovod: "Služba je už schválená inému vodičovi" };
    }
    var kto = { cislo: pouzivatel.cislo || "", meno: pouzivatel.meno || "", rola: pouzivatel.rola };
    return { ok: true, zaznam: { id: noveId(), sluzba: sluzba, typ: typ, kto: kto, cas: cas || Date.now(), detail: detail || {} } };
  }

  function poradi(log) { return log.slice().sort(function (a, b) { return a.cas - b.cas || String(a.id).localeCompare(String(b.id)); }); }

  /* rezervácie jednej služby: { rezId: { stav, vodic, cas, caka_od } } */
  function stavRezervacii(log, sluzba) {
    var m = {};
    poradi(log).forEach(function (e) {
      if (e.sluzba !== sluzba || !TYP_STAV_REZ[e.typ]) return;
      var rez = e.detail && e.detail.rez; if (!rez) return;
      if (e.typ === "rezervovana") m[rez] = { stav: "odoslana", vodic: e.kto.cislo, vodicMeno: e.kto.meno, cas: e.cas };
      else if (m[rez]) m[rez].stav = TYP_STAV_REZ[e.typ];
    });
    return m;
  }

  /* Odvodený stav služby: viditelna (bool), stav: "volna" | "caka" | "vybavena", rezervacie[] (aktívne, podľa času), historia[] */
  function stavSluzby(log, sluzba) {
    var viditelna = true, zmiznuta = false, odobrata = false;
    poradi(log).forEach(function (e) {
      if (e.sluzba !== sluzba) return;
      if (e.typ === "skryta") viditelna = false;
      else if (e.typ === "zverejnena") { viditelna = true; odobrata = false; }
      else if (e.typ === "odobrata") odobrata = true;
      else if (e.typ === "odstranena_z_dat") zmiznuta = true;
      else if (e.typ === "pridana") zmiznuta = false;
    });
    var r = stavRezervacii(log, sluzba), kluce = Object.keys(r);
    var aktivne = kluce.filter(function (k) { return AKTIVNE[r[k].stav]; }).map(function (k) { return Object.assign({ id: k }, r[k]); }).sort(function (a, b) { return a.cas - b.cas; });
    var vybavena = kluce.some(function (k) { return r[k].stav === "schvalena"; });
    return { viditelna: viditelna, zmiznuta: zmiznuta, stav: vybavena ? "vybavena" : odobrata ? "odobrata" : aktivne.length ? "caka" : "volna", rezervacie: aktivne };
  }

  /* Poradie v Burze: najprv služby, o ktoré je záujem (podľa najstaršej aktívnej rezervácie), potom ostatné od najbližšej po najvzdialenejšiu.
     Vybavené (schválené) sa nezobrazujú; zamietnutá sa vráti medzi ostatné (alebo hore, ak má ešte inú čakajúcu rezerváciu).
     pre = "vodic" (skryté preč) | "vyprava" (vidí všetko okrem vybavených, so stavom) */
  function zoradene(sluzby, log, pre) {
    var out = [];
    sluzby.forEach(function (s) {
      var st = stavSluzby(log, s.id);
      if (st.stav === "vybavena" || st.stav === "odobrata") return;
      if (pre === "vodic" && !st.viditelna) return;
      out.push({ sluzba: s, stav: st });
    });
    out.sort(function (a, b) {
      var ca = a.stav.stav === "caka" ? 0 : 1, cb = b.stav.stav === "caka" ? 0 : 1;
      if (ca !== cb) return ca - cb;
      if (ca === 0) return a.stav.rezervacie[0].cas - b.stav.rezervacie[0].cas || a.sluzba.startMs - b.sluzba.startMs;
      return a.sluzba.startMs - b.sluzba.startMs;
    });
    return out;
  }

  /* Zánik aktívnych rezervácií služby (obsadená inou cestou / zmizla z dát): vráti záznamy pre každú aktívnu rezerváciu (nezapísané). */
  function zanikRezervacii(log, sluzba, pouzivatel, dovod, cas) {
    var tmp = log.slice(), out = [];
    stavSluzby(log, sluzba).rezervacie.forEach(function (r) {
      var v = vytvor(tmp, sluzba, "rezervacia_zanikla", pouzivatel, { rez: r.id, dovod: dovod, vodic: r.vodic }, cas);
      if (v.ok) { out.push(v.zaznam); tmp.push(v.zaznam); }
    });
    return out;
  }
  /* Výpravca odoberie službu z Burzy, lebo ju obsadil inou cestou. Vráti { ok, zaznamy:[odobrata, zánik rezervácií…] }. */
  function odober(log, sluzba, pouzivatel, dovod, cas) {
    var o = vytvor(log, sluzba, "odobrata", pouzivatel, { dovod: dovod || "obsadená inou cestou" }, cas);
    if (!o.ok) return o;
    var tmp = log.concat([o.zaznam]);
    return { ok: true, zaznamy: [o.zaznam].concat(zanikRezervacii(tmp, sluzba, pouzivatel, "služba obsadená inou cestou", cas)) };
  }

  /* Denník jednej služby od najstaršieho: [{ cas, text, kto, typ, detail }] */
  function historia(log, sluzba) {
    return poradi(log).filter(function (e) { return e.sluzba === sluzba; }).map(function (e) {
      return { id: e.id, cas: e.cas, typ: e.typ, text: TEXT[e.typ], kto: e.kto, detail: e.detail };
    });
  }

  /* Doplní do denníka „pridaná“ pre nové služby a „odstránená z dát“ pre tie, čo z dát zmizli a nikto ich nevybavil. Vráti nové záznamy (nezapísané). */
  function zosuladSData(log, sluzbyVDatach, cas) {
    var nove = [], system = { rola: "system", meno: "Systém", cislo: "" };
    var znamePridane = {}, zmiznute = {};
    poradi(log).forEach(function (e) { if (e.typ === "pridana") znamePridane[e.sluzba] = true; });
    var vDatach = {}; sluzbyVDatach.forEach(function (s) { vDatach[s.id] = true; });
    sluzbyVDatach.forEach(function (s) {
      var st = stavSluzby(log, s.id);
      if (!znamePridane[s.id]) nove.push(vytvor(log, s.id, "pridana", system, { nazov: s.nazov, dateKey: s.dateKey }, cas).zaznam);
      else if (st.zmiznuta) nove.push(vytvor(log, s.id, "pridana", system, { nazov: s.nazov, dateKey: s.dateKey, znova: true }, cas).zaznam);
    });
    Object.keys(znamePridane).forEach(function (id) {
      if (vDatach[id]) return;
      var st = stavSluzby(log, id);
      if (!st.zmiznuta && st.stav !== "vybavena") {
        var zm = vytvor(log, id, "odstranena_z_dat", system, {}, cas).zaznam;
        nove.push(zm);
        nove.push.apply(nove, zanikRezervacii(log.concat([zm]), id, system, "služba zmizla z dát – obsadená inou cestou", cas));
      }
    });
    return nove.filter(Boolean);
  }

  var api = { TEXT: TEXT, vytvor: vytvor, smie: smie, skryvanieZakazane: skryvanieZakazane, stavSluzby: stavSluzby, stavRezervacii: stavRezervacii, zoradene: zoradene, historia: historia, zosuladSData: zosuladSData, odober: odober };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.DpbBurzaSprava = api;
})(typeof self !== "undefined" ? self : this);
