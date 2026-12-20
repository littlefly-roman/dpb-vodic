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
t("11 111 dní s nami (bez rokov)", v.length === 1 && v[0].riadky.c === "11\u00a0111" && v[0].riadky.u === "dní" && /si s nami už/.test(v[0].riadky.k));
t("bežný deň: žiadna pohľadnica", P.osobne(o({ nastup: D(2000, 1, 1) }), D(2026, 3, 15), { cid: "2" }).length === 0);
t("bez dátumu nástupu: žiadna pohľadnica výročí", P.osobne(o({}), D(2026, 6, 1), { cid: "2" }).length === 0);
// narodeniny
v = P.osobne(o({ nar: { d: 5, m: 4 }, narRok: 1966 }), D(2026, 4, 5), { cid: "3" });
t("narodeniny 60 rokov", v.length === 1 && v[0].prilez === "narodeniny" && v[0].riadky.c === "60" && v[0].riadky.u === "rokov");
v = P.osobne(o({ nar: { d: 5, m: 4 }, narRok: 0 }), D(2026, 4, 5), { cid: "3" });
t("narodeniny bez roka: pohľadnica bez textu", v.length === 1 && v[0].riadky.nm === "");
const zivot = new Date(Date.UTC(1980, 2, 10) + 20000 * 86400000);
v = P.osobne(o({ nar: { d: 10, m: 3 }, narRok: 1980 }), new Date(zivot.getUTCFullYear(), zivot.getUTCMonth(), zivot.getUTCDate()), { cid: "3" });
t("20 000 dní života", v.length === 1 && v[0].riadky.c === "20\u00a0000" && v[0].riadky.mn === "života");
// meniny
v = P.osobne(o({ meniny: { d: 9, m: 8 } }), D(2026, 8, 9), { cid: "4", meno: "Roman Ján" });
t("meniny: krstné meno", v.length === 1 && v[0].prilez === "meniny" && v[0].riadky.nm === "Roman");
v = P.osobne(o({ meniny: { d: 9, m: 8 } }), D(2026, 8, 9), { cid: "4", meno: "" });
t("meniny bez mena: bez mena", v.length === 1 && v[0].riadky.nm === "");
// sezónne
t("Veľká noc 2027: 26.3.–29.3.", [26, 27, 28, 29].every((d) => P.sezonne(D(2027, 3, d)).includes("velka-noc")) && !P.sezonne(D(2027, 3, 25)).includes("velka-noc") && !P.sezonne(D(2027, 3, 30)).includes("velka-noc"));
t("Deň matiek 9.5.2027, Deň otcov 20.6.2027", P.sezonne(D(2027, 5, 9)).includes("den-matiek") && P.sezonne(D(2027, 6, 20)).includes("den-otcov"));
t("Vianoce 24.–26.12., Silvester 31.12., MDŽ 8.3., MDM 19.11.", P.sezonne(D(2026, 12, 25)).includes("vianoce") && P.sezonne(D(2026, 12, 31)).includes("silvester") && P.sezonne(D(2027, 3, 8)).includes("mdz") && P.sezonne(D(2026, 11, 19)).includes("mdm"));
t("obyčajný deň: nič", P.sezonne(D(2026, 10, 14)).length === 0);
// sviatky podľa pohlavia
const mdz = (p) => P.vsetky({}, D(2027, 3, 8), { cid: "1", meno: "Eva", pohlavie: p })[0].riadky;
t("MDŽ žena: Milá kolegyňa", mdz("z").k === "Milá kolegyňa," && mdz("z").mn === "Medzinárodný deň žien");
t("MDŽ muž: pripomienka", /pripomíname/.test(mdz("m").k) && mdz("m").mn === "Medzinárodný deň žien");
t("MDŽ neznáme pohlavie: neutrálne", mdz("").k === "Dnes je");
const mdm = (p) => P.vsetky({}, D(2026, 11, 19), { cid: "1", meno: "Jan", pohlavie: p })[0].riadky;
t("MDM muž: Milý kolega; žena: pripomienka", mdm("m").k === "Milý kolega," && /pripomíname/.test(mdm("z").k));
const dm = (p) => P.vsetky({}, D(2027, 5, 9), { cid: "1", meno: "Eva", pohlavie: p })[0].riadky;
t("Deň matiek: žena má blahoželanie, muž pripomienku", /Ak si mama/.test(dm("z").sb) && /pripomíname/.test(dm("m").k));
process.exit(zle ? 1 : 0);
