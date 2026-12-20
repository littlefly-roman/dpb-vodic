// Spustenie: node tools/testy/zastavka-live.test.mjs  (testuje čistú logiku zo zastavka-live.html)
import fs from "node:fs";
const h = fs.readFileSync(new URL("../../zastavka-live.html", import.meta.url), "utf8");
const pure = h.slice(h.indexOf("/*PURE-START*/"), h.indexOf("/*PURE-END*/"));
const { poradie, krok, rozdiel, smerOk, pridajOdchod, pridajPreslo, riadokLogu, logCsv, grafSvg, zmenyMeskania } = new Function(pure + ";return {poradie,krok,rozdiel,smerOk,pridajOdchod,pridajPreslo,riadokLogu,logCsv,grafSvg,zmenyMeskania};")();
let zle = 0;
const t = (n, c) => { if (!c) zle++; console.log((c ? "OK   " : "CHYBA") + "  " + n); };
const kody = { "000101": { nazov: "A", lat: 48.15, lon: 17.10 }, "000201": { nazov: "B", lat: 48.15, lon: 17.11 }, "000301": { nazov: "C", lat: 48.15, lon: 17.12 }, "000302": { nazov: "C", lat: 48.15003, lon: 17.12002 }, "000401": { nazov: "D", lat: 48.15, lon: 17.13 } };
const obeh = [
  { stops: [{ st: "0001", pl: "01", dep: 36000 }, { st: "0002", pl: "01", arr: 36120, dep: 36150 }, { st: "0003", pl: "01", arr: 36300 }] },
  { stops: [{ st: "0003", pl: "02", dep: 36600 }, { st: "0004", pl: "01", arr: 36800 }] },
];
const z = poradie(obeh, kody);
t("poradie A,B,C,D (konečná sa nezdvojí)", z.map((x) => x.nazov).join(",") === "A,B,C,D");
t("konečná C má príchod z 1. jazdy a odchod z 2.", z[2].arr === 36300 && z[2].dep === 36600);
const M = 1 / (111320 * Math.cos(48.15 * Math.PI / 180));
const pos = (i, off) => [z[i].lat, z[i].lon + off * M];
const s = { i: null, stala: false, zpozd: null };
let r = krok(z, s, ...pos(0, -300), 5, 35990);
t("300 m pred A: bez názvu", r.text === null && s.i === 0);
r = krok(z, s, ...pos(0, -50), 5, 35995);
t("50 m pred A za jazdy: názov, ešte nestála", r.text === "A" && !s.stala);
r = krok(z, s, ...pos(0, -5), 0, 36000);
t("státie v A: názov, stala", r.text === "A" && s.stala);
r = krok(z, s, ...pos(0, 5), 1.5, 36065);
t("rozbehnutie do 10 m: ešte názov, bez odchodu", r.text === "A" && r.odchod === null);
r = krok(z, s, ...pos(0, 15), 3, 36070);
t("za 10 m po státí: odchod s meškaním 65 s (od rozbehu)", r.odchod && r.odchod.zpozd === 65 && s.i === 0 && s.cakaj);
krok(z, s, ...pos(0, 50), 3, 36075);
t("za 30 m je odchod definitívny: ďalšia zastávka B", s.i === 1 && !s.cakaj);
t("odchod z B s meškaním: 36150+65", r.odchod.dalsiaOdchod === 36215 && r.odchod.dalsia === "B");
t("príchod do konečnej jazdy C: 36300+65", r.odchod.koniec === "C" && r.odchod.koniecPrichod === 36365);
r = krok(z, s, ...pos(1, -40), 8, 36150);
t("pred B: názov B", r.text === "B");
r = krok(z, s, ...pos(1, 40), 8, 36160);
t("B ešte v okruhu 60 m: stále názov", r.text === "B");
r = krok(z, s, ...pos(1, 100), 8, 36170);
t("B prejdená bez zastavenia: nie je obslúžená, ďalšia C po vyjdení z okruhu", r.odchod === null && r.text === null && s.i === 2);
const s2 = { i: 2, stala: true, zpozd: null };
t("odchod z C (konečná): plán je odchod 2. jazdy", krok(z, s2, ...pos(2, 40), 4, 36540).odchod.zpozd === -60);
t("predstih sa vráti záporný a koniec 2. jazdy je D", (() => { const s3 = { i: 2, stala: true }; const o = krok(z, s3, ...pos(2, 40), 4, 36540).odchod; return o.koniec === "D" && o.koniecPrichod === 36740; })());
t("rozdiel cez polnoc: 0:01 oproti 23:59", rozdiel(60, 86340) === 120 && rozdiel(86340, 60) === -120);
t("rýchlosť neznáma (null): nepočíta sa ako státie", (() => { const s4 = { i: 0, stala: false }; krok(z, s4, ...pos(0, -5), null, 36000); return s4.stala === false; })());
// tá istá zastávka sa opakuje v rôznych jazdách dňa: vyberie sa podľa aktuálneho času (nie prvý výskyt)
{
  const obeh2 = [
    { stops: [{ st: "0001", pl: "01", dep: 25200 }, { st: "0002", pl: "01", arr: 25500 }] },   // ráno
    { stops: [{ st: "0001", pl: "01", dep: 68400 }, { st: "0002", pl: "01", arr: 68700 }] },   // večer
  ];
  const zz = poradie(obeh2, kody);
  const q = { i: null, stala: false };
  krok(zz, q, zz[0].lat, zz[0].lon - 200 * M, 5, 68390);
  t("poobede sa vyberie večerná jazda (index 2), nie ranná (0)", zz.length === 4 && q.i === 2);
  const q2 = { i: null }; krok(zz, q2, zz[0].lat, zz[0].lon - 200 * M, 5, 25190);
  t("ráno sa vyberie ranná jazda", q2.i === 0);
}
// stratená poloha: na konečnej / po skrátenej jazde sa stránka sama znovu priradí k zastávke, v ktorej okruhu sa nachádza
{
  const q = { i: 0, stala: false };
  krok(z, q, ...pos(0, -300), 5, 35990);               // ide k A (i = 0)
  krok(z, q, ...pos(3, -10), 0, 36795);                // D je už v ďalšej jazde: cez koniec jazdy sa neskáče (len tlačidlom)
  t("cez koniec jazdy sa automaticky neskáče na D", q.i === 0);
}
// stratená poloha: prísne podmienky (8 zastávok, aby cieľ nebol medzi najbližšími tromi)
{
  const kk = {}, st = [];
  for (let n = 0; n < 8; n++) { kk["00" + (10 + n) + "01"] = { nazov: "S" + n, lat: 48.15, lon: 17.10 + n * 0.005 }; st.push({ st: "00" + (10 + n), pl: "01", arr: 36000 + n * 120, dep: 36030 + n * 120 }); }
  const zs = poradie([{ stops: st }], kk), P = (i, off) => [zs[i].lat, zs[i].lon + off * M];
  const mk = () => { const q = { i: 0, stala: false }; krok(zs, q, ...P(0, -300), 5, 35990); return q; };
  let q = mk(); krok(zs, q, ...P(6, -10), 5, 36720);
  t("za jazdy sa poloha nehľadá znova", q.i === 0);
  q = mk(); krok(zs, q, ...P(6, -10), 0, 36740);
  t("pri státí, plán sedí (S6 36750): priradí sa", q.i === 6);
  q = mk(); krok(zs, q, ...P(6, -10), 0, 50000);
  t("plán mimo ±10 min: nepriradí sa", q.i === 0);
  q = mk(); krok(zs, q, ...P(6, -45), 0, 36740);
  t("státie 45 m od zastávky (semafor): nepriradí sa", q.i === 0);
}
// protismerová zastávka s rovnakým názvom do 60 m nesmie po odchode vyhlásiť opustenú zastávku
{
  const k2 = { "000101": { nazov: "A", lat: 48.15, lon: 17.10 }, "000102": { nazov: "A", lat: 48.15025, lon: 17.10 }, "000201": { nazov: "B", lat: 48.15, lon: 17.11 } };
  const ob = [{ stops: [{ st: "0001", pl: "01", dep: 36000 }, { st: "0002", pl: "01", arr: 36200 }] }, { stops: [{ st: "0002", pl: "01", dep: 36300 }, { st: "0001", pl: "02", arr: 36500 }] }];
  const zz = poradie(ob, k2), qq = { i: 0, stala: true, bola: true, dprev: 3 };
  krok(zz, qq, zz[0].lat, zz[0].lon + 15 * M, 3, 36070);    // odchod z A (10 m)
  krok(zz, qq, zz[0].lat, zz[0].lon + 50 * M, 3, 36075);    // 50 m: definitívne, ďalšia B
  const o = krok(zz, qq, zz[0].lat, zz[0].lon + 55 * M, 0, 36080);   // stojíme (semafor) 55 m za A, 28 m od protismerového A
  t("opustená zastávka ani jej protismer sa nevyhlási", qq.i === 1 && o.text === null);
}
// ďalšia jazda a časy so sekundami
{
  const q = { i: 1, stala: true, bola: true, dprev: 3 };
  const a = krok(z, q, ...pos(1, 45), 5, 36200).odchod;
  t("výsledok nesie plány a začiatok ďalšej jazdy", a.plan === 36150 && a.koniecPlan === 36300 && a.dalsiaJazda && a.dalsiaJazda.nazov === "C" && a.dalsiaJazda.plan === 36600 && a.dalsiaJazda.predpoklad === 36600);
  const q2 = { i: 1, stala: true, bola: true, dprev: 3 };
  const b = krok(z, q2, ...pos(1, 45), 5, 36500).odchod;
  t("veľké meškanie (350 s): začiatok ďalšej jazdy až 36650", b.dalsiaJazda.predpoklad === 36650);
}
// konečná: pred odchodom z nej sa meškanie nuluje, po odchode sa počíta od nového odchodu (ďalšia jazda)
{
  const q = { i: 1, stala: true, bola: true, dprev: 3 };   // odchádzame z B; ďalšia C je konečná (príchod 36300, odchod ďalšej jazdy 36600)
  const a = krok(z, q, ...pos(1, 45), 5, 36200).odchod;       // odchod z B o 36200 (plán 36150): meškanie 50 s
  t("meškanie na konečnú: príchod 36300+50", a.koniec === "C" && a.koniecPrichod === 36350);
  t("odchod z konečnej C sa nuluje: podľa plánu 36600, nie +50", a.dalsia === "C" && a.dalsiaOdchod === 36600);
  const b = krok(z, { i: 1, stala: true, bola: true, dprev: 3 }, ...pos(1, 45), 5, 36500).odchod;   // veľké meškanie 350 s
  t("príliš veľké meškanie: odchod z konečnej až po príchode (36300+350)", b.dalsiaOdchod === 36650);
}
// druhé státie v tej istej zastávke
{
  const q = { i: 0, stala: false, bola: false };
  krok(z, q, ...pos(0, -4), 0, 36000);                  // 1. státie pri zastávke
  let a = krok(z, q, ...pos(0, 6), 2, 36010);          // popojde o 10 m (do 10 m, ešte v zastávke)
  a = krok(z, q, ...pos(0, 14), 0, 36020);             // 14 m od zastávky: druhé státie
  t("druhé státie: stále bez odchodu", a.odchod === null && q.i === 0);
  a = krok(z, q, ...pos(0, 12), 2, 36060);             // rozbehne sa k zastávke, ešte sa približuje (d klesá)
  t("približovanie po 1. státí nie je odchod", a.odchod === null && q.i === 0);
  krok(z, q, ...pos(0, -2), 0, 36070);                 // 2. státie priamo pri zastávke
  a = krok(z, q, ...pos(0, 45), 4, 36090);             // odíde
  t("odchod až po poslednom státí: čas = rozbeh 36090 (nie 36020)", a.odchod && a.odchod.odchodT === 36090 && a.odchod.zpozd === 90 && q.i === 1);
}
// popojdenie o 20 m a druhé státie tam (nie v zastávke, ale ešte k nej patrí)
{
  const q = { i: 0, stala: false, bola: false };
  krok(z, q, ...pos(0, -3), 0, 36000);
  krok(z, q, ...pos(0, 8), 2, 36030);
  let a = krok(z, q, ...pos(0, 12), 2, 36035);
  t("12 m za zastávkou: odchod predbežne vyhlásený (10 m)", a.odchod && a.odchod.zpozd === 30 && q.i === 0 && q.cakaj);
  a = krok(z, q, ...pos(0, 20), 0, 36040);
  t("druhé státie 20 m za zastávkou: odchod sa zruší, názov späť", a.odchod === null && q.i === 0 && a.text === "A" && q.stala);
  a = krok(z, q, ...pos(0, 22), 2, 36100);
  t("po druhom státí sa odchod vyhlási s časom posledného rozbehu 36100", a.odchod && a.odchod.odchodT === 36100 && a.odchod.zpozd === 100 && q.i === 0);
  a = krok(z, q, ...pos(0, 40), 5, 36110);
  t("až za 30 m je odchod definitívny: ďalšia zastávka", q.i === 1);
}
// státie ďalej od zastávky (semafor 45 m) nie je obsluha
{
  const q = { i: 0, stala: false, bola: false };
  let a = krok(z, q, ...pos(0, -45), 0, 36000);
  t("státie 45 m pred zastávkou: názov, ale nie obslúžená", a.text === "A" && !q.stala);
}

