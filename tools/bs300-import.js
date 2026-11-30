/* BS300 → data/<priečinok>: jadro konverzie (beží v prehliadači aj v Node).
   vstup: mapa { "3.JR": Uint8Array|string, "3.SM": …, "CILE.CL": …, "STANICE.ZS": … }
   výstup: mapa { "ZAST/0003.txt": string, "OBEH/001011.txt": string, "OBEH/_zoznam.txt": string, "ZAST/_index.txt": string }
   (SMER.txt a NAST.txt sa neodvodzujú z BS300 – preberajú sa z predchádzajúceho priečinka / GTFS.) */
(function (root) {
  "use strict";
  function txt(v) {
    if (typeof v === "string") return v;
    return new TextDecoder("latin1").decode(v); // JR/SM sú ASCII; CILE/STANICE sa kopírujú bajt po bajte zvlášť
  }
  function cas(t) { return t.replace(/^(\d+:\d\d):00$/, "$1"); }
  function minuty(t) { var m = /^(\d+):(\d\d)/.exec(t); return m ? +m[1] * 60 + +m[2] : null; }

  function build(vstup, log) {
    log = log || function () {};
    var nazvy = Object.keys(vstup);
    var cisla = nazvy.filter(function (n) { return /^\d+\.JR$/i.test(n); }).map(function (n) { return n.replace(/\.JR$/i, ""); });
    cisla.sort(function (a, b) { return +a - +b; });
    // SM: kľúč súbor+linka+variant → { hc: cieľ z hlavičky }
    var sm = {}, smF = {};
    cisla.forEach(function (F) {
      var t = vstup[F + ".SM"];
      if (t == null) return;
      txt(t).replace(/\r/g, "").split("\n").forEach(function (l) {
        if (l[0] !== "L") return;
        var p = l.split("\t");
        var o = { hc: p[2] };
        if (!sm[p[0] + p[1]]) sm[p[0] + p[1]] = o;
        smF[F + p[0] + p[1]] = o;
      });
    });
    var zast = {};      // skupina → riadky
    var obeh = {};      // kód → text
    var rozsah = {};    // kód → [od, do]
    var bezSM = 0, poctyRiadkov = 0;

    cisla.forEach(function (F) {
      var lines = txt(vstup[F + ".JR"]).split("\n");
      var kod = null, bloky = [];
      var tripy = [];   // aktuálny blok
      function ukonciBlok() { }
      var trip = null;
      var cur = null;   // { kod, buf:[] }
      var prev = -1, off = 0, od = null, doo = null;
      function zavriKurz() {
        if (!cur) return;
        zavriTrip();
        obeh[cur.kod] = cur.buf.join("\n") + "\n";
        if (od != null) rozsah[cur.kod] = [od, doo];
        cur = null;
      }
      function zavriTrip() {
        if (!trip) return;
        var t = trip; trip = null;
        var smo = smF[F + t.L + t.S] || sm[t.L + t.S];
        if (!smo) bezSM++;
        var line = +t.L.slice(1), typ = +t.kod[5], kurz = +t.kod.slice(3, 5);
        var ciel = smo && smo.hc ? String(+smo.hc.slice(1)) : "?";
        if (line === 932) { // školský spoj: cieľ = "S<N>:<skupina poslednej zastávky>"
          var N = line === +F ? kurz : (+F) % 10;
          var posl = t.stops[t.stops.length - 1];
          ciel = "S" + N + ":" + posl.slice(0, 4);
        }
        var prevG = null;
        t.rows.forEach(function (r) {
          var g = r.st.slice(0, 4), kluc = g + "|" + r.dep;
          var rovnake = prevG === kluc; prevG = kluc;
          if (!r.dep || rovnake) return;
          var o = [typ, line, kurz, r.st.slice(4), cas(r.dep), ciel];
          if (line !== +F) o.push(+F);
          (zast[g] = zast[g] || []).push(o.join("\t"));
          poctyRiadkov++;
        });
      }
      lines.forEach(function (raw) {
        var l = raw.replace(/\r$/, "");
        if (!l) return;
        if (l[0] === "#") { zavriKurz(); cur = { kod: l.slice(1), buf: [raw] }; prev = -1; off = 0; od = null; doo = null; return; }
        if (!cur) return;
        cur.buf.push(raw);
        if (l[0] === "L") {
          zavriTrip();
          var p = l.split("\t");
          trip = { L: p[0], S: p[1], kod: cur.kod, rows: [], stops: [] };
          return;
        }
        if (!trip) return;
        var q = l.split("\t"), st = q[0].trim();
        trip.stops.push(st);
        trip.rows.push({ st: st, dep: q[2] || "" });
        [q[1], q[2]].forEach(function (c) {
          var m = c ? minuty(c) : null;
          if (m == null) return;
          if (prev >= 0 && m + off < prev) off += 1440; // prechod cez polnoc
          var v = m + off; prev = v;
          if (od == null || v < od) od = v;
          if (doo == null || v > doo) doo = v;
        });
      });
      zavriKurz();
    });
    log("riadkov ZAST: " + poctyRiadkov + (bezSM ? ", spojov bez SM: " + bezSM : ""));
    var out = {};
    Object.keys(zast).sort().forEach(function (g) { out["ZAST/" + g + ".txt"] = zast[g].join("\n") + "\n"; });
    out["ZAST/_index.txt"] = "index zastávok";
    Object.keys(obeh).sort().forEach(function (k) { out["OBEH/" + k + ".txt"] = obeh[k]; });
    out["OBEH/_zoznam.txt"] = Object.keys(obeh).sort().map(function (k) { return k + "\t" + rozsah[k][0] + "\t" + rozsah[k][1]; }).join("\n") + "\n";
    return out;
  }

  // ---- NAST: písmená nástupíšť z GTFS (stops.txt) priradené cez názov + vzdialenosť ≤ 40 m k súradniciam zo STANICE.ZS ----
  function csvRiadok(l) {
    var o = [], c = "", q = false;
    for (var i = 0; i < l.length; i++) {
      var ch = l[i];
      if (q) { if (ch === '"') { if (l[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
      else if (ch === '"') q = true; else if (ch === ",") { o.push(c); c = ""; } else c += ch;
    }
    o.push(c); return o;
  }
  function norm(s) { return s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, ""); }
  // stopsTxt: obsah GTFS stops.txt; staniceTxt: STANICE.ZS (cp1250 dekódované); staraNast: text NAST z predošlého priečinka (doplní, čo GTFS nepokryje)
  function buildNast(stopsTxt, staniceTxt, staraNast) {
    var rows = stopsTxt.replace(/\r/g, "").split("\n").filter(Boolean), h = csvRiadok(rows[0]), ix = {};
    h.forEach(function (n, i) { ix[n.replace(/^\ufeff/, "")] = i; });
    var P = [];
    for (var i = 1; i < rows.length; i++) {
      var r = csvRiadok(rows[i]);
      if (r[ix.location_type] === "0" && r[ix.platform_code] && r[ix.stop_lat]) P.push({ n: norm(r[ix.stop_name]), la: +r[ix.stop_lat], lo: +r[ix.stop_lon], pc: r[ix.platform_code] });
    }
    var res = {};
    (staraNast || "").split("\n").forEach(function (l) { var p = l.replace(/\r/g, "").split("\t"); if (p.length === 3) res[p[0] + p[1]] = p[2]; });
    var gtfs = 0;
    staniceTxt.replace(/\r/g, "").split("\n").forEach(function (l) {
      var p = l.split("\t");
      if (p.length < 4 || p[0].length !== 6) return;
      var lo = parseFloat(p[2].replace(",", ".")), la = parseFloat(p[3].replace(",", "."));
      if (isNaN(lo) || isNaN(la)) return;
      var nn = norm(p[1]), best = null;
      P.forEach(function (x) {
        if (x.n !== nn) return;
        var d = Math.hypot((la - x.la) * 111000, (lo - x.lo) * 111000 * Math.cos(la * Math.PI / 180));
        if (!best || d < best.d) best = { d: d, pc: x.pc };
      });
      if (best && best.d <= 40) { res[p[0]] = best.pc; gtfs++; }
    });
    var out = Object.keys(res).sort().map(function (k) { return k.slice(0, 4) + "\t" + k.slice(4) + "\t" + res[k]; }).join("\n") + "\n";
    return { text: out, pocet: Object.keys(res).length, zGtfs: gtfs };
  }
  var api = { build: build, buildNast: buildNast };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Bs300Import = api;
})(typeof self !== "undefined" ? self : this);
