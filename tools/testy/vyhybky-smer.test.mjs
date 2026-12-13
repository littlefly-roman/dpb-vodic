// Spustenie: node tools/testy/vyhybky-smer.test.mjs
globalThis.window = globalThis;
const VM = (await import("../../js/funkcie/vyhybky-model.js")).default || globalThis.VYHYBKY_MODEL;
let zle = 0;
function t(n, ok) { if (!ok) zle++; console.log((ok ? "OK   " : "CHYBA") + "  " + n); }
const S = VM.smerText;
t("STU>Obchodná ostáva celé (STU sú dve zastávky na rôznych radiálach)", S("STU>Obchodná") === "STU > Obchodná");
t("Trnavské Mýto>Vajnorská má medzery okolo >", S("Trnavské Mýto>Vajnorská") === "Trnavské mýto > Vajnorská");
t("STU>Hlavná stanica má medzery okolo >", S("STU>Hlavná stanica") === "STU > Hlavná stanica");
t("Centrum(nám. SNP) má Nám. SNP a medzeru pred zátvorkou", S("Centrum(nám. SNP)") === "Centrum (Nám. SNP)");
t("Centrum(nám SNP) (bez bodky) je rovnaké", S("Centrum(nám SNP)") === "Centrum (Nám. SNP)");
t("Centrum(Kamenné nám) dostane medzeru pred zátvorkou", S("Centrum(Kamenné nám)") === "Centrum (Kamenné nám.)");
t("bežný smer ostáva", S("Blumentál") === "Blumentál");
t("už oddelené sa nezdvojí", S("A > B") === "A > B");
t("staré prepisy ostávajú", S("nám.L.Stúra>Šafarikovo") === "Šafárikovo nám.");
t("nám bez bodky dostane bodku", S("Americké nám>Blumentál") === "Americké nám. > Blumentál");
t("Stn.Vinohrady dostane medzeru", S("Stn.Vinohrady") === "Stn. Vinohrady");
t("Dp.Krasňany a Dp Krasňany sa zjednotia", S("Dp.Krasňany") === "Dp. Krasňany" && S("Dp Krasňany") === "Dp. Krasňany");
t("Depo Krasňany sa v smere ukáže ako Rača", S("Depo Krasňany") === "Rača");
t("názov zastávky: Dp.Krasňany a Stn.Vinohrady", VM.nazovText("Dp.Krasňany") === "Dp. Krasňany" && VM.nazovText("Depo Krasňany") === "Depo Krasňany");
t("(nám. SNP) v názve zastávky", VM.nazovText("Centrum(nám. SNP)") === "Centrum (Nám. SNP)");
t("Račianske mýto s malým m", S("Račianske Mýto") === "Račianske mýto");
t("miestopisné názvy: Trnavské mýto, Chatam Sófer, Jurajov dvor", S("Trnavské Mýto>Vajnorská") === "Trnavské mýto > Vajnorská" && S("Chatám Sófer") === "Chatam Sófer" && S("Depo Jurajov Dvor") === "Depo Jurajov dvor");
t("smer obratisko Stn. Nové Mesto je Stn. Nové Mesto", S("obratisko Stn. Nové Mesto") === "Stn. Nové Mesto");
{
  const sw = VM.parsuj({ popis: "obratisko Stn. Nové Mesto; Kuchajda/Odborárska", lat: 48.1721, lon: 17.1420 });
  const r = VM.zhoda(sw, ["Stn. Nové Mesto", "Dp Trnávka"], {}, null);
  t("výhybka Stn. Nové Mesto: dojazd do vozovne ide cez Odborárska", r.i === 0 && r.vetva === "Odborárska");
  const sm = VM.parsuj({ popis: "Magnetová; Jurajov Dvor/Depo Jurajov Dvor", lat: 48.1818, lon: 17.1604 });
  const rm = VM.zhoda(sm, ["Stn. Nové Mesto", "Dp Trnávka"], {}, null);
  t("výhybka Magnetová: dojazd do vozovne ide do Depo Jurajov dvor", rm.i === 0 && /Depo Jurajov/i.test(rm.vetva));
  const sj = VM.parsuj({ popis: "Jurajov Dvor;Depo Jurajov Dvor/Magnetová", lat: 48.1822, lon: 17.1615 });
  const rj = VM.zhoda(sj, ["Zlaté piesky", "Dp Trnávka"], {}, null);
  t("výhybka Jurajov dvor: dojazd Zlaté piesky > Dp Trnávka ide do Depo Jurajov dvor", rj.i === 0 && /Depo Jurajov/i.test(rj.vetva));
  const s8 = VM.parsuj({ popis: "dojazd Depo Krasňany; Stn. Vinohrady/Dp. Krasňany", lat: 48.18804, lon: 17.13512 });
  t("708: zastávka bez slova dojazd", s8.zast === "Depo Krasňany" && s8.dojazd === true);
  const r8 = VM.zhoda(s8, ["Komisárky", "Dp Krasňany"], {}, null);
  t("708: dojazd Komisárky > Dp Krasňany ide do Dp. Krasňany", r8.i === 0 && /Dp\. Krasňany/.test(r8.vetva));
  t("708: bežná jazda z Depo Krasňany ide na Stn. Vinohrady", /Stn\. Vinohrady/.test(VM.zhoda(s8, ["Komisárky", "Depo Krasňany", "Stn. Vinohrady"], {}, null).vetva || ""));
  t("výhybka Stn. Nové Mesto: bežná jazda ide na Kuchajda", VM.zhoda(sw, ["Stn. Nové Mesto", "Kuchajda", "MiÚ Nové Mesto"], {}, null).vetva === "Kuchajda");
}
console.log(zle ? zle + " CHÝB" : "Všetko v poriadku."); process.exit(zle ? 1 : 0);
