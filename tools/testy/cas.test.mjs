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
console.log("Všetko v poriadku (cas)");
