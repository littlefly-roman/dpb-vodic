/* Uložená téma (svetlá/tmavá) sa nastaví hneď pri štarte, ešte pred vykreslením, aby stránka nezablikala.
   Je to samostatný súbor, lebo Content-Security-Policy nepovoľuje skripty priamo v HTML. */
(function () {
  try {
    var t = localStorage.getItem("dpb_theme");
    if (t === "dark" || t === "light")
      document.documentElement.setAttribute("data-theme", t);
  } catch (e) {}
})();
