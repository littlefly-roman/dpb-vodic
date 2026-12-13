#!/usr/bin/env node
/* BS300 → data/<dátum>/ v Node (to isté, čo robí tools/import-bs300.html v prehliadači).
   Použitie: node tools/bs300-import-cli.js <priečinok s rozbaleným BS300> [základný priečinok pre SMER a NAST, napr. 20261204]
   Dátum grafikonu sa berie z hashes.xml (grafikon_YYYYMMDD). Nič neprepisuje, ak priečinok už existuje (vtedy skončí s chybou). */
const fs = require("fs"), path = require("path"), zlib = require("zlib");
const I = require("./bs300-import.js");
const [, , src, zaklad] = process.argv;
if (!src) { console.error("Použitie: node tools/bs300-import-cli.js <priečinok BS300> [základ]"); process.exit(1); }
const koren = path.resolve(__dirname, "..");
const names = fs.readdirSync(src);
const hx = names.includes("hashes.xml") ? fs.readFileSync(path.join(src, "hashes.xml"), "utf8") : "";
const m = /grafikon_(\d{8})/.exec(hx);
if (!m) { console.error("V hashes.xml chýba grafikon_YYYYMMDD – neviem dátum balíka."); process.exit(1); }
const meno = m[1];
const cielDir = path.join(koren, "data", meno);
if (fs.existsSync(cielDir)) { console.error("data/" + meno + " už existuje, nepísam."); process.exit(1); }
const vstup = {}, surove = {};
names.forEach((n) => { surove[n] = fs.readFileSync(path.join(src, n)); if (/\.(JR|SM)$/i.test(n)) vstup[n.toUpperCase()] = surove[n].toString("latin1"); });
if (!Object.keys(vstup).some((k) => /\.JR$/.test(k))) { console.error("V balíku nie sú .JR súbory."); process.exit(1); }
const vyst = I.build(vstup, (s) => console.log(s));
const gz = (b) => zlib.gzipSync(b, { level: 9 });
const zapis = (rel, buf) => { const p = path.join(cielDir, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, buf); };
names.forEach((n) => { if (/\.(JR|SM)$/i.test(n) || /^(CILE\.CL|STANICE\.ZS)$/i.test(n)) zapis(n.toUpperCase() + ".gz", gz(surove[n])); });
Object.keys(vyst).forEach((k) => { const o = vyst[k]; if (k === "ZAST/_index.txt") zapis(k, Buffer.from(o, "utf8")); else zapis(k + ".gz", gz(Buffer.from(o, "latin1"))); });
const base = zaklad || fs.readdirSync(path.join(koren, "data")).filter((x) => /^\d{8}$/.test(x) && x < meno).sort().pop();
["SMER.txt.gz", "NAST.txt.gz"].forEach((nm) => {
  const p = path.join(koren, "data", base, nm);
  if (fs.existsSync(p)) { zapis(nm, fs.readFileSync(p)); console.log("Prevzaté z " + base + ": " + nm); } else console.warn("Upozornenie: " + nm + " v data/" + base + " nie je.");
});
console.log("Hotovo: data/" + meno + " (" + base + " ako základ pre SMER a NAST)");
// zoznam priečinkov v appke (stav.js) a PWA manifest sa obnovia hneď – nový grafikon sa nikdy nemá zabudnúť zapojiť
try { console.log(require("child_process").execFileSync(process.execPath, [path.join(koren, "tools", "pwa-build.mjs")], { encoding: "utf8" }).trim()); }
catch (e) { console.warn("Upozornenie: node tools/pwa-build.mjs zlyhal – spusti ho ručne:", e.message); }
