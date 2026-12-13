// Každý priečinok grafikonu v data/ musí byť v zozname dataFolders v js/app/stav.js (inak ho appka nepoužije).
import fs from "node:fs";
import path from "node:path";
const koren = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const priecinky = fs.readdirSync(path.join(koren, "data"), { withFileTypes: true })
  .filter((f) => f.isDirectory() && /^\d{8}/.test(f.name)).map((f) => f.name).sort();
const src = fs.readFileSync(path.join(koren, "js/app/stav.js"), "utf8");
const m = src.match(/dataFolders: \[([\s\S]*?)\]/);
const zoznam = [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]).sort();
const chyba = priecinky.filter((n) => !zoznam.includes(n));
const navyse = zoznam.filter((n) => !priecinky.includes(n));
if (chyba.length || navyse.length) {
  console.error("Zoznam dataFolders nesedí s data/. Chýba:", chyba.join(", ") || "-", "· Navyše:", navyse.join(", ") || "-", "→ spusti node tools/pwa-build.mjs");
  process.exit(1);
}
console.log("Všetko v poriadku (" + priecinky.length + " priečinkov grafikonu)");
