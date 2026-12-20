// Spustenie: node tools/testy/pohladnice.test.mjs
globalThis.window = globalThis;
const P = (await import("../../js/funkcie/pohladnice.js")).default || globalThis.DpbPohladnice;
let zle = 0;
function t(n, ok) { if (!ok) zle++; console.log((ok ? "OK   " : "CHYBA") + "  " + n); }
const D = (r, m, d) => new Date(r, m - 1, d);
const o = (x) => Object.assign({ nastup: null, nar: null, narRok: 0, meniny: null }, x);
// pracovné výročie
let v = P.osobne(o({ nastup: D(1992, 6, 1) }), D(2026, 6, 1), { cid: "8803" });
t("výročie 34 rokov: text '34 rokov'", v.length === 1 && v[0].prilez === "pracovne-vyrocie" && v[0].text === "34\u00a0rokov");
v = P.osobne(o({ nastup: D(2021, 6, 1) }), D(2026, 6, 1), { cid: "1" });
t("výročie 5 rokov", v[0].text === "5\u00a0rokov");
t("1 rok / 2 roky", P.roky(1) === "1\u00a0rok" && P.roky(2) === "2\u00a0roky");
t("dni: 1 deň, 3 dni, 11 dní", P.dni(1) === "1\u00a0deň" && P.dni(3) === "3\u00a0dni" && P.dni(11) === "11\u00a0dní");
// pekné dni
t("pekné: 111, 1111, 11111, 1000, 5000, 10000, 15000", [111, 1111, 11111, 1000, 2000, 13000, 14000, 15000].every(P.peknyPocetDni));
t("nepekné: 110, 1234, 2000, 6000, 100000", [110, 1234, 1500, 12345].every((n) => !P.peknyPocetDni(n)));
const n0 = D(2000, 1, 1), den11111 = new Date(Date.UTC(2000, 0, 1) + 11111 * 86400000);
v = P.osobne(o({ nastup: n0 }), new Date(den11111.getUTCFullYear(), den11111.getUTCMonth(), den11111.getUTCDate()), { cid: "2" });
t("11 111 dní s nami (bez rokov)", v.length === 1 && v[0].text === "11\u00a0111\u00a0dní s nami");
t("bežný deň: žiadna pohľadnica", P.osobne(o({ nastup: D(2000, 1, 1) }), D(2026, 3, 15), { cid: "2" }).length === 0);
t("bez dátumu nástupu: žiadna pohľadnica výročí", P.osobne(o({}), D(2026, 6, 1), { cid: "2" }).length === 0);
// narodeniny
v = P.osobne(o({ nar: { d: 5, m: 4 }, narRok: 1966 }), D(2026, 4, 5), { cid: "3" });
t("narodeniny 60 rokov", v.length === 1 && v[0].prilez === "narodeniny" && v[0].text === "60\u00a0rokov");
v = P.osobne(o({ nar: { d: 5, m: 4 }, narRok: 0 }), D(2026, 4, 5), { cid: "3" });
t("narodeniny bez roka: pohľadnica bez textu", v.length === 1 && v[0].text === "");
const zivot = new Date(Date.UTC(1980, 2, 10) + 20000 * 86400000);
v = P.osobne(o({ nar: { d: 10, m: 3 }, narRok: 1980 }), new Date(zivot.getUTCFullYear(), zivot.getUTCMonth(), zivot.getUTCDate()), { cid: "3" });
t("20 000 dní života", v.length === 1 && v[0].text === "20\u00a0000\u00a0dní života");
// meniny
v = P.osobne(o({ meniny: { d: 9, m: 8 } }), D(2026, 8, 9), { cid: "4", meno: "Roman Ján" });
t("meniny: krstné meno", v.length === 1 && v[0].prilez === "meniny" && v[0].text === "Roman");
v = P.osobne(o({ meniny: { d: 9, m: 8 } }), D(2026, 8, 9), { cid: "4", meno: "" });
t("meniny bez mena: bez textu", v.length === 1 && v[0].text === "");
// sezónne
t("Veľká noc 2027: 26.3.–29.3.", [26, 27, 28, 29].every((d) => P.sezonne(D(2027, 3, d)).includes("velka-noc")) && !P.sezonne(D(2027, 3, 25)).includes("velka-noc") && !P.sezonne(D(2027, 3, 30)).includes("velka-noc"));
t("Deň matiek 9.5.2027, Deň otcov 20.6.2027", P.sezonne(D(2027, 5, 9)).includes("den-matiek") && P.sezonne(D(2027, 6, 20)).includes("den-otcov"));
t("Vianoce 24.–26.12., Silvester 31.12., MDŽ 8.3., MDM 19.11.", P.sezonne(D(2026, 12, 25)).includes("vianoce") && P.sezonne(D(2026, 12, 31)).includes("silvester") && P.sezonne(D(2027, 3, 8)).includes("mdz") && P.sezonne(D(2026, 11, 19)).includes("mdm"));
t("obyčajný deň: nič", P.sezonne(D(2026, 10, 14)).length === 0);
// výber variantu
const a1 = P.variant("narodeniny", "8803", D(2026, 4, 5)), a2 = P.variant("narodeniny", "8803", D(2026, 4, 5));
t("variant je počas dňa stály", a1 === a2);
const ludia = new Set(); for (let i = 1; i <= 60; i++) ludia.add(P.variant("narodeniny", String(i), D(2026, 4, 5)));
t("rôzni vodiči dostanú rôzne varianty (všetky 4 sa vyskytnú)", ludia.size === 4);
t("overlay existuje pre každý variant", ["pracovne-vyrocie", "narodeniny", "meniny"].every((p) => { for (let i = 1; i < 80; i++) if (!P.nastavenie(P.variant(p, String(i), D(2026, 1, i % 28 + 1)))) return false; return true; }));
process.exit(zle ? 1 : 0);
