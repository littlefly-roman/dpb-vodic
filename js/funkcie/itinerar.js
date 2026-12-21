/* Itinerár služby = grafikon služby (CP služby) + prepínače pod hlavičkou: Obratiská, Výhybky, Prestávky, Striedanie.
   Zapnutý prepínač pridá riadky do zoznamu na správne miesto v čase (zdroj: vycvik-kroky.js, rovnaké dáta ako Výcvik).
   Obratiská a Výhybky sú zároveň zapnutie okien (modalov) z obratisko.js: kým je itinerár na očiach, okná nevyskakujú
   (informácia je priamo v zozname), inak vyskakujú ako doteraz. Prestávky a Striedanie sú len riadky v zozname.
   Výhybka a koľaj nemajú čas: sú to drobné riadky pod poslednou zastávkou pred nimi. Prestávka a striedanie majú čas.
   Cestovné poriadky (Poriadky) itinerár nemajú. */
(function () {
  "use strict";
  var KL = "dpb-itinerar";
  var NAST = { zap: true, prest: true, strieda: true };
  try { var u = JSON.parse(localStorage.getItem(KL) || "{}"); if (typeof u.zap === "boolean") NAST.zap = u.zap; if (typeof u.prest === "boolean") NAST.prest = u.prest; if (typeof u.strieda === "boolean") NAST.strieda = u.strieda; } catch (e) {}
  function uloz() { try { localStorage.setItem(KL, JSON.stringify(NAST)); } catch (e) {} try { document.dispatchEvent(new Event("dpb-obratisko-zmena")); } catch (e) {} }
  var esc = function (s) { return window.DpbPomocne.esc(s); };
  var akt = null;   // { el, gm, obsah, viditelny }

  function sek(s) { var q = String(s || "").split(":"); return (+q[0]) * 3600 + (+q[1] || 0) * 60 + (+q[2] || 0); }
  function pripoj(service, gm, tabs, obsah) {
    if (!service || !window.DpbVycvik || !window.DpbVycvik._vstup || !window.DpbVycvikKroky) return null;
    var bar = document.createElement("div"); bar.className = "it-bar"; bar.hidden = true;
    tabs.parentNode.insertBefore(bar, tabs.nextSibling);
    var o = { el: bar, gm: gm, obsah: obsah, kroky: null, viditelny: true, mrtvy: false, mo: null };
    akt = o;
    var S = window.DpbObratisko;
    // cudzia služba alebo iný deň: obratiská a výhybky sú len riadky v zozname (okná sa nezapínajú)
    var lok = !!service._cudzia || service.date !== window.DpbPomocne.dnes();
    var L = { obr: true, vyh: true };
    function stObr() { return lok ? { obr: L.obr, vyh: L.vyh, vyhPovolene: S ? S.stav().vyhPovolene : false } : S.stav(); }

    function pocet(druh) { return o.kroky.filter(function (x) { return druh.indexOf(x.druh) >= 0; }).length; }
    function stav() { if (!NAST.zap) return { obratisko: false, vyhybka: false, prestavka: false, striedanie: false }; return { obratisko: S ? stObr().obr : false, vyhybka: S ? stObr().vyh : false, prestavka: NAST.prest, striedanie: NAST.strieda }; }
    function kresliBar() {
      if (o.mrtvy || !o.kroky) return;
      var st = stav(), pv = S && stObr().vyhPovolene;
      if (!NAST.zap) {
        bar.innerHTML = '<button type="button" data-k="master">Itinerár vypnutý · zapnúť</button>' + (window.DpbPomoc ? '<button type="button" class="it-pom" aria-label="Pomoc k itinerárom">?</button>' : "");
        bar.hidden = !o.viditelny; podrzani(); return;
      }
      var def = [["obratisko", "Obratiská", ["obratisko"]], ["vyhybka", "Výhybky", ["vyhybka"]], ["prestavka", "Prestávky", ["prestavka", "po_prestavke"]], ["striedanie", "Striedanie", ["striedanie", "odovzdanie", "prevzatie_voz", "odovzdanie_voz"]]];
      var h = "";
      def.forEach(function (d) {
        var n = pocet(d[2]);
        if (!n) return;
        if (d[0] === "vyhybka" && !pv) return;
        h += '<button type="button" data-k="' + d[0] + '" class="' + (st[d[0]] ? "on" : "") + '" aria-pressed="' + (st[d[0]] ? "true" : "false") + '">' + d[1] + " <i>" + n + "</i></button>";
      });
      if (h && window.DpbPomoc) h += '<button type="button" class="it-pom" aria-label="Pomoc k itinerárom">?</button>';
      bar.innerHTML = h;
      bar.hidden = !h || !o.viditelny;
      podrzani();
    }
    // ťuknutie = prepnúť, dlhé podržanie = okno s nastaveniami (rovnaké ako v Nastaveniach)
    function podrzani() {
      [].slice.call(bar.querySelectorAll("button[data-k]")).forEach(function (b) {
        window.DpbPomocne.podrz(b, function () { chip(b.getAttribute("data-k")); }, function () { if (S && S.nastavenia) S.nastavenia(); });
      });
    }
    function vloz() {
      if (o.mrtvy || !o.kroky) return;
      if (o.mo) o.mo.disconnect();
      [].slice.call(obsah.querySelectorAll(".it-x,.it-sub")).forEach(function (e) { e.remove(); });
      var st = stav();
      obsah.classList.toggle("it-bez-kolaje", !!st.obratisko);   // koľaj má vlastný riadok, odznak pri zastávke netreba
      var riadky = [].slice.call(obsah.querySelectorAll(".grafikon-row")).map(function (r) { var c = r.querySelector(".g-time"); return { r: r, t: c ? sek(c.textContent) : null }; }).filter(function (x) { return x.t != null; });
      o.kroky.forEach(function (x) {
        var druh = ({ odovzdanie: "striedanie", prevzatie_voz: "striedanie", odovzdanie_voz: "striedanie", po_prestavke: "prestavka" })[x.druh] || x.druh;
        if (!st[druh]) return;
        if (["obratisko", "vyhybka", "prestavka", "striedanie"].indexOf(druh) < 0) return;
        var pred = null, po = null;
        var predI = -1;
        for (var i = 0; i < riadky.length; i++) { if (riadky[i].t > x.t) { po = riadky[i].r; break; } pred = riadky[i].r; predI = i; }
        // viac zastávok s rovnakým časom (napr. Dp a Depo Krasňany o 14:36): výhybka patrí pod tú, ktorej názov sedí
        if (pred && x.miesto && (druh === "vyhybka" || druh === "obratisko")) {
          var nm = function (t) { return String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, ""); };
          var cielNm = nm(x.miesto);
          for (var q = predI; q >= 0 && riadky[q].t === riadky[predI].t; q--) {
            var sn = riadky[q].r.querySelector(".g-stop");
            if (sn && nm(sn.textContent) === cielNm) { pred = riadky[q].r; break; }
          }
        }
        var d = document.createElement("div");
        if (druh === "vyhybka" || druh === "obratisko") {
          if (!pred && !po) return;
          d.className = "it-sub" + (druh === "obratisko" ? " ob" : "");
          d.textContent = (druh === "vyhybka" ? "⤳ " : "⟲ ") + window.DpbVycvikKroky.itText(x).hlavny;
          if (!pred) { po.parentNode.insertBefore(d, po); return; }   // pred prvou zastávkou (napr. výjazd z depa): riadok ide nad ňu
          var kam = pred.nextSibling; while (kam && kam.classList && kam.classList.contains("it-sub")) kam = kam.nextSibling;
          pred.parentNode.insertBefore(d, kam);
          return;
        }
        d.className = "it-x " + (druh === "prestavka" ? "pr" : "st");
        var tx = window.DpbVycvikKroky.itText(x), hlav = esc(tx.hlavny), pod = esc(tx.pod);
        d.innerHTML = '<span class="t">' + esc(x.cas) + "</span><span>" + hlav + (pod ? "<small>" + pod + "</small>" : "") + "</span>";
        if (po) po.parentNode.insertBefore(d, po); else obsah.appendChild(d);
      });
      if (o.mo) o.mo.observe(obsah, { childList: true });
    }
    function obnov() { kresliBar(); vloz(); }

    function chip(k) {
      if (k === "master") { NAST.zap = true; uloz(); obnov(); return; }
      var st = stav();
      if (lok && (k === "obratisko" || k === "vyhybka")) { if (k === "obratisko") L.obr = !L.obr; else L.vyh = !L.vyh; obnov(); return; }
      if (k === "obratisko" && S) S.nastav(!st.obratisko, st.vyhybka);
      else if (k === "vyhybka" && S) S.nastav(st.obratisko, !st.vyhybka);
      else if (k === "prestavka") { NAST.prest = !NAST.prest; uloz(); obnov(); }
      else if (k === "striedanie") { NAST.strieda = !NAST.strieda; uloz(); obnov(); }
      if (k === "obratisko" || k === "vyhybka") {
        if (S && S.priprav) S.priprav(service);
        if (window._showToast && S) { var n = S.stav(); window._showToast(n.obr || n.vyh ? "Okná sa ukážu, keď nebude otvorený grafikon" : "Okná vypnuté", 2200); }
      }
    }
    bar.addEventListener("click", function (e) {
      if (e.target.closest && e.target.closest(".it-pom")) { if (window.DpbPomoc) window.DpbPomoc.spusti("itinerar"); }
    });
    var onZmena = function () { kresliBar(); vloz(); };
    document.addEventListener("dpb-obratisko-zmena", onZmena);
    o.mo = new MutationObserver(function () { clearTimeout(o._t); o._t = setTimeout(function () { if (!o.mrtvy) vloz(); }, 80); });
    o.mo.observe(obsah, { childList: true });
    o.zrus = function () { o.mrtvy = true; document.removeEventListener("dpb-obratisko-zmena", onZmena); try { o.mo.disconnect(); } catch (e) {} bar.remove(); obsah.classList.remove("it-bez-kolaje"); [].slice.call(obsah.querySelectorAll(".it-x,.it-sub")).forEach(function (e) { e.remove(); }); if (akt === o) akt = null; };
    o.ukaz = function (cp) { o.viditelny = !!cp; bar.hidden = !cp || !bar.innerHTML; };

    window.DpbVycvik._vstup(service).then(function (v) {
      if (o.mrtvy) return;
      o.kroky = window.DpbVycvikKroky.zostav(v) || [];
      obnov();
    }).catch(function () {});
    return o;
  }

  function zobrazeny() { return !!(NAST.zap && akt && !akt.mrtvy && akt.gm.classList.contains("active") && akt.viditelny && akt.kroky); }
  function nast(k, v) { if (v === undefined) return !!NAST[k]; NAST[k] = !!v; uloz(); }
  window.DpbItinerar = { pripoj: pripoj, zobrazeny: zobrazeny, nast: nast };
})();