// ---- log a graf ----
{
  const q = { i: null, stala: false, zpozd: null }, log = [];
  krok(z, q, ...pos(0, -5), 0, 36010); krok(z, q, ...pos(0, -5), 0, 36020);
  t("príchod = začiatok státia (prvý fix)", q.prichodT === 36010);
  krok(z, q, ...pos(0, 5), 1.5, 36065);
  const a = krok(z, q, ...pos(0, 15), 3, 36070).odchod;
  pridajOdchod(log, a);
  t("záznam: príchod 36010 (plán dep 36000 -> príchod plán 36000), státie 55 s, meškanie odchodu 65", log.length === 1 && log[0].prichod === 36010 && log[0].stanie === 55 && log[0].meskOdchod === 65 && log[0].i === 0);
  // druhé státie prepíše záznam, príchod ostáva z prvého
  const q2 = { i: null, stala: false, zpozd: null }, l2 = [];
  krok(z, q2, ...pos(0, -5), 0, 36010); krok(z, q2, ...pos(0, 5), 1.5, 36020);
  pridajOdchod(l2, krok(z, q2, ...pos(0, 15), 3, 36025).odchod);
  krok(z, q2, ...pos(0, 20), 0, 36040);   // druhé státie 20 m za zastávkou
  pridajOdchod(l2, krok(z, q2, ...pos(0, 20), 2, 36100).odchod);   // rozbeh 36100: odchod sa vyhlási znovu
  t("druhé státie: v logu jeden záznam, príchod prvý, odchod posledný", l2.length === 1 && l2[0].prichod === 36010 && l2[0].odchod === 36100);
  krok(z, q2, ...pos(0, 60), 5, 36110);
  t("po definitívnom odchode sa príchod nuluje", q2.prichodT === null);
  // prejdená bez zastavenia
  const q3 = { i: 1, stala: false, bola: false, zpozd: null }; let rr;
  krok(z, q3, ...pos(1, -40), 8, 36150); krok(z, q3, ...pos(1, 40), 8, 36160);
  rr = krok(z, q3, ...pos(1, 100), 8, 36170);
  t("bez zastavenia: preslo s časom a plánom", rr.preslo && rr.preslo.i === 1 && rr.preslo.t === 36170 && rr.preslo.plan === 36150);
  const l3 = []; pridajPreslo(l3, rr.preslo);
  t("riadok logu pre prejdenú zastávku", riadokLogu(l3[0]).indexOf("bez zastavenia") > 0);
  // csv
  const csv = logCsv(log, "3/21").split("\r\n");
  t("csv: hlavička + 1 riadok, meškanie v sekundách", csv.length === 2 && csv[1].split(";")[10] === "65" && csv[1].split(";")[0] === "3/21");
  // graf
  const gl = [
    { typ: "obsluzena", i: 0, j: 0, nazov: "A", meskPrichod: 0, meskOdchod: 0 },
    { typ: "obsluzena", i: 1, j: 0, nazov: "B<x>", meskPrichod: 90, meskOdchod: 120 },
    { typ: "obsluzena", i: 2, j: 0, nazov: "C", meskPrichod: 60, meskOdchod: 20 },
  ];
  const sv = grafSvg(gl, 360, 190);
  t("graf: svg s červenou aj zelenou čiarou a escapovaným názvom", sv.indexOf("<svg") === 0 && sv.indexOf("#d6336c") > 0 && sv.indexOf("#22a35a") > 0 && sv.indexOf("B&lt;x&gt;") > 0 && sv.indexOf("<x>") < 0);
  const zm = zmenyMeskania(gl);
  t("zmeny: najväčšia je jazda A -> B +90", zm[0].druh === "jazda" && zm[0].zmena === 90 && zm[0].od === "A");
  t("graf bez dát je prázdny", grafSvg([], 360, 190) === "");
}

