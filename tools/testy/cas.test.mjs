// Test časových pomocných funkcií (js/core/cas.js). Spustenie: node tools/testy/cas.test.mjs
import assert from "node:assert/strict";
globalThis.window = globalThis;
await import("../../js/core/pomocne.js").catch(() => {});
window.DpbPomocne = window.DpbPomocne || { kluc: () => "" };
await import("../../js/core/cas.js");
const C = window.DpbCas;
// bežný úsek
assert.equal(C.dlzkaMin(6 * 60, 14 * 60), 480);
// cez polnoc: 22:00–06:00 = 8 hodín
assert.equal(C.dlzkaMin(22 * 60, 6 * 60), 480);
// rovnaký začiatok aj koniec = celý deň (pravidlo „<=“ ako doteraz v exporte)
assert.equal(C.dlzkaMin(300, 300), 1440);
assert.equal(C.koniecPoPolnoci(23 * 60, 1 * 60), 25 * 60);
assert.equal(C.koniecPoPolnoci(60, 120), 120);
// pôvodné vzorce z export.js dávajú rovnaké výsledky pre všetky minúty (rovnosť dôkazom)
for (let a = 0; a < 1440; a += 7) for (let b = 0; b < 1440; b += 11) {
  assert.equal(C.dlzkaMin(a, b), b <= a ? b + 1440 - a : b - a);
  let d = b; if (d <= a) d += 1440;
  assert.equal(C.koniecPoPolnoci(a, b), d);
}
// skoré ráno po poludní = zajtra (ako doteraz v odpocet.js a obratisko.js)
assert.equal(C.skoreRanoDnes(3 * 3600, 13 * 3600), 3 * 3600 + 86400);
assert.equal(C.skoreRanoDnes(3 * 3600, 11 * 3600), 3 * 3600);
assert.equal(C.skoreRanoDnes(5 * 3600, 13 * 3600), 5 * 3600);
// sekundy a rovnaké časy
assert.equal(C.koniecPoPolnoci(79200, 21600, 86400), 108000);
assert.equal(C.koniecPoPolnoci(100, 100, 86400), 86500);
// casPoCase: rovnaký čas = 0 posun, skorší = po polnoci
assert.equal(C.casPoCase(300, 300), 300);
assert.equal(C.casPoCase(300, 299), 299 + 1440);
for (let a = 0; a < 1440; a += 13) for (let b = 0; b < 1440; b += 17) {
  assert.equal(C.casPoCase(a, b), b < a ? b + 1440 : b);
  assert.equal(C.casPoCase(a * 60, b * 60, 86400), b * 60 < a * 60 ? b * 60 + 86400 : b * 60);
}
console.log("Všetko v poriadku (cas)");
