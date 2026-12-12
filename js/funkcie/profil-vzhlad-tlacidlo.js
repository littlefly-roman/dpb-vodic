/* Tlačidlo „Vzhľad“ v Profile otvorí výber témy (js/funkcie/tema.js). */
(function () {
  var b = document.getElementById("profilVzhladBtn");
  if (b) b.addEventListener("click", function () { if (window.DpbTema) DpbTema.otvor(); });
})();