// ---- smer jazdy: protismerová zastávka sa nikdy neberie ----
{
  const k3 = { "000101": { nazov: "A", lat: 48.15, lon: 17.10 }, "000102": { nazov: "A", lat: 48.15045, lon: 17.10 }, "000201": { nazov: "B", lat: 48.15, lon: 17.11 }, "000202": { nazov: "B", lat: 48.15045, lon: 17.11 } };
  const ob3 = [{ stops: [{ st: "0001", pl: "01", dep: 36000 }, { st: "0002", pl: "01", arr: 36200 }] }, { stops: [{ st: "0002", pl: "02", dep: 36300 }, { st: "0001", pl: "02", arr: 36500 }] }];
  const z3 = poradie(ob3, k3);
  t("smer: A->B ide na východ (~90°), B'->A' na západ (~270°)", Math.abs(z3[0].smer - 90) < 3 && Math.abs(z3[2].smer - 270) < 3);
  t("smerOk: neznámy smer nefiltruje, protismer nie", smerOk(z3[0], null) && smerOk(z3[0], 80) && !smerOk(z3[0], 270));
  const bod = [z3[0].lat + 10 * (1 / 111320), z3[0].lon];   // 10 m od A, 40 m od protismerového A'
  const qa = { i: null, stala: false }; krok(z3, qa, ...bod, 0, 36495);
  t("bez smeru: vyberie sa podľa času (A', plán 36500)", qa.i === 3);
  const qb = { i: null, stala: false }; krok(z3, qb, ...bod, 0, 36495, 90);
  t("so smerom na východ: protismerová A' sa nevezme, ostane A", qb.i === 0);
  // vynechaná zastávka: protismerová zastávka za nasledujúcimi nie je "ďalšia"
  const z4 = poradie([{ stops: [{ st: "0001", pl: "01", dep: 36000 }, { st: "0002", pl: "01", arr: 36200 }] }], k3);
  t("jednosmerná jazda má smer na každej zastávke", z4.every((q) => q.smer != null));
}

