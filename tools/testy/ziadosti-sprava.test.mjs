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
ok(!Z.vytvor(log, "z1", "vyhovena", vyp, {}, teraz, "vypravca").ok, "výpravca nevybaví zmenu stavu");
ok(!Z.vytvor(log, "z1", "zamietnuta", vyp, {}, teraz, "vypravca").ok, "výpravca nezamietne zmenu stavu, ktorá nie je dovolenka ani voľno");
{ let l2 = [Z.vytvor([], "zd", "prijata", vod, { typ: "zmena_stavu", den: "2026-12-08", polia: { kod: "dovolenka" } }, teraz).zaznam, Z.vytvor([], "zv", "prijata", vod, { typ: "zmena_stavu", den: "2026-12-08", polia: { kod: "volno" } }, teraz).zaznam, Z.vytvor([], "zp", "prijata", vod, { typ: "zmena_stavu", den: "2026-12-08", polia: { kod: "pn" } }, teraz).zaznam];
  ok(Z.vytvor(l2, "zd", "zamietnuta", vyp, {}, teraz, "vypravca").ok, "výpravca zamietne dovolenku");
  ok(Z.vytvor(l2, "zv", "zamietnuta", vyp, {}, teraz, "vypravca").ok, "výpravca zamietne voľno");
  ok(!Z.vytvor(l2, "zp", "zamietnuta", vyp, {}, teraz, "vypravca").ok, "výpravca nezamietne PN");
  ok(!Z.vytvor(l2, "zd", "vyhovena", vyp, { stavKod: "1" }, teraz, "vypravca").ok, "výpravca dovolenku nepovolí");
  ok(Z.vytvor(l2, "zp", "odovzdana", vyp, {}, teraz, "vypravca").ok, "PN výpravca eviduje (odovzdá)"); }
ok(!Z.vytvor(log, "z3", "odovzdana", vyp, {}, teraz, "vypravca").ok, "odovzdať sa dá len zmena stavu");
ok(!Z.vytvor(log, "z1", "odovzdana", op, {}, teraz, "operator").ok, "odovzdáva výpravca");
r = Z.vytvor(log, "z1", "odovzdana", vyp, {}, teraz, "vypravca"); ok(r.ok, "výpravca odovzdá"); log.push(r.zaznam);
ok(!Z.vytvor(log, "z1", "odovzdana", vyp, {}, teraz, "vypravca").ok, "odovzdať dvakrát nejde");
z = Z.zoznam(log, teraz, jeVD);
let z1 = z.filter((x) => x.id === "z1")[0];
ok(z1.kde === "operator" && !z1.vybavena && z1.odovzdana, "po odovzdaní je u operátora a nevybavená");
ok(Z.vidiZ("vypravca", z1) && Z.skrytaPreRolu("vypravca", z1) && !Z.skrytaPreRolu("operator_dopravy", z1), "výpravca ju vidí ako vybavenú, operátor ako aktívnu");
ok(Z.textStavu(z1) === "Neurčená neprítomnosť – u operátora", "text stavu");
ok(Z.smieRiesit("operator_dopravy", z1.kde) && !Z.smieRiesit("veduci", z1.kde), "operátor ju rieši, vedúci nie");
ok(!Z.vytvor(log, "z1", "vyhovena", op, { poznamka: "PN" }, teraz, z1.kde).ok, "operátor musí určiť neprítomnosť");
r = Z.vytvor(log, "z1", "vyhovena", op, { stavKod: "7", stavNazov: "Nemoc", poznamka: "PN" }, teraz, z1.kde); ok(r.ok, "operátor vybaví odovzdanú (aj keď je deň v D)"); log.push(r.zaznam);
r = Z.vytvor(log, "z3", "vyhovena", vyp, {}, teraz, "vypravca"); ok(r.ok, "výpravca vyhovie žiadosti o službu"); log.push(r.zaznam);
z = Z.zoznam(log, teraz, jeVD);
ok(z.filter((x) => !x.vybavena).length === 1 && z.filter((x) => x.vybavena).length === 2, "vybavené ostávajú v evidencii");
const radene = Z.zoznam(log.slice(0, 3), teraz, jeVD).filter((x) => !x.vybavena).sort(Z.predvolene).map((x) => x.id);
ok(radene[0] === "z1" && radene[1] === "z3" && radene[2] === "z2", "najbližší termín je hore");
{ // druhá úroveň zoradenia: v rámci jedného dňa najskôr odoslaná je hore (first in, first on list)
  let l3 = [];
  [["a", "2026-12-09", "09:30"], ["b", "2026-12-09", "09:10"], ["c", "2026-12-08", "11:00"], ["d", "2026-12-09", "09:20"]].forEach(([id, den, h]) => l3.push(Z.vytvor(l3, id, "prijata", vod, { typ: "sluzba", den }, T("2026-12-07T" + h + ":00")).zaznam));
  const ord = Z.zoznam(l3, teraz, jeVD).sort(Z.predvolene).map((x) => x.id).join("");
  ok(ord === "cbda", "poradie: najbližší deň hore, v rámci dňa najstaršia žiadosť hore (" + ord + ")");
}
if (chyby) { console.log("Chýb: " + chyby); process.exit(1); } else console.log("Všetko v poriadku (ziadosti-sprava)");
