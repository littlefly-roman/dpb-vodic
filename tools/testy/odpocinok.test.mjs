// Spustenie: node tools/testy/odpocinok.test.mjs
globalThis.window = globalThis;
await import("../../js/core/cas.js"); // odpocinok.js berie výpočet cez polnoc z DpbCas
await import("../../js/data/odpocinok.js");
const O = globalThis.DpbOdpocinok;
let zle = 0;
function t(nazov, ok, vysl) { const dobre = vysl.ok === ok; if (!dobre) zle++; console.log((dobre ? "OK   " : "CHYBA") + "  " + nazov + (vysl.dovod ? "  → " + vysl.dovod : "")); }
const A = (d, h, m = 0) => O.abs(d, h * 60 + m);
const praca = (d, h1, h2) => ({ od: A(d, h1), do: A(d, h2) });
const dni = (od, n) => Array.from({ length: n }, (_, i) => O.pridajDni(od, i));
// 2026-12-07 je pondelok
const PO = "2026-12-07";

// týždenný odpočinok – séria najviac 6 dní od začiatku po koniec
let p = dni(PO, 5).map((d) => praca(d, 6, 14)); // po–pi 6–14
t("sobota 6–14 po po–pi (6. deň, voľno 40 h potom) – smie", true, O.skontroluj(p, praca("2026-12-12", 6, 14)));
t("sobota aj nedeľa po po–pi (7 dní) – nesmie", false, O.skontroluj(p.concat([praca("2026-12-12", 6, 14)]), praca("2026-12-13", 6, 14)));
p = dni(PO, 6).map((d) => praca(d, 6, 14));
t("nedeľa po po–so (7. deň) – nesmie", false, O.skontroluj(p, praca("2026-12-13", 6, 14)));
p = dni("2026-12-10", 6).map((d) => praca(d, 6, 14)); // št–st cez hranicu týždňa
t("št–st (6 dní), 7. deň štvrtok – nesmie", false, O.skontroluj(p, praca("2026-12-16", 6, 14)));
t("št–st (6 dní), pridať predtým stredu (7 dní) – nesmie", false, O.skontroluj(p, praca("2026-12-09", 6, 14)));
p = [...dni("2026-12-10", 4)].map((d) => praca(d, 6, 14)); // št,pi,so,ne
t("št–ne (4 dni), pondelok = 5. deň – smie", true, O.skontroluj(p, praca("2026-12-14", 6, 14)));
t("št–ne (4 dni) + po, utorok = 6. deň – smie", true, O.skontroluj(p.concat([praca("2026-12-14", 6, 14)]), praca("2026-12-15", 6, 14)));
t("série 6 dní a voľno 2 dni, ďalšia séria sa nezlieva", true, O.skontroluj(dni(PO, 6).map((d) => praca(d, 6, 14)), praca("2026-12-15", 6, 14)));
// denný odpočinok
t("medzi službami 12 h – ok", true, O.skontroluj([praca("2026-12-07", 6, 14)], { od: A("2026-12-08", 2), do: A("2026-12-08", 10) }));
t("medzi službami 8 h – skrátený, ale ok", true, O.skontroluj([praca("2026-12-07", 6, 14)], { od: A("2026-12-07", 22), do: A("2026-12-08", 6) }) && O.skontroluj([praca("2026-12-06", 14, 22)], { od: A("2026-12-07", 6), do: A("2026-12-07", 14) }));
t("medzi službami 5 h – nesmie", false, O.skontroluj([praca("2026-12-06", 14, 22)], { od: A("2026-12-07", 3), do: A("2026-12-07", 11) }));
// neznáme dni
const znami = O.znameDni({ 1: [{ datum: "2026-12-07" }, { datum: "2026-12-08" }] }, 1);
const nz = O.neznameDni(znami, "2026-12-08", "2026-12-01");
t("neznáme dni: 15-dňové okolie bez 2 známych → 13", nz.length === 13, { ok: true, dovod: nz.length + " neznámych" });
if (nz.length !== 13) { zle++; }
console.log(zle ? "\nZLE: " + zle : "\nVšetko v poriadku");
process.exit(zle ? 1 : 0);