// skutočný prípad z jazdy 9/9 (19.12.): Borská (41, smer Kútiky) a jej protismerové nástupište (44, 68 m) -> nesmie sa preskočiť Borská, Kútiky ani cez koniec jazdy
{
  const kb = {
    "001001": { nazov: "Nám. sv. Františka", lat: 48.15931, lon: 17.05133 }, "001101": { nazov: "Borská", lat: 48.16271, lon: 17.04823 }, "001201": { nazov: "Kútiky", lat: 48.16512, lon: 17.04654 },
    "001202": { nazov: "Kútiky", lat: 48.16449, lon: 17.04681 }, "001102": { nazov: "Borská", lat: 48.16214, lon: 17.04854 }, "001002": { nazov: "Nám. sv. Františka", lat: 48.15872, lon: 17.05158 } };
  const ob = [{ stops: [{ st: "0010", pl: "01", dep: 20000 }, { st: "0011", pl: "01", arr: 20060, dep: 20060 }, { st: "0012", pl: "01", arr: 20160 }] },
    { stops: [{ st: "0012", pl: "02", dep: 20500 }, { st: "0011", pl: "02", arr: 20560, dep: 20560 }, { st: "0010", pl: "02", arr: 20660 }] }];
  const zb = poradie(ob, kb);
  t("9/9: poradie N, B, K | K', B', N'", zb.map((q) => q.nazov + q.j).join(",") === "Nám. sv. Františka0,Borská0,Kútiky0,Kútiky1,Borská1,Nám. sv. Františka1");
  const q = { i: 1, stala: false, ult: 0 };   // očakávaná je Borská (index 1)
  krok(zb, q, kb["001102"].lat, kb["001102"].lon, 6, 20080);   // sme pri protismerovej Borskej (68 m od našej)
  t("protismerová Borská sa nevezme: očakávaná zostáva Borská (index 1)", q.i === 1);
  const q2 = { i: 1, stala: false, ult: 0 };
  krok(zb, q2, kb["001102"].lat, kb["001102"].lon, 6, 20080, 340);   // aj so smerom jazdy na sever
  t("so smerom: to isté", q2.i === 1);
  const q3 = { i: 2, stala: false, ult: 1 };   // očakávame konečnú Kútiky (index 2, koniec jazdy)
  krok(zb, q3, kb["001102"].lat, kb["001102"].lon, 6, 20120);   // v okruhu je len protismerová Borská (index 4): cez koniec jazdy sa neskáče
  t("cez koniec jazdy sa nepreskakuje", q3.i === 2);
}

