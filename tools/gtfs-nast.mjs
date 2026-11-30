// Stiahne najnovší GTFS z DPB a obnoví NAST.txt.gz v aktuálnych a budúcich priečinkoch data/.
// Beží v GitHub Actions (heslo je v secrets GTFS_PASS), ručne: GTFS_PASS=… node tools/gtfs-nast.mjs
import fs from "fs"; import zlib from "zlib"; import path from "path"; import { execFileSync } from "child_process";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { buildNast } = require("./bs300-import.js");
const URL_ = "https://datasd.dpb.sk:45002/env/prod/api/data/gtfs";
const pass = process.env.GTFS_PASS;
if (!pass) { console.error("Chýba GTFS_PASS"); process.exit(1); }
const tmp = fs.mkdtempSync("/tmp/gtfs-");
const zip = path.join(tmp, "g.zip");
try {
  execFileSync("curl", ["-sS", "-f", "-m", "300", "--retry", "2", "-u", "dpb:" + pass, "-o", zip, URL_], { stdio: "inherit" });
} catch (e) { console.error("Sťahovanie GTFS zlyhalo (server nedostupný alebo odmietol spojenie)."); process.exit(2); }
execFileSync("unzip", ["-qo", zip, "stops.txt", "-d", tmp]);
const stops = fs.readFileSync(path.join(tmp, "stops.txt"), "utf8");
const koren = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..", "data");
const dnes = new Date().toISOString().slice(0, 10).replace(/-/g, "");
const priecinky = fs.readdirSync(koren).filter(d => /^\d{8}$/.test(d) && fs.existsSync(path.join(koren, d, "STANICE.ZS.gz"))).sort();
const aktualny = priecinky.filter(d => d <= dnes).pop();
const ciel = priecinky.filter(d => d >= (aktualny || priecinky[0]));
let zmenene = 0;
for (const d of ciel) {
  const f = path.join(koren, d, "NAST.txt.gz");
  const stara = fs.existsSync(f) ? zlib.gunzipSync(fs.readFileSync(f)).toString() : "";
  const zs = new TextDecoder("windows-1250").decode(zlib.gunzipSync(fs.readFileSync(path.join(koren, d, "STANICE.ZS.gz"))));
  const r = buildNast(stops, zs, stara);
  if (r.text !== stara) { fs.writeFileSync(f, zlib.gzipSync(Buffer.from(r.text), { level: 9, mtime: 0 })); zmenene++; console.log(d, "NAST obnovený:", r.pocet, "nástupíšť"); }
}
console.log(zmenene ? "Zmenených priečinkov: " + zmenene : "NAST je aktuálny, nič sa nemení.");
