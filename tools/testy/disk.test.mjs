// Test hľadania na Disku Google: len v nastavenom priečinku, fail-closed (js/funkcie/disk-google.js).
// Spustenie: node tools/testy/disk.test.mjs
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const PRIECINOK = "1PqCt53x0ufqrgfJ8xQFCxq6EfCAEVsffX"; // dĺžka > 10, tvar ako ID
const ulozene = { "dpb-disk-tok": JSON.stringify({ t: "tok", do: Date.now() + 3600e3 }) };
globalThis.window = globalThis;
globalThis.localStorage = { getItem: k => ulozene[k] ?? null, setItem: (k, v) => { ulozene[k] = String(v); }, removeItem: k => { delete ulozene[k]; } };
globalThis.document = { getElementById: () => null, addEventListener() {}, querySelector: () => null };
let dotazy = [];
let odpoved = { files: [] };
globalThis.fetch = async (url) => { dotazy.push(decodeURIComponent(String(url))); return { ok: true, status: 200, json: async () => odpoved, blob: async () => new Blob(["x"]) }; };

async function nacitaj(cfg, n) {
  globalThis.DPB_GOOGLE = cfg;
  const cesta = require.resolve("../../js/funkcie/disk-google.js");
  delete require.cache[cesta]; // modul sa načíta znova s novým nastavením
  require(cesta);
  return window.DpbDisk;
}

// 1) bez ID priečinka sa nehľadá nič (chyba, žiadny dotaz na Disk)
let D = await nacitaj({ clientId: "x".repeat(20), nazovSuboru: "D.csv", priecinokId: "" }, 1);
await assert.rejects(D.subor("a.pdf"), /chýba ID priečinka/);
assert.equal(dotazy.length, 0);

// 2) s ID: dotaz obsahuje priečinok; súbor BEZ údaja o priečinku sa zahodí (fail-closed)
D = await nacitaj({ clientId: "x".repeat(20), nazovSuboru: "D.csv", priecinokId: PRIECINOK }, 2);
odpoved = { files: [{ id: "f1", name: "a.pdf" }] };
await assert.rejects(D.subor("a.pdf"), /nenašiel/);
assert.ok(dotazy.at(-1).includes("'" + PRIECINOK + "' in parents"), dotazy.at(-1));

// 3) súbor z cudzieho priečinka sa zahodí
odpoved = { files: [{ id: "f2", name: "a.pdf", parents: ["cudzi"] }] };
await assert.rejects(D.subor("a.pdf"), /nenašiel/);

// 4) súbor potvrdený v priečinku sa použije
odpoved = { files: [{ id: "f3", name: "a.pdf", parents: [PRIECINOK] }] };
const b = await D.subor("a.pdf");
assert.ok(b);
console.log("Všetko v poriadku (disk)");
process.exit(0);