// záznam z 19.12.: stránka spustená po konci jazdy, priradená ku konečnej s plánom ~18 min dozadu; potom sa ide ďalej -> nesmie vzniknúť „bez zastavenia“ s meškaním 1095 s
{
  const q = { i: 3, stala: false, bola: false, zpozd: null }; let r;
  krok(z, q, ...pos(3, -40), 8, 36000 + 1095 + 800);
  krok(z, q, ...pos(3, 40), 8, 36000 + 1095 + 805);
  r = krok(z, q, ...pos(3, 100), 8, 36000 + 1095 + 810);
  t("plán o 18 min mimo: bez falošného záznamu o prejdení", !r.preslo);
}

// diagnostika prejazdu: pri „bez zastavenia“ ostane najmenšia rýchlosť a najmenšia vzdialenosť
{
  const q = { i: 1, stala: false, bola: false, zpozd: null };
  krok(z, q, ...pos(1, -50), 8, 36100); krok(z, q, ...pos(1, -10), 0.9, 36106); krok(z, q, ...pos(1, 35), 4, 36110);
  const r = krok(z, q, ...pos(1, 100), 8, 36114);
  t("prejazd: vmin 0,9 m/s a dmin ~10 m", r.preslo && Math.abs(r.preslo.vmin - 0.9) < 1e-9 && r.preslo.dmin > 8 && r.preslo.dmin < 12);
  const lg = []; pridajPreslo(lg, r.preslo);
  t("riadok logu ukáže km/h a vzdialenosť", /3,2 km\/h/.test(riadokLogu(lg[0])) && /najbližšie 10 m/.test(riadokLogu(lg[0])));
  t("csv má stĺpce vmin_kmh a dmin_m", logCsv(lg, "9/9").indexOf("vmin_kmh;dmin_m") > 0);
}

