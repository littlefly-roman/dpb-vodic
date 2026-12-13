// Spustenie: node tools/testy/vyhybky-smer.test.mjs
globalThis.window = globalThis;
const VM = (await import("../../js/funkcie/vyhybky-model.js")).default || globalThis.VYHYBKY_MODEL;
let zle = 0;
function t(n, ok) { if (!ok) zle++; console.log((ok ? "OK   " : "CHYBA") + "  " + n); }
const S = VM.smerText;
t("STU>Obchodná sa skráti na STU", S("STU>Obchodná") === "STU");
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
console.log(zle ? zle + " CHÝB" : "Všetko v poriadku."); process.exit(zle ? 1 : 0);
