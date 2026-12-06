/* Žiadosti vodičov – pravidlá (bez vzhľadu): kto žiadosť vidí a rieši, stavy z denníka, zoradenie.
   Denník je len na pridávanie; stav sa vždy odvodzuje z denníka (rovnako ako pri Burze).
   Záznam: { id, sluzba: <id žiadosti>, typ, kto:{cislo,meno,rola}, cas, detail } */
(function (root, f) { if (typeof module === "object" && module.exports) module.exports = f(); else root.DpbZiadostiSprava = f(); })(this, function () {
  "use strict";
  var TYPY = { sluzba: "Žiadosť o službu", zmena_sluzby: "Zmena služby", zmena_stavu: "Zmena stavu", ina: "Iná žiadosť" };
  var TEXT = { prijata: "Žiadosť prijatá", v_rieseni: "V riešení", odovzdana: "Zapísaná neurčená neprítomnosť, odovzdaná operátorovi", vyhovena: "Vyhovená", zamietnuta: "Zamietnutá" };
  var ROLE = ["vodic", "vypravca", "operator_dopravy", "hlavny_vypravca", "veduci", "admin"];
  function uroven(o) { return o && o.rola ? Math.max(0, ROLE.indexOf(o.rola)) : 0; }
  var seq = 0;
  function noveId() { seq++; return "z" + Date.now().toString(36) + "-" + seq + "-" + Math.random().toString(36).slice(2, 6); }

  function iso(ms) { var d = new Date(ms); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function pracovny(d) { var w = d.getDay(); return w !== 0 && w !== 6; }
  /* termín, do ktorého rieši výpravca žiadosť na dnes/minulosť: 6:00 prvého pracovného dňa po dni žiadosti
     (vtedy sa deň zapisuje späť do plánu) */
  function termin6(den) {
    var p = den.split("-"), d = new Date(+p[0], +p[1] - 1, +p[2]);
    do { d.setDate(d.getDate() + 1); } while (!pracovny(d));
    d.setHours(6, 0, 0, 0); return d.getTime();
  }
  /* kto žiadosť rieši: "vypravca" (deň v D_ tabuľkách v budúcnosti, alebo dnes/minulosť do termínu) alebo "operator" (deň len v pláne S_, alebo po termíne) */
  function kdeRiesi(den, teraz, jeVD) {
    if (den > iso(teraz)) return jeVD(den) ? "vypravca" : "operator";
    return teraz < termin6(den) ? "vypravca" : "operator";
  }
  /* vidí: výpravca len svoje (D), operátor dopravy a vyššie všetko; vodič žiadne */
  function vidi(rola, kde) { var u = uroven({ rola: rola }); return u >= 2 || (u === 1 && kde === "vypravca"); }
  function vidiZ(rola, z) { return vidi(rola, z.kde) || (rola === "vypravca" && !!z.odovzdana); }
  /* pre výpravcu je odovzdaná žiadosť vybavená (je u operátora); operátor ju vidí ako nevybavenú */
  function skrytaPreRolu(rola, z) { return z.vybavena || (rola === "vypravca" && !!z.odovzdana); }
  /* rieši: D → len výpravca; S → operátor dopravy a hlavný výpravca; vedúci a admin neriešia */
  function smieRiesit(rola, kde) {
    if (kde === "vypravca") return rola === "vypravca";
    return rola === "operator_dopravy" || rola === "hlavny_vypravca";
  }

  function zoradLog(log) { return log.slice().sort(function (a, b) { return a.cas - b.cas || String(a.id).localeCompare(String(b.id)); }); }
  function stav(log, id) {
    var h = zoradLog(log).filter(function (e) { return e.sluzba === id; }), r = { prijata: null, stav: "v_rieseni", vybavena: false, odovzdana: false, historia: h };
    h.forEach(function (e) {
      if (e.typ === "prijata") r.prijata = e;
      else if (e.typ === "odovzdana") { r.odovzdana = true; r.stav = "odovzdana"; }
      else if (e.typ === "vyhovena" || e.typ === "zamietnuta") { r.stav = e.typ; r.vybavena = true; }
    });
    return r;
  }
  /* všetky žiadosti z denníka: { id, typ, vodic, odoslana, den, denDo, polia, poznamka, kde, stav, vybavena, historia } */
  function zoznam(log, teraz, jeVD) {
    var ids = [], out = [];
    log.forEach(function (e) { if (e.typ === "prijata" && ids.indexOf(e.sluzba) < 0) ids.push(e.sluzba); });
    ids.forEach(function (id) {
      var s = stav(log, id), d = s.prijata.detail || {};
      out.push({ id: id, typ: d.typ, vodic: s.prijata.kto, odoslana: s.prijata.cas, den: d.den, denDo: d.denDo || d.den, polia: d.polia || {}, poznamka: d.poznamka || "",
        kde: s.odovzdana ? "operator" : kdeRiesi(d.den, teraz, jeVD), odovzdana: s.odovzdana, stav: s.stav, vybavena: s.vybavena, historia: s.historia });
    });
    return out;
  }
  /* predvolené poradie: nevybavené, od najbližšieho dňa (zajtra pred o týždeň), potom podľa času odoslania */
  function predvolene(a, b) { return (a.den < b.den ? -1 : a.den > b.den ? 1 : 0) || a.odoslana - b.odoslana; }

  function vytvor(log, id, typ, osoba, detail, cas, kde) {
    if (!TEXT[typ]) return { ok: false, dovod: "Neznámy typ udalosti" };
    if (typ === "prijata") {
      if (!osoba || !osoba.rola) return { ok: false, dovod: "Chýba odosielateľ" };
    } else {
      var s = stav(log, id);
      if (!s.prijata) return { ok: false, dovod: "Žiadosť neexistuje" };
      if (s.vybavena) return { ok: false, dovod: "Žiadosť je už vybavená" };
      var zmenaStavu = s.prijata.detail && s.prijata.detail.typ === "zmena_stavu";
      if (typ === "odovzdana") {
        if (!zmenaStavu) return { ok: false, dovod: "Odovzdať operátorovi sa dá len zmena stavu" };
        if (s.odovzdana) return { ok: false, dovod: "Už je odovzdaná operátorovi" };
        if (!(osoba && osoba.rola === "vypravca" && kde === "vypravca")) return { ok: false, dovod: "Neurčenú neprítomnosť zapisuje výpravca" };
      } else if (typ === "vyhovena" || typ === "zamietnuta") {
        if (zmenaStavu && osoba && osoba.rola === "vypravca" && !(typ === "zamietnuta" && vypravcaMozeZamietnut(s.prijata))) return { ok: false, dovod: "Výpravca zmenu stavu nevybavuje, zapíše neurčenú neprítomnosť a odovzdá ju operátorovi (zamietnuť môže len dovolenku a voľno)" };
        if (typ === "vyhovena" && zmenaStavu && !(detail && detail.stavKod)) return { ok: false, dovod: "Pri zmene stavu treba určiť neprítomnosť" };
        if (!smieRiesit(osoba && osoba.rola, kde)) return { ok: false, dovod: "Túto žiadosť nemáš právo vybaviť" + (kde === "operator" ? " (deň mimo dispečingu rieši operátor dopravy a hlavný výpravca)" : " (deň v dispečingu rieši výpravca)") };
      }
    }
    var kto = { cislo: osoba.cislo || "", meno: osoba.meno || "", rola: osoba.rola };
    return { ok: true, zaznam: { id: noveId(), sluzba: id, typ: typ, kto: kto, cas: cas || Date.now(), detail: detail || {} } };
  }

  /* druhy stavu v appke vodiča: dovolenka, volno, lekar, sprievod, pn, ocr, ine – výpravca smie zamietnuť len dovolenku a voľno */
  function vypravcaMozeZamietnut(prijata) { var k = prijata && prijata.detail && prijata.detail.polia && prijata.detail.polia.kod; return k === "dovolenka" || k === "volno"; }
  /* Výpravca nikdy nedáva dovolenku, PN, OČR ani iný stav: pri zmene stavu zapíše len neurčenú neprítomnosť a odovzdá ju
     operátorovi (ten od vodiča vyžiada ospravedlnenie a určí skutočný stav). */
  function textStavu(z) { return z.stav === "odovzdana" ? "Neurčená neprítomnosť – u operátora" : TEXT[z.stav]; }
  function popisVyhovenia(typ, rola) { return typ === "zmena_stavu" && rola === "vypravca" ? "Zapísať neurčenú neprítomnosť" : "Vyhovieť"; }

  return { vypravcaMozeZamietnut: vypravcaMozeZamietnut, vidiZ: vidiZ, skrytaPreRolu: skrytaPreRolu, textStavu: textStavu, popisVyhovenia: popisVyhovenia, TYPY: TYPY, TEXT: TEXT, iso: iso, termin6: termin6, kdeRiesi: kdeRiesi, vidi: vidi, smieRiesit: smieRiesit, stav: stav, zoznam: zoznam, predvolene: predvolene, vytvor: vytvor };
});
