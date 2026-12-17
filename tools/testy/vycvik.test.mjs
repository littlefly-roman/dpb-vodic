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

// ── Itinerár: text riadkov z údajov, nie z vety (testy proti krehkosti) ──
const IT = K.itText;
// starý spôsob (regulárne výrazy nad vetou), na porovnanie výstupov
const staryKolaj = (veta) => { const m = String(veta || "").match(/koľaj:\s*(.*?)\.?$/i); const q = m ? m[1].trim() : ""; return !q ? "" : /koľaj/i.test(q) ? q : "koľaj " + q; };
const staryVyh = (veta) => { const m = veta.match(/č\.\s*(\d+).*?smer:\s*(.*?)\.?$/); if (m) return "Výhybka " + m[1] + (m[2] ? " → " + m[2] : ""); return veta.replace(/\s+o\s+\d+:\d+/, "").replace(/\.$/, "") || "Výhybka"; };
const staryPod = (veta) => veta.replace(/^Prestávka (na zastávke .*? )?(?=\d)/, "");
const kObr = (kolaj) => K.zostav({ od: "6:00", do: "14:00", obratiska: [{ cas: "7:00:00", nazov: "Hlavná stanica", kolaj }] }).find((x) => x.druh === "obratisko");
const kVyh = (o) => K.zostav({ od: "6:00", do: "14:00", obratiska: [Object.assign({ cas: "7:00:00", nazov: "Borská", vyhybka: true }, o)] }).find((x) => x.druh === "vyhybka");
const kPre = (o) => K.zostav({ od: "6:00", do: "14:00", prestavky: [Object.assign({ prebera: "9:00", odovzdava: "9:35" }, o)] }).find((x) => x.druh === "prestavka");

const ko = kObr("2");
t("obratisko s koľajou: koľaj je samostatné pole a riadok ju ukáže", ko.kolaj === "2" && IT(ko).hlavny === "Obratisko · koľaj 2");
t("obratisko s koľajou „vonkajšia koľaj“ sa nezdvojí", IT(kObr("vonkajšia koľaj")).hlavny === "Obratisko · vonkajšia koľaj");
t("obratisko bez koľaje sa vynechá (bez prázdneho riadku a bez chyby)", kObr("") === undefined && kObr("   ") === undefined);
const vs = kVyh({ cislo: "14", smer: "vľavo" });
t("výhybka so smerom: číslo a smer sú samostatné polia a riadok ich ukáže", vs.cislo === "14" && vs.smer === "vľavo" && IT(vs).hlavny === "Výhybka 14 → vľavo");
t("výhybka bez smeru: riadok existuje a ukáže zastávku, nie prázdno", IT(kVyh({ cislo: "14" })).hlavny === "Výhybka č. 14 pri zastávke Borská");
t("výhybka bez čísla a smeru: ukáže aspoň zastávku", IT(kVyh({})).hlavny === "Výhybka pri zastávke Borská");
t("výhybka s popisom bez smeru ukáže popis", IT(kVyh({ hl: "obratisko" })).hlavny === "Výhybka pri zastávke Borská (obratisko)");
t("výhybka bez čísla, ale so smerom", IT(kVyh({ smer: "vpravo" })).hlavny === "Výhybka pri zastávke Borská – smer: vpravo");
// zmenená formulácia vety pri rovnakých údajoch = rovnaký itinerár
for (const x of [ko, vs, kVyh({ cislo: "14" }), kVyh({}), kPre({ zastavka: "Trnavské mýto", striedac: "Jakub Smolec" })]) {
  const z = Object.assign({}, x, { veta: "ZMENENÁ FORMULÁCIA – úplne iný text bez čísla, koľaje, smeru a času" });
  const a = IT(x), b = IT(z);
  t("zmenená veta nezmení riadok itinerára (" + x.druh + ")", a.hlavny === b.hlavny && a.pod === b.pod && a.hlavny);
}
// rovnaký výstup ako doteraz (starý regulárny výraz nad vetou) pre bežné údaje
t("koľaj: rovnaký text ako pri starom rozbore vety", ["1", "2", "č. 3", "vonkajšia koľaj", "vnútorná koľaj"].every((q) => { const x = kObr(q); return IT(x).hlavny === "Obratisko" + (staryKolaj(x.veta) ? " · " + staryKolaj(x.veta) : ""); }));
t("výhybka: rovnaký text ako pri starom rozbore vety", [{ cislo: "14", smer: "vľavo" }, { cislo: "14" }, { smer: "vpravo" }, {}, { hl: "obratisko" }, { cislo: "7", smer: "Šafárikovo nám." }].every((o) => { const x = kVyh(o); return "⤳ " + IT(x).hlavny === "⤳ " + staryVyh(x.veta); }));
t("prestávka: rovnaký podtext ako pri starom rozbore vety", [{ zastavka: "Trnavské mýto", striedac: "Jakub Smolec" }, { zastavka: "Trnavské mýto" }, {}, { striedac: "Peter Novák" }].every((o) => { const x = kPre(o); return IT(x).pod === staryPod(x.veta); }));
t("prestávka: dĺžka, čas a striedač sú samostatné polia", (() => { const x = kPre({ zastavka: "Trnavské mýto", striedac: "Jakub Smolec" }); return x.od === "9:00" && x.do === "9:35" && /35 min/.test(x.dlzka) && x.striedac === "Jakub Smolec"; })());
t("striedanie ostáva vetou (bez rozboru)", IT(s.find((x) => x.druh === "striedanie")).hlavny === s.find((x) => x.druh === "striedanie").veta);

