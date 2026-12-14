// Prestávka zo statickej tabuľky sa ukáže len, ak v ten deň jazdí striedač. Spustenie: node tools/testy/prestavky-striedac.test.mjs
import assert from "node:assert/strict";
globalThis.window = globalThis;
await import("../../js/data/karta-z-useku.js");
const toMin = (t) => { const p = String(t || "").split(":"); return (+p[0] || 0) * 60 + (+p[1] || 0); };
const str = { "4/35|1": [{ od: "15:59", k: [{ kurz: "4/5", prebera: "16:04", odovzdava: "16:42" }], z: "Trnavské mýto" }] };
const mk = (strDen) => {
  const sluzba = { vzor: "SLUŽBA", kurz: "4/5", od: "14:22", do: "23:30", od_min: 862, do_min: 1410 };
  const modely = { A: [{ datum: "2026-12-14", karty: [sluzba] }] };
  if (strDen) modely.B = [{ datum: "2026-12-14", karty: [{ vzor: "STRIEDAČ", kurz: "4/35", od: "15:59", do: "19:25", od_min: 959, do_min: 1165 }] }];
  window.DpbKartaZUseku.pridajPrestavky(modely, { A: "Vodič A", B: "Striedač B" }, str, () => 1, toMin);
  return sluzba;
};
// striedač jazdí → prestávka aj s menom
let s = mk(true);
assert.equal(s["prestávka"].length, 1);
assert.equal(s["prestávka"][0].str_meno, "Striedač B");
// striedač v tento deň nejazdí (zastaraná tabuľka) → žiadna prestávka
s = mk(false);
assert.equal(s["prestávka"], undefined);
console.log("OK prestavky-striedac");
