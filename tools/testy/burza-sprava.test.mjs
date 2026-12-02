import { createRequire } from "module"; const B = createRequire(import.meta.url)("../../js/funkcie/burza-sprava.js");
let chyby = 0; const ok = (c, t) => { if (!c) { chyby++; console.log("CHYBA:", t); } };
const op = { cislo: "1", meno: "Operátor", rola: "operator" }, nad = { cislo: "2", meno: "Nadriadený", rola: "nadriadeny" }, v1 = { cislo: "10", meno: "V1", rola: "vodic" }, v2 = { cislo: "11", meno: "V2", rola: "vodic" }, sys = { rola: "system", meno: "Systém" };
const S = [{ id: "a", startMs: 3000, nazov: "A" }, { id: "b", startMs: 1000, nazov: "B" }, { id: "c", startMs: 2000, nazov: "C" }];
let log = []; const z = (sl, t, u, d, c) => { const r = B.vytvor(log, sl, t, u, d, c); if (r.ok) log.push(r.zaznam); return r; };
// zosúladenie
log.push(...B.zosuladSData(log, S, 1));
ok(log.length === 3 && log.every((e) => e.typ === "pridana"), "pridané 3");
ok(B.zosuladSData(log, S, 2).length === 0, "druhé zosúladenie nič nepridá");
ok(B.zoradene(S, log, "vodic").map((x) => x.sluzba.id).join() === "b,c,a", "základné radenie od najbližšej");
// rezervácia: služba hore
z("a", "rezervovana", v1, { rez: "r1" }, 10);
ok(B.zoradene(S, log, "vodic")[0].sluzba.id === "a", "rezervovaná hore");
z("c", "rezervovana", v2, { rez: "r2" }, 5);
ok(B.zoradene(S, log, "vodic").map((x) => x.sluzba.id).join() === "c,a,b", "prvá rezervácia je hore");
// zamietnutie: vráti sa medzi ostatné
ok(z("c", "zamietnuta", op, { rez: "r2" }, 20).ok, "zamietnutie ok");
ok(B.zoradene(S, log, "vodic").map((x) => x.sluzba.id).join() === "a,b,c", "po zamietnutí c späť medzi ostatné (b,c) a a hore");
// zamietnutie ale ďalší čaká
z("a", "rezervovana", v2, { rez: "r3" }, 30);
z("a", "zamietnuta", op, { rez: "r1" }, 31);
ok(B.stavSluzby(log, "a").stav === "caka", "a stále čaká (r3)");
ok(B.zoradene(S, log, "vodic")[0].sluzba.id === "a", "a ostáva hore");
// schválenie: zmizne
ok(z("a", "schvalena", op, { rez: "r3" }, 40).ok, "schválenie ok");
ok(!B.zoradene(S, log, "vodic").some((x) => x.sluzba.id === "a") && !B.zoradene(S, log, "vyprava").some((x) => x.sluzba.id === "a"), "schválená zmizne");
ok(!z("a", "schvalena", op, { rez: "r3" }, 41).ok, "druhé schválenie sa nepodarí");
// vodič nemôže schváliť ani skryť
ok(!z("b", "skryta", v1, {}, 50).ok, "vodič neskrýva");
// skrývanie
ok(z("b", "skryta", op, {}, 51).ok, "operátor skryje");
ok(!B.zoradene(S, log, "vodic").some((x) => x.sluzba.id === "b"), "skrytá nie je pre vodiča");
ok(B.zoradene(S, log, "vyprava").some((x) => x.sluzba.id === "b" && !x.stav.viditelna), "skrytá je pre výpravcu s príznakom");
// zákaz od nadriadeného
ok(!z("b", "zakaz_skryvania", op, { }, 52).ok || false, "operátor nemôže zakázať (sluzba b)");
ok(z("*", "zakaz_skryvania", nad, {}, 53).ok, "nadriadený zakáže");
ok(!z("b", "zverejnena", op, {}, 54).ok, "operátor po zákaze nezverejní");
ok(z("b", "zverejnena", nad, {}, 55).ok, "nadriadený zverejní");
z("*", "povolenie_skryvania", nad, {}, 56);
ok(z("c", "skryta", op, {}, 57).ok, "po povolení operátor skrýva");
// denník
const h = B.historia(log, "a");
ok(h[0].text === "Pridaná voľná služba" && h[h.length - 1].text === "Rezervácia schválená" && h.every((x) => x.kto && x.cas), "denník a");
// zmizne z dát
const S2 = S.filter((s) => s.id !== "c");
const n = B.zosuladSData(log, S2, 60); ok(n.length === 1 && n[0].typ === "odstranena_z_dat" && n[0].sluzba === "c", "c zmizla z dát");
// odobratá obsadená inou cestou, s aktívnou rezerváciou
let L2 = []; const z2 = (sl, ty, u, d, c) => { const r = B.vytvor(L2, sl, ty, u, d, c); if (r.ok) L2.push(r.zaznam); return r; };
L2.push(...B.zosuladSData(L2, S, 1)); z2("b", "rezervovana", v1, { rez: "q1" }, 5);
ok(!B.odober(L2, "b", v1, "x", 6).ok, "vodič neodoberie");
const od = B.odober(L2, "b", op, "", 7); ok(od.ok && od.zaznamy.length === 2 && od.zaznamy[1].typ === "rezervacia_zanikla", "odobratie zruší rezerváciu");
L2.push(...od.zaznamy);
ok(!B.zoradene(S, L2, "vyprava").some((x) => x.sluzba.id === "b"), "odobratá nie je v zozname");
ok(B.stavRezervacii(L2, "b").q1.stav === "zanikla", "rezervácia zanikla");
ok(B.historia(L2, "b").map((x) => x.typ).join() === "pridana,rezervovana,odobrata,rezervacia_zanikla", "denník odobratia");
// zmizla z dát s aktívnou rezerváciou
let L3 = []; L3.push(...B.zosuladSData(L3, S, 1)); { const r = B.vytvor(L3, "c", "rezervovana", v2, { rez: "w1" }, 2); L3.push(r.zaznam); }
const zm = B.zosuladSData(L3, S.filter((s) => s.id !== "c"), 3); ok(zm.length === 2 && zm[0].typ === "odstranena_z_dat" && zm[1].typ === "rezervacia_zanikla", "zmiznutie zruší rezerváciu");
console.log(chyby ? "CHYBY: " + chyby : "Všetko v poriadku (burza-sprava)"); process.exit(chyby ? 1 : 0);
