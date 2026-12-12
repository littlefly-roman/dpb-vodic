// Stráž proti opätovnému rozmnoženiu výpočtu „cez polnoc“: mimo js/core/cas.js nesmie byť
// ručné „+= 1440“ / „+= 86400“ pri porovnaní koncov. Výnimky sú vypísané nižšie aj s dôvodom.
// Spustenie: node tools/testy/cas-duplicity.test.mjs
import fs from "node:fs";
import path from "node:path";
const VYNIMKY = {
  "js/funkcie/kurz-obsadenie.js": "po polnoci (do 4:00) patrí k predchádzajúcemu dňu služby (iné pravidlo, bez „teraz“)",
  "js/funkcie/grafikon-kurz.js": "posun času jazdy o deň podľa polohy voči začiatku služby (nie porovnanie koncov)",
  "js/funkcie/karta-nove.js": "posun času o deň len pri jazde, ktorá ešte beží (nie porovnanie koncov)",
  "js/funkcie/vykaz.js": "posun celého úseku o deň pri hľadaní okna nočnej práce (cyklus), nie porovnanie koncov",
  "js/data/os-vodica.js": "korekcia s ďalším vedľajším efektom (zlý dátum konca)",
  "js/data/odpocinok.js": "iba komentár",
};
const rx = /\+=\s*(1440|86400)\b/;
let zle = 0;
(function chod(d) {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, f.name);
    if (f.isDirectory()) { if (!/raw/.test(f.name)) chod(p); continue; }
    if (!p.endsWith(".js") || p === path.join("js", "core", "cas.js")) continue;
    const rel = p.split(path.sep).join("/");
    if (VYNIMKY[rel]) continue;
    fs.readFileSync(p, "utf8").split("\n").forEach((l, i) => {
      if (rx.test(l)) { console.log("CHYBA  " + rel + ":" + (i + 1) + "  " + l.trim().slice(0, 90)); zle++; }
    });
  }
})("js");
if (zle) { console.log("\nRučný výpočet cez polnoc mimo js/core/cas.js — použi window.DpbCas.koniecPoPolnoci / casPoCase."); process.exit(1); }
console.log("Všetko v poriadku (cas-duplicity)");
