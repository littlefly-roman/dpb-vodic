// Test práv: bez načítaného PRAVA.csv sú citlivé funkcie (Hľadať, Koho stretávam, VS) skryté, bežné ostávajú dostupné.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const ulozisko = {};
globalThis.localStorage = { getItem: (k) => (k in ulozisko ? ulozisko[k] : null), setItem: (k, v) => { ulozisko[k] = String(v); }, removeItem: (k) => { delete ulozisko[k]; } };
globalThis.document = { addEventListener() {}, dispatchEvent() {}, querySelector() { return null; }, getElementById() { return null; } };
globalThis.Event = class { constructor(n) { this.type = n; } };
globalThis.window = globalThis;
globalThis.appState = { currentDriver: "8803" };
createRequire(import.meta.url)("../../js/funkcie/prava.js");
const P = window.DpbPrava;

// 1) PRAVA.csv sa nenačítal
for (const f of ["hladat", "stretnutia", "vs", "vodic_cp", "statistika", "vycvik"]) assert.equal(P.moze(f), false, f + " musí byť bez práv skryté");
for (const f of ["zmena_sluzby"]) assert.equal(P.moze(f), true, f + " ostáva ako doteraz");
assert.equal(P.vsetkyVolne(), false);
assert.equal(P.vyhybky(), false);

// 2) PRAVA.csv načítaný: platí to, čo je v ňom
assert.equal(P.nastav("SUBJEKT;hladat;stretnutia;vs\n*;1;;\n", false), true);
assert.equal(P.moze("hladat"), true);
assert.equal(P.moze("stretnutia"), false);
assert.equal(P.moze("vs"), false);
// 3) Výcvik: len s výslovným 1 v stĺpci vycvik; starý súbor bez stĺpca nedá právo nikomu
assert.equal(P.moze("vycvik"), false, "starý PRAVA.csv bez stĺpca vycvik");
assert.equal(P.nastav("SUBJEKT;vycvik\n*;\nos:8803;1\n", false), true);
assert.equal(P.moze("vycvik"), true, "povolený konkrétny vodič");
globalThis.appState = { currentDriver: "1111" };
assert.equal(P.moze("vycvik"), false, "iný vodič ho nemá");
assert.ok(P.FUNKCIE.includes("vycvik"));
console.log("Všetko v poriadku (prava)");