// otrasové čidlo: sekundové zastavenie, ktoré GPS (0,8 m/s) nezachytí, sa počíta ako státie
{
  const q = { i: 1, stala: false, bola: false, zpozd: null };
  krok(z, q, ...pos(1, -50), 8, 36100, null, 0.5);
  krok(z, q, ...pos(1, -10), 0.8, 36106, null, 0.05);   // GPS 0,8 m/s, výkyv 0,05
  t("GPS 0,8 m/s + čidlo ticho = státie, príchod zapísaný", q.stala === true && q.prichodT === 36106);
  const r = krok(z, q, ...pos(1, 20), 4, 36108, null, 0.6);   // odchádza
  t("po rozbehu je zastávka obslúžená (odchod zapísaný)", r.odchod && r.odchod.nazov === z[1].nazov && r.odchod.prichodT === 36106);
  const q2 = { i: 1, stala: false, bola: false, zpozd: null };
  krok(z, q2, ...pos(1, -50), 8, 36100, null, 0.5);
  krok(z, q2, ...pos(1, -10), 2.0, 36106, null, 0.05);   // GPS 2 m/s: čidlu neveríme
  t("GPS 2 m/s: čidlo samo státie nespraví", q2.stala === false);
  const q3 = { i: 1, stala: false, bola: false, zpozd: null };
  krok(z, q3, ...pos(1, -10), 0.8, 36106, null, 0.4);
  t("výkyv 0,4 pri 0,8 m/s: nestojí", q3.stala === false);
  const q4 = { i: 1, stala: false, bola: false, zpozd: null };
  krok(z, q4, ...pos(1, -10), 0.8, 36106);   // bez čidla ako doteraz
  t("bez čidla sa správa ako doteraz", q4.stala === false);
  const q5 = { i: 1, stala: false, bola: false, zpozd: null };
  krok(z, q5, ...pos(1, -10), 5, 36146, null, 0.4); krok(z, q5, ...pos(1, 40), 5, 36156, null, 0.37); const r5 = krok(z, q5, ...pos(1, 100), 5, 36160, null, 0.9);
  t("prejazd: diagnostika nesie aj najmenší výkyv 0,37", r5.preslo && Math.abs(r5.preslo.vykmin - 0.37) < 1e-9);
  const lg = []; pridajPreslo(lg, r5.preslo);
  t("riadok logu: najmenší výkyv 0,37", /najmenší výkyv 0,37/.test(riadokLogu(lg[0])) && logCsv(lg, "9/9").indexOf("vykyv_min") > 0);
}
console.log(zle ? "\n" + zle + " CHÝB" : "\nVšetko OK"); process.exit(zle ? 1 : 0);
