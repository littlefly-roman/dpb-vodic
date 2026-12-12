// Spustenie: node tools/testy/vycvik.test.mjs
globalThis.window = globalThis;
await import("../../js/core/cas.js");
await import("../../js/funkcie/vycvik-kroky.js");
const K = globalThis.DpbVycvikKroky;
let zle = 0;
function t(nazov, ok) { if (!ok) zle++; console.log((ok ? "OK   " : "CHYBA") + "  " + nazov); }
const S = (h, m = 0) => h * 3600 + m * 60;
const jazda = (...z) => ({ z: z.map(([nazov, h, m]) => ({ nazov, t: S(h, m) })) });

// plná služba: výjazd z depa, 2 jazdy, obratisko s koľajou, prestávka so striedačom, príjazd do depa
const v = {
  od: "5:40", do: "13:30",
  jazdy: [
    jazda(["Dp. Krasňany", 5, 45], ["Astronomická", 5, 55]),
    jazda(["Astronomická", 6, 0], ["Trnavské mýto", 6, 20], ["Hlavná stanica", 6, 40]),
    jazda(["Hlavná stanica", 6, 50], ["Trnavské mýto", 7, 10], ["Astronomická", 7, 30]),
    jazda(["Hlavná stanica", 12, 50], ["Dp. Krasňany", 13, 15]),
  ],
  obratiska: [{ cas: "6:40:00", nazov: "Hlavná stanica", kolaj: "2" }, { cas: "8:00:00", nazov: "Bez koľaje", kolaj: "" }, { cas: "6:10:00", nazov: "Trnavské mýto", kolaj: "", vyhybka: true, smer: "vľavo", cislo: "14" }],
  prestavky: [{ prebera: "9:00", odovzdava: "9:35", zastavka: "Trnavské mýto", striedac: "Jakub Smolec" }],
};
const k = K.zostav(v);
t("kroky sú zoradené podľa času", k.every((x, i) => i === 0 || k[i - 1].t <= x.t));
t("prvý krok je nástup", k[0].druh === "nastup" && k[0].cas === "5:40");
t("výjazd z depa je hneď po nástupe", k[1].druh === "vyjazd" && k[1].miesto === "Dp. Krasňany");
t("prvá zastávka je prvá jazda, ktorá nie je výjazd", k.find((x) => x.druh === "prva").miesto === "Astronomická");
t("obratisko s koľajou je v krokoch", k.some((x) => x.druh === "obratisko" && /koľaj: 2/.test(x.veta)));
t("obratisko bez koľaje sa vynechá", !k.some((x) => x.miesto === "Bez koľaje"));
t("výhybka je v krokoch s číslom a smerom", k.some((x) => x.druh === "vyhybka" && /č\. 14/.test(x.veta) && /vľavo/.test(x.veta)));
t("výhybka je medzi jazdou a obratiskom (podľa času)", k.findIndex((x) => x.druh === "vyhybka") > k.findIndex((x) => x.druh === "prva") && k.findIndex((x) => x.druh === "vyhybka") < k.findIndex((x) => x.druh === "obratisko"));
t("všetky jazdy: prvá + ďalšia jazda (výjazd a príjazd majú vlastné kroky)", k.filter((x) => x.druh === "prva" || x.druh === "jazda").length === 2 && k.some((x) => x.druh === "jazda" && /Hlavná stanica/.test(x.veta) && /→ Astronomická, príchod 7:30/.test(x.veta)));
const p = k.find((x) => x.druh === "prestavka");
t("prestávka: miesto, dĺžka a striedač", p && /Trnavské mýto/.test(p.veta) && /35 min/.test(p.veta) && /Jakub Smolec/.test(p.veta));
t("príjazd do depa pred koncom", k[k.length - 2].druh === "prijazd" && k[k.length - 1].druh === "koniec");
t("každý krok má čas, vetu a bez 'undefined'", k.every((x) => x.cas && x.veta && !/undefined|NaN|null/.test(x.veta)));

// chýbajúce dáta: len nástup a koniec, žiadna chyba
const m = K.zostav({ od: "6:00", do: "14:00" });
t("bez jázd len nástup a koniec", m.length === 2 && m[0].druh === "nastup" && m[1].druh === "koniec");
t("prázdny vstup nespadne", K.zostav(null).length === 0 && K.zostav({}).length === 0);
t("prestávka bez zastávky stále dáva vetu", K.zostav({ od: "6:00", do: "14:00", prestavky: [{ prebera: "9:00", odovzdava: "9:30" }] }).some((x) => x.druh === "prestavka" && /30 min/.test(x.veta)));
t("prestávka mimo služby sa vynechá", !K.zostav({ od: "6:00", do: "14:00", prestavky: [{ prebera: "15:00", odovzdava: "15:30" }] }).some((x) => x.druh === "prestavka"));

// služba cez polnoc
const n = K.zostav({ od: "20:00", do: "4:30", jazdy: [jazda(["A", 20, 10], ["B", 20, 40])], prestavky: [{ prebera: "0:10", odovzdava: "0:40", zastavka: "B" }] });
t("cez polnoc: koniec je až po prestávke", n[n.length - 1].druh === "koniec" && n.findIndex((x) => x.druh === "prestavka") < n.length - 1);
t("cez polnoc: časy sú rastúce", n.every((x, i) => i === 0 || n[i - 1].t <= x.t));

// striedač
const s = K.zostav({ od: "9:00", do: "16:00", striedania: [{ kurz: "3/4", prebera: "9:00", odovzdava: "12:00", meno: "Peter Novák" }, { kurz: "1/2", prebera: "12:30", odovzdava: "16:00" }] });
t("striedač: prevzatie a odovzdanie, meno preberajúceho", s.some((x) => x.druh === "striedanie" && /3\/4/.test(x.veta)) && s.some((x) => x.druh === "odovzdanie" && /Peter Novák/.test(x.veta)));
t("odovzdanie bez mena nemá 'Preberá'", !s.find((x) => x.druh === "odovzdanie" && /1\/2/.test(x.veta)).veta.includes("Preberá"));
console.log(zle ? "\n" + zle + " CHÝB" : "\nVšetko OK");
process.exit(zle ? 1 : 0);
