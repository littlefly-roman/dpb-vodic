/* =============================================================
   core/pomocne.js — spoločné pomocné funkcie (jediné miesto, žiadne kópie v moduloch)
   Načítava sa ako prvý skript; moduly ich preberajú z window.DpbPomocne.
   - kluc(date) / dnes()  kľúč dňa "RRRR-MM-DD" (miestny čas)
   - esc(text)            ošetrenie textu pre vloženie do HTML
   - el(tag, css, text)   rýchle vytvorenie prvku
   - toMin("H:MM")        čas na minúty od polnoci
   - bez(text)            text bez diakritiky, malými písmenami (na vyhľadávanie)
   - ls(kľúč[, hodnota])  localStorage s JSON (bez výnimiek)
   - podrz(prvok, ťuk, dlhé)  ťuknutie a podržanie (550 ms) na jednom tlačidle
   - vodic() / sluzbyDna(rid, kluc)  prihlásený vodič a služby dňa
============================================================= */
window.DpbPomocne = (function () {
  function kluc(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function dnes() { return kluc(new Date()); }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  }

  function el(tag, css, text) {
    var e = document.createElement(tag);
    if (css) e.style.cssText = css;
    if (text != null) e.textContent = text;
    return e;
  }

  function toMin(t) {
    if (!t) return 0;
    var p = String(t).split(":");
    return parseInt(p[0] || 0, 10) * 60 + parseInt(p[1] || 0, 10);
  }

  function bez(s) {
    return String(s == null ? "" : s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  }

  function ls(k, v) {
    try {
      if (v === undefined) return JSON.parse(localStorage.getItem(k) || "null");
      localStorage.setItem(k, JSON.stringify(v));
    } catch (e) {}
    return null;
  }

  function podrz(b, tap, dlhe) {
    var tm = null, pot = false, x0 = 0, y0 = 0;
    var zrus = function () { if (tm) { clearTimeout(tm); tm = null; } };
    b.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      x0 = e.clientX; y0 = e.clientY; pot = false; zrus();
      tm = setTimeout(function () { tm = null; pot = true; try { if (navigator.vibrate) navigator.vibrate(30); } catch (er) {} dlhe(); }, 550);
    });
    b.addEventListener("pointermove", function (e) { if (tm && (Math.abs(e.clientX - x0) > 8 || Math.abs(e.clientY - y0) > 8)) zrus(); });
    ["pointerup", "pointercancel", "pointerleave"].forEach(function (n) { b.addEventListener(n, zrus); });
    b.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    b.addEventListener("click", function (e) { e.stopPropagation(); if (pot) { pot = false; e.preventDefault(); return; } tap(e); });
  }

  function vodic() {
    var rid = window.appState && window.appState.currentDriver;
    var d = (window.DPBData ? window.DPBData.getDrivers() : []).filter(function (x) { return String(x.rid) === String(rid); })[0];
    return { rid: rid, meno: d ? d.meno : String(rid || "") };
  }

  function sluzbyDna(rid, key) {
    var st = window.appState;
    if (st && st.servicesByDate && st.servicesByDate[key]) return st.servicesByDate[key];
    return window.DPBData ? window.DPBData.getServicesForDate(rid, key) : [];
  }

  return { kluc: kluc, dnes: dnes, esc: esc, el: el, toMin: toMin, bez: bez, ls: ls, podrz: podrz, vodic: vodic, sluzbyDna: sluzbyDna };
})();
