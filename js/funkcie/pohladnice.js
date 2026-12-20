/* Pohľadnice: osobný text na jednofarebnom pozadí (biele/čierne), dole logo a podpis DPB.
   Pozadie (ilustrácie) sa doplní neskôr; pôvodné obrázky sú odložené v podklady/pohladnice.
   Čisté funkcie kvôli testom. Karta = {prilez, id, riadky:{k, nm, mn, sb}}:
   k = malý rukopisný riadok, c/u = číslovka (vždy veľká, na vlastnom riadku) a jednotka pod ňou, nm = veľký rukopisný riadok, mn = riadok kurzívou, sb = menší riadok. */
(function () {
  function pl(n, jedna, dva, pat) { return n === 1 ? jedna : n >= 2 && n <= 4 ? dva : pat; }
  function cislo(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0"); }
  function roky(n) { return cislo(n) + "\u00a0" + pl(n, "rok", "roky", "rokov"); }
  function dni(n) { return cislo(n) + "\u00a0" + pl(n, "deň", "dni", "dní"); }

  // pekné číslo dní: 3–5 rovnakých číslic (111, 1111, 11111) alebo každé celé tisíce (1 000, 2 000, …)
  function peknyPocetDni(n) {
    if (!(n >= 100)) return false;
    var s = String(n);
    if (s.length <= 5 && /^(\d)\1+$/.test(s)) return true;
    return n >= 1000 && n % 1000 === 0;
  }
  function kluc(d) { return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  function rozdielDni(a, b) { // celé dni b - a (bez posunu letného času)
    return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000);
  }
  function velkaNoc(rok) { // Gaussov algoritmus: Veľkonočná nedeľa
    var a = rok % 19, b = Math.floor(rok / 100), c = rok % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25),
      g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4,
      l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
      mes = Math.floor((h + l - 7 * m + 114) / 31), den = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(rok, mes - 1, den);
  }
  function nteNedela(rok, mesiac, n) { var d = new Date(rok, mesiac, 1); d.setDate(1 + ((7 - d.getDay()) % 7) + (n - 1) * 7); return d; }

  // sviatočné príležitosti pre daný deň
  function sezonne(dnes) {
    var r = dnes.getFullYear(), m = dnes.getMonth() + 1, d = dnes.getDate(), out = [];
    var v = rozdielDni(velkaNoc(r), dnes);
    if (m === 12 && d >= 24 && d <= 26) out.push("vianoce");
    if (m === 12 && d === 31) out.push("silvester");
    if (m === 3 && d === 8) out.push("mdz");
    if (v >= -2 && v <= 1) out.push("velka-noc");                       // Veľký piatok až Veľkonočný pondelok
    if (rozdielDni(nteNedela(r, 4, 2), dnes) === 0) out.push("den-matiek"); // 2. nedeľa v máji
    if (rozdielDni(nteNedela(r, 5, 3), dnes) === 0) out.push("den-otcov");  // 3. nedeľa v júni
    if (m === 11 && d === 19) out.push("mdm");                          // Medzinárodný deň mužov
    return out;
  }
  var SVIATKY = {
    "vianoce": ["Pokojné Vianoce", "Prajeme Ti krásne sviatky"],
    "silvester": ["Šťastný nový rok", "Prajeme Ti všetko najlepšie"],
    "velka-noc": ["Veselú Veľkú noc", "Prajeme Ti pekné sviatky"]
  };
  // sviatky podľa pohlavia: [meno sviatku, komu je určený ("z"/"m")]
  var DNI_POHLAVIA = {
    "mdz": ["Medzinárodný deň žien", "z", "Milá kolegyňa,", "Nezabudli sme a prajeme Ti pekný deň"],
    "mdm": ["Medzinárodný deň mužov", "m", "Milý kolega,", "Nezabudli sme a prajeme Ti pekný deň"],
    "den-matiek": ["Deň matiek", "z", "Milá kolegyňa,", "Ak si mama, prajeme Ti pekný deň"],
    "den-otcov": ["Deň otcov", "m", "Milý kolega,", "Ak si otec, prajeme Ti pekný deň"]
  };
  // texty jednotlivých pohľadníc (meno môže chýbať: riadok sa vtedy upraví)
  // číslovka je vždy na vlastnom (veľkom) riadku: c = číslo, u = jednotka pod ním
  function cr(n) { return { c: cislo(n), u: pl(n, "rok", "roky", "rokov") }; }
  function cd(n) { return { c: cislo(n), u: pl(n, "deň", "dni", "dní") }; }
  function zlep(r, x) { for (var k in x) r[k] = x[k]; return r; }
  function textRok(r, meno) { return zlep({ k: "Dnes je to presne", nm: "", mn: meno ? "čo si s nami, " + meno : "čo si s nami", sb: "Vážime si to a ďakujeme Ti" }, cr(r)); }
  function textDniSNami(n, meno) { return zlep({ k: (meno ? meno + ", dnes" : "Dnes") + " si s nami už", nm: "", mn: "", sb: "Vážime si to a ďakujeme Ti" }, cd(n)); }
  function textNar(vek, meno) {
    var sb = "Vieme o tom a prajeme Ti všetko najlepšie";
    return vek ? zlep({ k: "Dnes máš", nm: meno || "", mn: "", sb: sb }, cr(vek)) : { k: "Dnes máš narodeniny" + (meno ? "," : ""), nm: meno || "", mn: "", sb: sb };
  }
  function textZivot(n, meno) { return zlep({ k: (meno ? meno + ", dnes" : "Dnes") + " máš za sebou", nm: "", mn: "života", sb: "Prajeme Ti všetko najlepšie" }, cd(n)); }
  function textMeniny(meno) { return { k: "Dnes máš meniny" + (meno ? "," : ""), nm: meno || "", mn: "Prajeme Ti pekný deň", sb: "a všetko najlepšie" }; }
  function textSviatok(p, meno, poh) {
    var d = DNI_POHLAVIA[p];
    if (d) {
      if (poh === d[1]) return { k: d[2], nm: "", mn: d[0], sb: d[3] };
      if (poh) return { k: "Nezabudli sme a pripomíname, že dnes je", nm: "", mn: d[0], sb: "" };
      return { k: "Dnes je", nm: "", mn: d[0], sb: "Prajeme pekný deň" };   // pohlavie nepoznáme
    }
    var s = SVIATKY[p]; return { k: meno ? meno + "," : "", nm: "", mn: s[0], sb: s[1] };
  }

  // osobné pohľadnice: o = {nastup:Date, nar:{d,m}, narRok:number, meniny:{d,m}}, ctx = {cid, meno}
  function osobne(o, dnes, ctx) {
    var d0 = new Date(dnes.getFullYear(), dnes.getMonth(), dnes.getDate()), out = [], meno = (ctx && ctx.meno) ? String(ctx.meno).trim().split(/\s+/)[0] : "";
    var je = function (x) { return x && x.d === d0.getDate() && x.m === d0.getMonth() + 1; };
    var kl = kluc(d0);
    function dodaj(prilez, id, riadky) { out.push({ prilez: prilez, id: id + ":" + kl, riadky: riadky }); }
    if (o && o.nastup) {
      var r0 = d0.getFullYear() - o.nastup.getFullYear();
      if (r0 >= 1 && o.nastup.getDate() === d0.getDate() && o.nastup.getMonth() === d0.getMonth()) dodaj("pracovne-vyrocie", "pohl-rok", textRok(r0, meno));
      else { var dn = rozdielDni(o.nastup, d0); if (peknyPocetDni(dn)) dodaj("pracovne-vyrocie", "pohl-dni", textDniSNami(dn, meno)); }
    }
    if (o && je(o.nar)) dodaj("narodeniny", "pohl-nar", textNar(o.narRok && d0.getFullYear() > o.narRok ? d0.getFullYear() - o.narRok : 0, meno));
    else if (o && o.narRok && o.nar) {
      var zivot = rozdielDni(new Date(o.narRok, o.nar.m - 1, o.nar.d), d0);
      if (peknyPocetDni(zivot)) dodaj("narodeniny", "pohl-zivot", textZivot(zivot, meno));
    }
    if (o && je(o.meniny)) dodaj("meniny", "pohl-men", textMeniny(meno));
    return out;
  }
  function vsetky(o, dnes, ctx) {
    var d0 = new Date(dnes.getFullYear(), dnes.getMonth(), dnes.getDate()), out = osobne(o, d0, ctx), meno = (ctx && ctx.meno) ? String(ctx.meno).trim().split(/\s+/)[0] : "";
    sezonne(d0).forEach(function (p) { out.push({ prilez: p, id: "pohl-" + p + ":" + d0.getFullYear(), riadky: textSviatok(p, meno, ctx && ctx.pohlavie) }); });
    return out;
  }
  // ukážkové karty pre Profil (každá príležitosť s ukážkovými údajmi)
  function ukazka(prilez, meno, poh) {
    meno = meno || "Roman";
    if (prilez === "narodeniny") return textNar(55, meno);
    if (prilez === "narodeniny-dni") return textZivot(20000, meno);
    if (prilez === "meniny") return textMeniny(meno);
    if (prilez === "pracovne-vyrocie") return textRok(34, meno);
    if (prilez === "pracovne-dni") return textDniSNami(11111, meno);
    return (SVIATKY[prilez] || DNI_POHLAVIA[prilez]) ? textSviatok(prilez, meno, poh) : null;
  }

  // HTML pohľadnice (text sa escapuje); logo sa vkladá zvonka
  function html(r, logo, esc) {
    function riadok(c, t) { return t ? '<div class="uvod-pr-' + c + '">' + esc(t) + "</div>" : ""; }
    return '<div class="uvod-pohl"><div class="uvod-pr-mid">' + riadok("k", r.k) + riadok("c", r.c ? r.c + (r.u ? "\u00a0" + r.u : "") : "") + riadok("nm", r.nm) + riadok("mn", r.mn) + riadok("sb", r.sb) + "</div>" +
      '<div class="uvod-pr-ft"><span class="uvod-pr-lg">' + (logo || "") + '</span><span class="uvod-pr-wm">DOPRAVNÝ PODNIK<br>BRATISLAVA</span></div></div>';
  }
  // zmenší písmo riadkov, ktoré by sa nezmestili na šírku
  function zmestiText(el) {
    var vykonaj = function () { if (el.isConnected) zmesti(el); };
    vykonaj();
    try { if (document.fonts && document.fonts.ready) document.fonts.ready.then(vykonaj); if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('italic 700 1em "Pohl Cormorant"')]).then(vykonaj, function () {}); } catch (e) {}
  }
  // veľké riadky (číslo, meno) sa zmenšujú samostatne; bežné riadky (k, mn, sb) majú vždy rovnakú veľkosť
  // (dlhšia veta sa zalomí)
  function zmesti(el) {
    var max = el.clientWidth - 72, g = 40;
    function reset(n) { n.style.fontSize = ""; n.style.whiteSpace = "nowrap"; }
    function sirka(ns) { return Math.max.apply(null, ns.map(function (n) { return n.offsetWidth; }).concat([0])); }
    var velke = [].slice.call(el.querySelectorAll(".uvod-pr-c,.uvod-pr-nm"));
    velke.forEach(function (n) {
      reset(n); var px = parseFloat(getComputedStyle(n).fontSize);
      while (n.offsetWidth > max && px > 10 && g-- > 0) { px *= 0.94; n.style.fontSize = px + "px"; }
      n.style.whiteSpace = "";
    });
    // bežné riadky sa nezmenšujú: dlhšia veta sa zalomí a všetky majú vždy rovnakú veľkosť
  }

  window.DpbPohladnice = { osobne: osobne, vsetky: vsetky, sezonne: sezonne, peknyPocetDni: peknyPocetDni, velkaNoc: velkaNoc, ukazka: ukazka, html: html, zmestiText: zmestiText, roky: roky, dni: dni };
  if (typeof module !== "undefined" && module.exports) module.exports = window.DpbPohladnice;
})();
