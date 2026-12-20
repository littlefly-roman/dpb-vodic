// Spustenie: node tools/testy/pohladnice.test.mjs
globalThis.window = globalThis;
const P = (await import("../../js/funkcie/pohladnice.js")).default || globalThis.DpbPohladnice;
let zle = 0;
function t(n, ok) { if (!ok) zle++; console.log((ok ? "OK   " : "CHYBA") + "  " + n); }
const D = (r, m, d) => new Date(r, m - 1, d);
const o = (x) => Object.assign({ nastup: null, nar: null, narRok: 0, meniny: null }, x);
// pracovné výročie
let v = P.osobne(o({ nastup: D(1992, 6, 1) }), D(2026, 6, 1), { cid: "8803" });
t("výročie 34 rokov: text '34 rokov'", v.length === 1 && v[0].prilez === "pracovne-vyrocie" && v[0].riadky.c === "34" && v[0].riadky.u === "rokov");
v = P.osobne(o({ nastup: D(2021, 6, 1) }), D(2026, 6, 1), { cid: "1" });
t("výročie 5 rokov", v[0].riadky.c === "5" && v[0].riadky.u === "rokov");
t("1 rok / 2 roky", P.roky(1) === "1\u00a0rok" && P.roky(2) === "2\u00a0roky");
t("dni: 1 deň, 3 dni, 11 dní", P.dni(1) === "1\u00a0deň" && P.dni(3) === "3\u00a0dni" && P.dni(11) === "11\u00a0dní");
// pekné dni
t("pekné: 111, 1111, 11111, 1000, 5000, 10000, 15000", [111, 1111, 11111, 1000, 2000, 13000, 14000, 15000].every(P.peknyPocetDni));
t("nepekné: 110, 1234, 2000, 6000, 100000", [110, 1234, 1500, 12345].every((n) => !P.peknyPocetDni(n)));
const n0 = D(2000, 1, 1), den11111 = new Date(Date.UTC(2000, 0, 1) + 11111 * 86400000);
v = P.osobne(o({ nastup: n0 }), new Date(den11111.getUTCFullYear(), den11111.getUTCMonth(), den11111.getUTCDate()), { cid: "2" });
t("11 111 dní s nami (bez rokov)", v.length === 1 && v[0].riadky.c === "11\u00a0111" && v[0].riadky.u === "dní" && /si s nami už/.test(v[0].riadky.k) && /^Vedel si, /.test(v[0].riadky.k));
t("bežný deň: žiadna pohľadnica", P.osobne(o({ nastup: D(2000, 1, 1) }), D(2026, 3, 15), { cid: "2" }).length === 0);
t("bez dátumu nástupu: žiadna pohľadnica výročí", P.osobne(o({}), D(2026, 6, 1), { cid: "2" }).length === 0);
// narodeniny
v = P.osobne(o({ nar: { d: 5, m: 4 }, narRok: 1966 }), D(2026, 4, 5), { cid: "3" });
t("narodeniny 60 rokov", v.length === 1 && v[0].prilez === "narodeniny" && v[0].riadky.c === "60" && v[0].riadky.u === "rokov." && v[0].riadky.h === "");
v = P.osobne(o({ nar: { d: 5, m: 4 }, narRok: 0 }), D(2026, 4, 5), { cid: "3" });
t("narodeniny bez roka: pohľadnica bez textu", v.length === 1 && v[0].riadky.nm === "");
const zivot = new Date(Date.UTC(1980, 2, 10) + 20000 * 86400000);
v = P.osobne(o({ nar: { d: 10, m: 3 }, narRok: 1980 }), new Date(zivot.getUTCFullYear(), zivot.getUTCMonth(), zivot.getUTCDate()), { cid: "3" });
t("20 000 dní života", v.length === 1 && v[0].riadky.c === "20\u00a0000" && /na svete už/.test(v[0].riadky.k));
// meniny
v = P.osobne(o({ meniny: { d: 9, m: 8 } }), D(2026, 8, 9), { cid: "4", meno: "Roman Ján" });
t("meniny: krstné meno", v.length === 1 && v[0].prilez === "meniny" && v[0].riadky.nm === "Roman");
v = P.osobne(o({ meniny: { d: 9, m: 8 } }), D(2026, 8, 9), { cid: "4", meno: "" });
t("meniny bez mena: bez mena", v.length === 1 && v[0].riadky.nm === "");
// sezónne
t("Veľká noc 2027: 26.3.–29.3.", [26, 27, 28, 29].every((d) => P.sezonne(D(2027, 3, d)).includes("velka-noc")) && !P.sezonne(D(2027, 3, 25)).includes("velka-noc") && !P.sezonne(D(2027, 3, 30)).includes("velka-noc"));
t("Vianoce 24.–26.12., Silvester 31.12., MDŽ 8.3., MDM 19.11.", P.sezonne(D(2026, 12, 25)).includes("vianoce") && P.sezonne(D(2026, 12, 31)).includes("silvester") && P.sezonne(D(2027, 3, 8)).includes("mdz") && P.sezonne(D(2026, 11, 19)).includes("mdm"));
t("obyčajný deň: nič", P.sezonne(D(2026, 10, 14)).length === 0);
// sviatky: oslovenie podľa pohlavia príjemcu, názov podľa dňa
const sv = (r, m, d, p) => P.vsetky({}, D(r, m, d), { cid: "1", meno: "Eva", pohlavie: p })[0].riadky;
t("MDŽ žena: Milá kolegyňa + Medzinárodný deň žien", /^Milá kolegyňa,/.test(sv(2027, 3, 8, "z").k) && /Medzinárodný deň žien/.test(sv(2027, 3, 8, "z").mn));
t("MDŽ muž: Milý kolega + Medzinárodný deň žien", /^Milý kolega,/.test(sv(2027, 3, 8, "m").k) && /deň žien/.test(sv(2027, 3, 8, "m").mn));
t("MDM žena: Milá kolegyňa + deň mužov", /^Milá kolegyňa,/.test(sv(2026, 11, 19, "z").k) && /deň mužov/.test(sv(2026, 11, 19, "z").mn));
t("neznáme pohlavie: Milý kolega/kolegyňa", /^Milý kolega\/kolegyňa,/.test(sv(2027, 3, 8, "").k));
t("Deň matiek a Deň otcov sa nezobrazujú (nie je evidencia rodičov)", !P.sezonne(D(2027, 5, 9)).includes("den-matiek") && !P.sezonne(D(2027, 6, 20)).includes("den-otcov"));
// pamätné dni podniku a mesta
const pm = (r, m, d) => P.vsetky({}, D(r, m, d), { cid: "1", meno: "Eva" });
t("27.8.2026: 131. výročie prvej električky", pm(2026, 8, 27)[0].riadky.c === "131." && pm(2026, 8, 27)[0].riadky.u === "výročie" && /električky/.test(pm(2026, 8, 27)[0].riadky.mn) && /^Vedel si, Eva, že dnes je/.test(pm(2026, 8, 27)[0].riadky.k));
t("19.7.2027: 118. výročie trolejbusu", pm(2027, 7, 19)[0].riadky.c === "118." && /trolejbus/.test(pm(2027, 7, 19)[0].riadky.mn));
t("10.5.2027: 100. výročie autobusovej linky M", pm(2027, 5, 10)[0].riadky.c === "100." && /linky M/.test(pm(2027, 5, 10)[0].riadky.mn));
t("27.3.2027: 108. výročie názvu Bratislava (popri Veľkej noci)", (() => { const k = pm(2027, 3, 27).find((x) => x.prilez === "mesto-nazov"); return k && k.riadky.c === "108." && /Prešporka/.test(k.riadky.mn); })());
t("4.4.2027: 82. výročie oslobodenia", pm(2027, 4, 4)[0].riadky.c === "82." && /oslobodenia/.test(pm(2027, 4, 4)[0].riadky.mn));
t("24.4.: deň sv. Juraja bez čísla", pm(2027, 4, 24)[0].riadky.nm === "deň sv. Juraja," && !pm(2027, 4, 24)[0].riadky.c);
t("pamätné dni majú všetky ukážku", ["podnik-elektricka", "podnik-trolejbus", "podnik-autobus", "mesto-nazov", "mesto-oslobodenie", "mesto-juraj"].every((p) => P.ukazka(p, "Roman", "")));
{ // 27.3.2027 = Veľká noc + mesto; meniny 27.3. = osobné; nástup 27.3.1992 = pracovné
  const k = P.vsetky(o({ nastup: D(1992, 3, 27), meniny: { d: 27, m: 3 } }), D(2027, 3, 27), { cid: "1", meno: "Eva" }).map((x) => x.prilez);
  t("poradie: osobné, pracovné, mestské, všeobecné", k.join() === "meniny,pracovne-vyrocie,mesto-nazov,velka-noc");
}
{ // čas zobrazenia: krátke 6 s, dlhé do 12 s, vlastný parameter má prednosť
  const kr = P.vsetky(o({ meniny: { d: 5, m: 1 } }), D(2027, 1, 5), { cid: "1", meno: "Eva" })[0];
  const dl = P.vsetky({}, D(2026, 12, 25), { cid: "1", meno: "Eva" })[0];
  t("čas karty podľa textu: 7–12 s", kr.trvanie >= 7000 && kr.trvanie <= 12000 && dl.trvanie >= 7000 && dl.trvanie <= 12000);
  t("vlastný čas karty (parameter) má prednosť", P.trvanie({ k: "a" }, 15) === 15000 && P.trvanie({ k: "a" }) === 7000);
}
process.exit(zle ? 1 : 0);
