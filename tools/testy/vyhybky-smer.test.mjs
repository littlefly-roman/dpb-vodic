// Spustenie: node tools/testy/vyhybky-smer.test.mjs
globalThis.window = globalThis;
const VM = (await import("../../js/funkcie/vyhybky-model.js")).default || globalThis.VYHYBKY_MODEL;
let zle = 0;
function t(n, ok) { if (!ok) zle++; console.log((ok ? "OK   " : "CHYBA") + "  " + n); }
const S = VM.smerText;
t("STU>Obchodná sa skráti na STU", S("STU>Obchodná") === "STU");
t("Trnavské Mýto>Vajnorská má medzery okolo >", S("Trnavské Mýto>Vajnorská") === "Trnavské Mýto > Vajnorská");
t("STU>Hlavná stanica má medzery okolo >", S("STU>Hlavná stanica") === "STU > Hlavná stanica");
t("Centrum(nám. SNP) má Nám. SNP a medzeru pred zátvorkou", S("Centrum(nám. SNP)") === "Centrum (Nám. SNP)");
t("Centrum(nám SNP) (bez bodky) je rovnaké", S("Centrum(nám SNP)") === "Centrum (Nám. SNP)");
t("Centrum(Kamenné nám) dostane medzeru pred zátvorkou", S("Centrum(Kamenné nám)") === "Centrum (Kamenné nám)");
t("bežný smer ostáva", S("Blumentál") === "Blumentál");
t("už oddelené sa nezdvojí", S("A > B") === "A > B");
t("staré prepisy ostávajú", S("nám.L.Stúra>Šafarikovo") === "Šafárikovo nám.");
console.log(zle ? zle + " CHÝB" : "Všetko v poriadku."); process.exit(zle ? 1 : 0);
