/* Vždy len jedno viditeľné tlačidlo „Zavrieť“: to, ktoré patrí oknu navrchu.
   Ak je tlačidlo stránky pod oknom (alebo pod inou stránkou), prekrýva ho iný prvok – takému tlačidlu sa nastaví
   trieda zavri-pod (visibility:hidden) a vráti sa, keď sa okno zatvorí. Nič nemení vo funkciách ani v dátach. */
(function () {
  "use strict";
  var plan = 0, bezi = false;
  function kandidat(e) {
    var t = (e.textContent || "").trim(), a = e.getAttribute("aria-label") || "";
    return t === "Zavrieť" || t === "✕" || a === "Zavrieť" || (t.indexOf("Zavrieť") === 0 && t.length < 40);
  }
  function prepocitaj() {
    plan = 0; bezi = true;
    var vsetky = [].slice.call(document.querySelectorAll("button, [role=button]")).filter(kandidat);
    vsetky.forEach(function (e) { e.classList.remove("zavri-pod"); });
    var vh = window.innerHeight, vw = window.innerWidth, skryt = [];
    vsetky.forEach(function (e) {
      var r = e.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || r.bottom <= 0 || r.top >= vh || r.right <= 0 || r.left >= vw) return;
      var cs = getComputedStyle(e);
      if (cs.visibility === "hidden" || cs.display === "none") return;
      var x = Math.min(vw - 1, Math.max(0, r.left + r.width / 2)), y = Math.min(vh - 1, Math.max(0, r.top + r.height / 2));
      var t = document.elementFromPoint(x, y);
      if (t && t !== e && !e.contains(t) && !t.contains(e)) skryt.push(e);
    });
    skryt.forEach(function (e) { e.classList.add("zavri-pod"); });
    setTimeout(function () { bezi = false; }, 0);
  }
  function odloz() { if (bezi || plan) return; plan = setTimeout(prepocitaj, 120); }
  new MutationObserver(function () { odloz(); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "hidden"] });
  window.addEventListener("resize", odloz);
  document.addEventListener("transitionend", odloz, true);
  odloz();
})();
