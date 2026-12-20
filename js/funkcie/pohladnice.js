/* Story pohľadnice (balíček variantov + dynamický text). Čisté funkcie kvôli testom.
   Text sa nikdy nevpaľuje do obrázka: vykresľuje sa ako HTML overlay podľa súradníc z overlay.json.
   Výber variantu: deterministický hash (osobné číslo + dátum + príležitosť) – človek vidí celý deň ten istý variant,
   rôzni ľudia v ten istý deň môžu mať rôzne. */
(function () {
  var ZAKLAD = "img/pohladnice/";
  var MANIFEST = {
  "vianoce": [
    "vianoce/vianoce-a-vseobecna.webp",
    "vianoce/vianoce-b-bratislava-hlavne-namestie.webp"
  ],
  "silvester": [
    "silvester/silvester-a-vseobecna.webp",
    "silvester/silvester-b-bratislava-most-snp-hrad.webp"
  ],
  "mdz": [
    "mdz/mdz-a-vseobecna.webp",
    "mdz/mdz-b-bratislava-michalska-brana.webp"
  ],
  "velka-noc": [
    "velka-noc/velka-noc-a-vseobecna.webp",
    "velka-noc/velka-noc-b-bratislava-pohlad-z-hradu.webp"
  ],
  "den-matiek": [
    "den-matiek/den-matiek-a-vseobecna.webp",
    "den-matiek/den-matiek-b-bratislava-medicka-zahrada.webp"
  ],
  "den-otcov": [
    "den-otcov/den-otcov-a-vseobecna.webp",
    "den-otcov/den-otcov-b-bratislava-tyrsovo-nabrezie.webp"
  ],
  "mdm": [
    "mdm/mdm-a-vseobecna.webp",
    "mdm/mdm-b-bratislava-devin.webp"
  ],
  "meniny": [
    "meniny/meniny-a-vseobecna.webp",
    "meniny/meniny-b-bratislava-primacialny-palac.webp"
  ],
  "narodeniny": [
    "narodeniny/narodeniny-a-vseobecna-torta.webp",
    "narodeniny/narodeniny-b-vseobecna-balony.webp",
    "narodeniny/narodeniny-c-bratislava-hlavne-namestie-rolandova-fontana.webp",
    "narodeniny/narodeniny-d-vseobecna-lampase.webp"
  ],
  "pracovne-vyrocie": [
    "pracovne-vyrocie/pracovne-vyrocie-a-vavriny.webp",
    "pracovne-vyrocie/pracovne-vyrocie-b-alej.webp",
    "pracovne-vyrocie/pracovne-vyrocie-c-bratislava-hrad.webp",
    "pracovne-vyrocie/pracovne-vyrocie-d-torta.webp"
  ]
};
  var OVERLAY = {
  "pracovne-vyrocie/pracovne-vyrocie-a-vavriny.webp": {
    "x": 0.5,
    "y": 0.47,
    "maxWidth": 0.62,
    "fontSize": 0.085,
    "color": "#7a1f2b",
    "background": null,
    "align": "center"
  },
  "pracovne-vyrocie/pracovne-vyrocie-b-alej.webp": {
    "x": 0.5,
    "y": 0.345,
    "maxWidth": 0.78,
    "fontSize": 0.072,
    "color": "#234d2c",
    "background": "rgba(255,250,238,0.82)",
    "align": "center"
  },
  "pracovne-vyrocie/pracovne-vyrocie-c-bratislava-hrad.webp": {
    "x": 0.5,
    "y": 0.265,
    "maxWidth": 0.78,
    "fontSize": 0.072,
    "color": "#7a1f2b",
    "background": "rgba(255,250,238,0.82)",
    "align": "center"
  },
  "pracovne-vyrocie/pracovne-vyrocie-d-torta.webp": {
    "x": 0.5,
    "y": 0.378,
    "maxWidth": 0.78,
    "fontSize": 0.064,
    "color": "#6d1d28",
    "background": "rgba(255,250,238,0.88)",
    "align": "center"
  },
  "narodeniny/narodeniny-a-vseobecna-torta.webp": {
    "x": 0.5,
    "y": 0.365,
    "maxWidth": 0.52,
    "fontSize": 0.075,
    "color": "#7a1f2b",
    "background": "rgba(255,250,238,0.88)",
    "align": "center"
  },
  "narodeniny/narodeniny-b-vseobecna-balony.webp": {
    "x": 0.3,
    "y": 0.43,
    "maxWidth": 0.4,
    "fontSize": 0.068,
    "color": "#7a1f2b",
    "background": "rgba(255,250,238,0.88)",
    "align": "center"
  },
  "narodeniny/narodeniny-c-bratislava-hlavne-namestie-rolandova-fontana.webp": {
    "x": 0.5,
    "y": 0.245,
    "maxWidth": 0.52,
    "fontSize": 0.072,
    "color": "#234d2c",
    "background": "rgba(255,250,238,0.88)",
    "align": "center"
  },
  "narodeniny/narodeniny-d-vseobecna-lampase.webp": {
    "x": 0.56,
    "y": 0.43,
    "maxWidth": 0.52,
    "fontSize": 0.072,
    "color": "#7a1f2b",
    "background": "rgba(255,250,238,0.82)",
    "align": "center"
  },
  "meniny/meniny-a-vseobecna.webp": {
    "x": 0.7,
    "y": 0.66,
    "maxWidth": 0.4,
    "fontSize": 0.082,
    "color": "#7a1f2b",
    "background": null,
    "align": "center"
  },
  "meniny/meniny-b-bratislava-primacialny-palac.webp": {
    "x": 0.5,
    "y": 0.35,
    "maxWidth": 0.58,
    "fontSize": 0.082,
    "color": "#7a1f2b",
    "background": "rgba(255,250,238,0.88)",
    "align": "center"
  }
};

  function pl(n, jedna, dva, pat) { return n === 1 ? jedna : n >= 2 && n <= 4 ? dva : pat; }
  function cislo(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0"); }
  function roky(n) { return cislo(n) + "\u00a0" + pl(n, "rok", "roky", "rokov"); }
  function dni(n) { return cislo(n) + "\u00a0" + pl(n, "deň", "dni", "dní"); }

  // pekné číslo dní: 3–5 rovnakých číslic (111, 1111, 11111) alebo každé celé tisíce (1 000, 2 000, 3 000, …)
  function peknyPocetDni(n) {
    if (!(n >= 100)) return false;
    var s = String(n);
    if (s.length <= 5 && /^(\d)\1+$/.test(s)) return true;
    return n >= 1000 && n % 1000 === 0;
  }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function kluc(d) { return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  function variant(prilezitost, cid, dnes) {
    var l = MANIFEST[prilezitost]; if (!l || !l.length) return null;
    return ZAKLAD + l[hash(String(cid) + "|" + kluc(dnes) + "|" + prilezitost) % l.length];
  }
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

  // sviatočné príležitosti pre daný deň (poradie = priorita)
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

  // osobné pohľadnice: o = {nastup:Date, nar:{d,m}, narRok:number, meniny:{d,m}}, ctx = {cid, meno}
  function osobne(o, dnes, ctx) {
    var d0 = new Date(dnes.getFullYear(), dnes.getMonth(), dnes.getDate()), out = [], cid = (ctx && ctx.cid) || "";
    var je = function (x) { return x && x.d === d0.getDate() && x.m === d0.getMonth() + 1; };
    var kl = kluc(d0);
    function dodaj(prilez, id, text) { var f = variant(prilez, cid, d0); if (f) out.push({ prilez: prilez, id: id + ":" + kl, obrazok: f, text: text || "" }); }
    if (o && o.nastup) {
      var r0 = d0.getFullYear() - o.nastup.getFullYear();
      if (r0 >= 1 && o.nastup.getDate() === d0.getDate() && o.nastup.getMonth() === d0.getMonth()) dodaj("pracovne-vyrocie", "pohl-rok", roky(r0));
      else { var dn = rozdielDni(o.nastup, d0); if (peknyPocetDni(dn)) dodaj("pracovne-vyrocie", "pohl-dni", dni(dn) + " s nami"); }
    }
    if (o && je(o.nar)) dodaj("narodeniny", "pohl-nar", o.narRok && d0.getFullYear() > o.narRok ? roky(d0.getFullYear() - o.narRok) : "");
    else if (o && o.narRok && o.nar) {
      var zivot = rozdielDni(new Date(o.narRok, o.nar.m - 1, o.nar.d), d0);
      if (peknyPocetDni(zivot)) dodaj("narodeniny", "pohl-zivot", dni(zivot) + " života");
    }
    if (o && je(o.meniny)) dodaj("meniny", "pohl-men", ctx && ctx.meno ? String(ctx.meno).trim().split(/\s+/)[0] : "");
    return out;
  }
  function vsetky(o, dnes, ctx) {
    var d0 = new Date(dnes.getFullYear(), dnes.getMonth(), dnes.getDate()), cid = (ctx && ctx.cid) || "", out = osobne(o, d0, ctx);
    sezonne(d0).forEach(function (p) { var f = variant(p, cid, d0); if (f) out.push({ prilez: p, id: "pohl-" + p + ":" + d0.getFullYear(), obrazok: f, text: "" }); });
    return out;
  }
  function varianty(p) { return (MANIFEST[p] || []).map(function (f) { return ZAKLAD + f; }); }
  function nastavenie(obrazok) { return OVERLAY[String(obrazok).replace(ZAKLAD, "")] || null; }

  // vloží text do už vykresleného prvku pohľadnice (el = .uvod-pohl so šírkou); zmenší písmo, aby sa text zmestil
  function vykresliText(el, obrazok, text) {
    var n = nastavenie(obrazok); if (!n || !text) return null;
    var t = document.createElement("div"); t.className = "uvod-pohl-txt"; t.textContent = text;
    var W = el.clientWidth || 300, px = n.fontSize * W;
    t.style.cssText = "left:" + (n.x * 100) + "%;top:" + (n.y * 100) + "%;color:" + n.color + ";" + (n.background ? "background:" + n.background + ";" : "");
    t.style.fontSize = px + "px"; el.appendChild(t);
    var max = n.maxWidth * W, guard = 40;
    while (t.offsetWidth > max && px > 8 && guard-- > 0) { px *= 0.94; t.style.fontSize = px + "px"; }
    return t;
  }

  window.DpbPohladnice = { varianty: varianty, osobne: osobne, vsetky: vsetky, sezonne: sezonne, variant: variant, peknyPocetDni: peknyPocetDni, velkaNoc: velkaNoc, nastavenie: nastavenie, vykresliText: vykresliText, roky: roky, dni: dni };
  if (typeof module !== "undefined" && module.exports) module.exports = window.DpbPohladnice;
})();