// preberanie a odovzdávanie vozidla (pred / nasl) a preberanie po prestávke
{
  const vv = { od: "14:16", do: "18:47", pred: { meno: "Jana Malá", miesto: "Hlavná stanica" }, nasl: { meno: "Ivan Veľký", miesto: "Dp. Krasňany" },
    jazdy: [jazda(["Hlavná stanica", 14, 16], ["Astronomická", 14, 40]), jazda(["Astronomická", 17, 50], ["Dp. Krasňany", 18, 47])],
    prestavky: [{ prebera: "16:04", odovzdava: "16:42", zastavka: "Trnavské mýto", striedac: "Peter Novák" }] };
  const o = K.zostav(vv), nz = (d) => o.find((x) => x.druh === d);
  t("preberáš vozidlo od kolegu na začiatku", nz("prevzatie_voz") && nz("prevzatie_voz").cas === "14:16" && IT(nz("prevzatie_voz")).hlavny === "Preberáš vozidlo · Hlavná stanica" && IT(nz("prevzatie_voz")).pod === "Striedaš: Jana Malá");
  t("odovzdávaš vozidlo na konci", nz("odovzdanie_voz") && nz("odovzdanie_voz").cas === "18:47" && IT(nz("odovzdanie_voz")).hlavny === "Odovzdávaš vozidlo · Dp. Krasňany" && IT(nz("odovzdanie_voz")).pod === "Strieda ťa: Ivan Veľký");
  t("po prestávke preberáš vozidlo späť (čas konca prestávky)", nz("po_prestavke") && nz("po_prestavke").cas === "16:42" && IT(nz("po_prestavke")).hlavny === "Preberáš vozidlo po prestávke · Trnavské mýto" && IT(nz("po_prestavke")).pod === "Odovzdá ti ho: Peter Novák");
  t("prestávka ostáva (nezmenená)", o.some((x) => x.druh === "prestavka" && x.cas === "16:04"));
  const bez = K.zostav({ od: "14:16", do: "18:47", jazdy: vv.jazdy });
  t("bez predchodcu, nasledovníka a prestávky nič z toho", !bez.some((x) => ["prevzatie_voz", "odovzdanie_voz", "po_prestavke"].includes(x.druh)));
  const bm = K.zostav({ od: "14:16", do: "18:47", pred: { meno: "Jana Malá", miesto: "" }, jazdy: vv.jazdy });
  t("bez miesta v karte sa vezme prvá zastávka z grafikonu", IT(bm.find((x) => x.druh === "prevzatie_voz")).hlavny === "Preberáš vozidlo · Hlavná stanica");
}
console.log(zle ? "\n" + zle + " CHÝB" : "\nVšetko OK");
process.exit(zle ? 1 : 0);
