import { createRequire } from "module";
const require = createRequire(import.meta.url);
const Z = require("../../js/funkcie/ziadosti-sprava.js");
let chyby = 0;
function ok(c, t) { if (!c) { chyby++; console.log("CHYBA:", t); } }
const T = (s) => new Date(s).getTime();           // lokálny čas
const teraz = T("2026-12-07T10:00:00");           // pondelok
const jeVD = (d) => d <= "2026-12-10";            // dispečing je do štvrtka
ok(Z.kdeRiesi("2026-12-08", teraz, jeVD) === "vypravca", "zajtra v D → výpravca");
ok(Z.kdeRiesi("2026-12-10", teraz, jeVD) === "vypravca", "posledný deň D → výpravca");
ok(Z.kdeRiesi("2026-12-23", teraz, jeVD) === "operator", "23.12. mimo D → operátor");
ok(Z.kdeRiesi("2026-12-07", teraz, jeVD) === "vypravca", "dnes pred termínom → výpravca");
ok(Z.kdeRiesi("2026-12-06", teraz, jeVD) === "operator", "nedeľa, v pondelok o 10:00: termín (pondelok 6:00) prešiel → operátor");
ok(Z.kdeRiesi("2026-12-04", T("2026-12-07T05:00:00"), jeVD) === "vypravca", "piatok, pondelok 5:00 → výpravca");
ok(Z.kdeRiesi("2026-12-04", T("2026-12-07T06:00:00"), jeVD) === "operator", "piatok, pondelok 6:00 → operátor");
ok(Z.kdeRiesi("2026-12-03", T("2026-12-07T05:00:00"), jeVD) === "operator", "štvrtok, v pondelok 5:00 → operátor (termín bol piatok 6:00)");
ok(Z.vidi("vypravca", "vypravca") && !Z.vidi("vypravca", "operator"), "výpravca vidí len D");
ok(Z.vidi("operator_dopravy", "vypravca") && Z.vidi("veduci", "operator") && Z.vidi("admin", "vypravca"), "nadriadení vidia všetko");
ok(!Z.vidi("vodic", "vypravca"), "vodič nevidí");
ok(Z.smieRiesit("vypravca", "vypravca") && !Z.smieRiesit("vypravca", "operator"), "výpravca rieši len D");
ok(!Z.smieRiesit("operator_dopravy", "vypravca"), "operátor D neriešia");
ok(Z.smieRiesit("operator_dopravy", "operator") && Z.smieRiesit("hlavny_vypravca", "operator"), "operátor a hlavný výpravca riešia S");
ok(!Z.smieRiesit("veduci", "operator") && !Z.smieRiesit("admin", "operator") && !Z.smieRiesit("admin", "vypravca"), "vedúci a admin neriešia");
let log = [];
const vod = { cislo: "8803", meno: "Roman", rola: "vodic" };
let r = Z.vytvor(log, "z1", "prijata", vod, { typ: "zmena_stavu", den: "2026-12-08", polia: { stav: "Dovolenka" } }, T("2026-12-07T09:00:00"));
ok(r.ok, "prijatie"); log.push(r.zaznam);
r = Z.vytvor(log, "z2", "prijata", vod, { typ: "sluzba", den: "2026-12-23" }, T("2026-12-07T09:05:00")); log.push(r.zaznam);
r = Z.vytvor(log, "z3", "prijata", vod, { typ: "sluzba", den: "2026-12-09" }, T("2026-12-07T09:06:00")); log.push(r.zaznam);
let z = Z.zoznam(log, teraz, jeVD);
ok(z.length === 3 && z[0].stav === "v_rieseni", "zoznam, predvolene v riešení");
ok(z.filter((x) => x.kde === "operator").length === 1, "jedna žiadosť pre operátora");
const vyp = { cislo: "1", meno: "Výpravca", rola: "vypravca" }, op = { cislo: "2", meno: "Operátor", rola: "operator_dopravy" };
ok(!Z.vytvor(log, "z2", "vyhovena", vyp, {}, teraz, "operator").ok, "výpravca nevybaví S žiadosť");
ok(!Z.vytvor(log, "z1", "vyhovena", op, {}, teraz, "vypravca").ok, "operátor nevybaví D žiadosť");
ok(!Z.vytvor(log, "z1", "vyhovena", vyp, { poznamka: "ok" }, teraz, "vypravca").ok, "výpravca nedá dovolenku (zmena stavu)");
r = Z.vytvor(log, "z1", "vyhovena", vyp, { vysledok: Z.NEURCENA }, teraz, "vypravca"); ok(r.ok, "výpravca zapíše neurčenú neprítomnosť"); log.push(r.zaznam);
ok(Z.textStavu(Z.zoznam(log, teraz, jeVD)[0]) === "Neurčená neprítomnosť", "text stavu");
ok(Z.popisVyhovenia("zmena_stavu", "vypravca") === "Zapísať neurčenú neprítomnosť" && Z.popisVyhovenia("sluzba", "vypravca") === "Vyhovieť" && Z.popisVyhovenia("zmena_stavu", "operator_dopravy") === "Vyhovieť", "popis tlačidla");
ok(!Z.vytvor(log, "z1", "zamietnuta", vyp, {}, teraz, "vypravca").ok, "druhýkrát sa nedá");
r = Z.vytvor(log, "z3", "vyhovena", vyp, {}, teraz, "vypravca"); ok(r.ok, "výpravca vyhovie žiadosti o službu"); log.push(r.zaznam);
z = Z.zoznam(log, teraz, jeVD);
ok(z.filter((x) => !x.vybavena).length === 1 && z.filter((x) => x.vybavena).length === 2, "vybavená ostáva v evidencii");
const radene = Z.zoznam(log.slice(0, 3), teraz, jeVD).filter((x) => !x.vybavena).sort(Z.predvolene).map((x) => x.id);
ok(radene[0] === "z1" && radene[1] === "z3" && radene[2] === "z2", "najbližší termín je hore");
if (chyby) { console.log("Chýb: " + chyby); process.exit(1); } else console.log("Všetko v poriadku (ziadosti-sprava)");
