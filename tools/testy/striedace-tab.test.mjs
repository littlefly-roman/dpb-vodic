// Striedači podľa dátumu: nové dáta platia od svojho dátumu, pred ním stará tabuľka. Spustenie: node tools/testy/striedace-tab.test.mjs
import assert from "node:assert/strict";
globalThis.window = globalThis;
window.DPB_STATIC = { str: { "4/35|1": [{ od: "15:59", k: [{ kurz: "4/5", prebera: "16:04", odovzdava: "16:42" }], z: "stará" }] } };
window.STRIEDACE_CP = { "20261213": { "4/35|1": [{ od: "15:59", k: [{ kurz: "4/9", prebera: "17:00", odovzdava: "17:40" }], z: "nová" }] }, "20270101": { "4/35|1": [{ od: "15:59", k: [], z: "novšia" }] } };
await import("../../js/data/striedace-tab.js");
const T = window.DpbStriedace.tab;
assert.equal(T("2026-12-12")["4/35|1"][0].z, "stará");   // pred novými dátami
assert.equal(T("2026-12-13")["4/35|1"][0].z, "nová");    // od dátumu PDF
assert.equal(T("2026-12-14")["4/35|1"][0].k[0].kurz, "4/9"); // nezmieša sa so starou
assert.equal(T("2027-02-01")["4/35|1"][0].z, "novšia");  // najnovšie platné
await import("../../js/data/karta-z-useku.js");
const toMin = (t) => { const p = String(t || "").split(":"); return (+p[0] || 0) * 60 + (+p[1] || 0); };
const sl = (d) => ({ datum: d, karty: [{ vzor: "SLUŽBA", kurz: "4/9", od: "14:00", do: "23:00", od_min: 840, do_min: 1380 }] });
const strd = (d) => ({ datum: d, karty: [{ vzor: "STRIEDAČ", kurz: "4/35", od: "15:59", do: "19:25", od_min: 959, do_min: 1165 }] });
const modely = { A: [sl("2026-12-12"), sl("2026-12-14")], B: [strd("2026-12-12"), strd("2026-12-14")] };
window.DpbKartaZUseku.pridajPrestavky(modely, { A: "A", B: "B" }, window.DpbStriedace.tab, () => 1, toMin);
assert.equal(modely.A[0].karty[0]["prestávka"], undefined);                 // 12.12.: stará tabuľka má 4/5, nie 4/9
assert.equal(modely.A[1].karty[0]["prestávka"][0].str_meno, "B");           // 14.12.: nová tabuľka
console.log("OK striedace-tab");
