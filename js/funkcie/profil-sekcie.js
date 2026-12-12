// Profil: rozbalená je naraz len jedna sekcia – otvorením inej sa predošlá zavrie
(function () {
  var d = document.querySelectorAll("#profilView details.profil-sekcia");
  d.forEach(function (x) {
    x.addEventListener("toggle", function () {
      if (!x.open) return;
      d.forEach(function (y) { if (y !== x && y.open) y.open = false; });
    });
  });
})();
