/* Automatické načítanie najnovšieho exportu z Disku Google (po jednorazovom prihlásení cez Google).
   Súbor sa hľadá podľa názvu; stiahne sa len keď je novší než naposledy načítaný. */
(function () {
  var CFG = window.DPB_GOOGLE || {};
  var K_LINK = "dpb-disk-pripojeny", K_MT = "dpb-disk-mt", K_KONTROLA = "dpb-disk-kontrola";
  var K_TOK = "dpb-disk-tok", popupUz = false, token = null, tokenDo = 0, klient = null, gsiP = null, caka = null, bezi = false, poslednyPokus = 0;

  function el(id) { return document.getElementById(id); }
  function ls(k, v) {
    try {
      if (v === undefined) return localStorage.getItem(k);
      if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v);
    } catch (e) {}
    return null;
  }
  function nastavene() { return !!(CFG.clientId && CFG.clientId.length > 10); }
  function pripojene() { return ls(K_LINK) === "1"; }
  function toast(t, ms) { if (window._showToast) window._showToast(t, ms); }
  function pred(ts) {
    var m = Math.round((Date.now() - ts) / 60000);
    if (m < 1) return "práve teraz";
    if (m < 60) return "pred " + m + " min";
    if (m < 1440) return "pred " + Math.round(m / 60) + " hod";
    return "pred " + Math.round(m / 1440) + " dň";
  }

  (function () {
    try {
      var t = JSON.parse(ls(K_TOK) || "null");
      if (t && t.t && t.do > Date.now() + 120000) { token = t.t; tokenDo = t.do; }
      else if (t) ls(K_TOK, null); // expirovaný token v úložisku nenechávame
    } catch (e) { ls(K_TOK, null); }
  })();
  function platnyToken() {
    var ok = !!(token && Date.now() < tokenDo - 60000);
    if (!ok && ls(K_TOK)) ls(K_TOK, null);
    return ok;
  }
  // odhlásenie: token zabudnúť (aj v pamäti) a požiadať Google o jeho zrušenie
  function zabudniToken() {
    var t = token;
    token = null; tokenDo = 0; ls(K_TOK, null); ls(K_LINK, null); ls(K_MT, null);
    try { if (t && window.google && google.accounts && google.accounts.oauth2) google.accounts.oauth2.revoke(t, function () {}); } catch (e) {}
  }
  // Hľadanie LEN v jednom priečinku (CFG.priecinokId = ID priečinka na Disku, z jeho adresy za /folders/).
  // Bez ID sa nehľadá nič (nikdy nie v celom Disku): vodič dostane zrozumiteľnú chybu.
  var CHYBA_PRIECINOK = "Disk Google nie je nastavený: chýba ID priečinka (správca ho doplní v nastavení)";
  function priecinokOk() { return !!(CFG.priecinokId && String(CFG.priecinokId).replace(/[^\w-]/g, "").length > 10); }
  function vPriecinku(q) {
    if (!priecinokOk()) throw new Error(CHYBA_PRIECINOK);
    return q + " and '" + String(CFG.priecinokId).replace(/[^\w-]/g, "") + "' in parents";
  }
  // Fail-closed: súbor sa použije, len ak API potvrdí, že je v nastavenom priečinku.
  // Súbor bez údaja o priečinku (parents) sa zahodí, aj keby ho API vrátilo.
  function lenZPriecinka(j) {
    if (!j || !j.files) return j;
    j.files = j.files.filter(function (f) { return f.parents && f.parents.indexOf(CFG.priecinokId) >= 0; });
    return j;
  }

  function gsi() {
    if (window.google && google.accounts && google.accounts.oauth2) return Promise.resolve();
    if (!gsiP) gsiP = new Promise(function (ok, zle) {
      var s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client"; s.async = true;
      s.onload = ok;
      s.onerror = function () { gsiP = null; s.remove(); zle(new Error("Bez pripojenia")); };
      document.head.appendChild(s);
    });
    return gsiP;
  }
  // tichá požiadavka (prompt "") funguje, ak už raz prebehlo povolenie a Chrome dovolí okno
  function dajToken(prvy) {
    if (token && Date.now() < tokenDo - 60000) return Promise.resolve(token);
    return gsi().then(function () {
      return new Promise(function (ok, zle) {
        caka = { ok: ok, zle: zle };
        if (!klient) klient = google.accounts.oauth2.initTokenClient({
          client_id: CFG.clientId,
          scope: "https://www.googleapis.com/auth/drive.readonly",
          callback: function (r) {
            var c = caka; caka = null;
            if (!c) return;
            if (r && r.access_token) { token = r.access_token; tokenDo = Date.now() + (r.expires_in || 3600) * 1000; ls(K_TOK, JSON.stringify({ t: token, do: tokenDo })); c.ok(token); }
            else c.zle(new Error((r && r.error) || "Prihlásenie zlyhalo"));
          },
          error_callback: function (e) {
            var c = caka; caka = null;
            if (c) c.zle(new Error((e && e.type) || "Prihlásenie zlyhalo"));
          },
        });
        klient.requestAccessToken(prvy ? {} : { prompt: "" });
      });
    });
  }
  function api(url, ako) {
    return fetch(url, { headers: { Authorization: "Bearer " + token } }).then(function (r) {
      if (r.status === 401) { token = null; ls(K_TOK, null); throw new Error("Prihlásenie vypršalo"); }
      if (!r.ok) throw new Error("Disk Google: chyba " + r.status);
      return ako === "blob" ? r.blob() : r.json();
    });
  }
  function najdi() {
    var q;
    try { q = vPriecinku("name='" + CFG.nazovSuboru + "' and trashed=false"); } catch (e) { return Promise.reject(e); }
    return api("https://www.googleapis.com/drive/v3/files?q=" + encodeURIComponent(q) +
      "&orderBy=modifiedTime%20desc&pageSize=5&fields=files(id,name,modifiedTime,size,parents)").then(function (j) {
      return (lenZPriecinka(j).files || [])[0] || null;
    });
  }

  // PRAVA.csv (viditeľnosť funkcií) – nezávisle od D_VYPR_POL.csv; chyba sa ticho ignoruje
  var pravaStav = "";
  function pravaZDisku(ukaz) {
    druhaPracaZDisku();
    var a = stiahniText("PRAVA.csv", function (t) { return window.DpbPrava && window.DpbPrava.nastav(t, true); });
    var b = stiahniText("SKUPINY.csv", function (t) { return window.DpbPrava && window.DpbPrava.nastavSkupiny(t, true); });
    var c = stiahniText("SPRAVY.csv", function (t) { return window.DpbSpravy && window.DpbSpravy.nastav(t, true); });
    var d = stiahniText("OSOBY.csv", function (t) { return window.DpbUvod && window.DpbUvod.nastavOsoby(t, true); });
    Promise.all([a, b, c, d]).then(function (r) {
      pravaStav = "PRAVA.csv: " + r[0] + " · SKUPINY.csv: " + r[1] + " · SPRAVY.csv: " + r[2] + (window.DpbSpravy ? " (" + window.DpbSpravy.info() + ")" : "") + " · OSOBY.csv: " + r[3] + (window.DpbPrava ? " · " + window.DpbPrava.info() : "");
      if (ukaz) toast(pravaStav, 6000);
      obnovStav();
    });
  }
  // Druhá práca: priečinok s názvom = osobné číslo vodiča; všetky súbory .ics v ňom (každý vodič vidí len svoj)
  function druhaPracaZDisku() {
    var r = window.appState && window.appState.currentDriver;
    if (!r || !window.DpbDruhaPraca || !token) return Promise.resolve("");
    var q;
    try { q = vPriecinku("name='" + String(r).replace(/'/g, "") + "' and mimeType='application/vnd.google-apps.folder' and trashed=false"); } catch (e) { return Promise.resolve(""); }
    return api("https://www.googleapis.com/drive/v3/files?q=" + encodeURIComponent(q) + "&pageSize=1&fields=files(id,parents)").then(function (j) {
      var f = (lenZPriecinka(j).files || [])[0];
      if (!f) return "";
      var q2 = "'" + f.id + "' in parents and trashed=false";
      return api("https://www.googleapis.com/drive/v3/files?q=" + encodeURIComponent(q2) + "&pageSize=50&fields=files(id,name,mimeType)").then(function (l) {
        var vs = l.files || [];
        var fs = vs.filter(function (x) { return /\.ics$/i.test(x.name || ""); });
        var im = vs.filter(function (x) { return /^image\//.test(x.mimeType || "") || /\.(svg|png|jpe?g|webp)$/i.test(x.name || ""); })[0];
        var pr = [];
        if (im) pr.push(api("https://www.googleapis.com/drive/v3/files/" + im.id + "?alt=media", "blob").then(function (b) { DpbDruhaPraca.obrazokZDisku(String(r), b); }));
        return Promise.all(pr).then(function () {
          return Promise.all(fs.map(function (x) {
            return api("https://www.googleapis.com/drive/v3/files/" + x.id + "?alt=media", "blob").then(function (b) { return b.text(); });
          }));
        }).then(function (t) { return t.length ? String(DpbDruhaPraca.zTextov(String(r), t, "Disk Google · " + fs.length + " súb.")) : ""; });
      });
    }).catch(function () { return ""; });
  }

  function stiahniText(nazov, hotovo) {
    var q;
    try { q = vPriecinku("name='" + nazov + "' and trashed=false"); } catch (e) { return Promise.resolve("chyba: " + e.message); }
    return api("https://www.googleapis.com/drive/v3/files?q=" + encodeURIComponent(q) + "&orderBy=modifiedTime%20desc&pageSize=1&fields=files(id,parents)").then(function (j) {
      var f = (lenZPriecinka(j).files || [])[0];
      if (!f) return "na Disku nenájdený";
      return api("https://www.googleapis.com/drive/v3/files/" + f.id + "?alt=media", "blob").then(function (b) { return b.text(); }).then(function (t) {
        return hotovo(t) ? "načítaný" : "načítaný, ale zlý formát (chýba hlavička SUBJEKT / SKUPINA;OSOBNE_CISLO / SEKCIA;NADPIS / OSOBNE_CISLO;NASTUP)";
      });
    }).catch(function (e) { return "chyba: " + (e && e.message ? e.message : "?"); });
  }

  // jeden súbor z Disku podľa názvu (napr. originál dopravného príkazu) -> Promise<Blob>
  function suborZDisku(nazov) {
    if (!nastavene()) return Promise.reject(new Error("Disk Google nie je nastavený"));
    return dajToken(false).then(function () {
      var q = vPriecinku("name='" + String(nazov).replace(/['\\]/g, "") + "' and trashed=false");
      return api("https://www.googleapis.com/drive/v3/files?q=" + encodeURIComponent(q) + "&orderBy=modifiedTime%20desc&pageSize=1&fields=files(id,parents)");
    }).then(function (j) {
      var f = (lenZPriecinka(j).files || [])[0];
      if (!f) throw new Error("Súbor sa na Disku nenašiel");
      return api("https://www.googleapis.com/drive/v3/files/" + f.id + "?alt=media", "blob");
    });
  }

  function stav(t) { var e = el("profilDiskStav"); if (e) e.textContent = t; }
  function obnovStav() {
    if (!nastavene()) return;
    var k = parseInt(ls(K_KONTROLA) || "0", 10), b = el("profilDiskBtn");
    stav((pripojene() ? (k ? "Pripojené · kontrola " + pred(k) : "Pripojené") : "Nepripojené") + (pravaStav ? " · " + pravaStav : ""));
    if (b) b.textContent = pripojene() ? "Skontrolovať Disk teraz" : "Pripojiť Disk Google";
  }

  // hlavná funkcia: prvy = prvé pripojenie (okno s povolením); ticho = bez hlášok, ak sa nič nenašlo
  function skontroluj(prvy, ticho, start) {
    if (!nastavene() || bezi) return Promise.resolve(false);
    if (!priecinokOk()) { stav(CHYBA_PRIECINOK); if (!ticho) toast(CHYBA_PRIECINOK, 5000); return Promise.resolve(false); }
    bezi = true; poslednyPokus = Date.now();
    var b = el("profilDiskBtn"); if (b) { b.disabled = true; }
    stav("Kontrolujem…");
    var ik = function (z) { if (window.DpbIkony) DpbIkony.nacitava(z); };
    ik(true);
    return dajToken(!!prvy).then(function () {
      ls(K_LINK, "1");
      pravaZDisku(!ticho);
      return najdi();
    }).then(function (f) {
      ls(K_KONTROLA, String(Date.now()));
      if (!f) { if (!ticho) toast("Súbor " + CFG.nazovSuboru + " som na Disku nenašiel", 4000); return false; }
      if (ls(K_MT) === f.modifiedTime) { if (!ticho) toast("Dáta sú aktuálne"); return false; }
      stav("Sťahujem…");
      return api("https://www.googleapis.com/drive/v3/files/" + f.id + "?alt=media", "blob").then(function (blob) {
        var file = new File([blob], f.name, { type: "text/csv" });
        if (start) {
          var inp = el("importCsvInput"), dt = new DataTransfer();
          dt.items.add(file); inp.files = dt.files;
          inp.dispatchEvent(new Event("change", { bubbles: true }));
          return true;
        }
        return window._nacitajNoveData(file);
      }).then(function () {
        ls(K_MT, f.modifiedTime);
        toast("Nové dáta z Disku načítané");
        if (window.Profil && Profil.obnovInfo) Profil.obnovInfo();
        return true;
      });
    }).catch(function (e) {
      if (!ticho || (e && /Prihlásenie vypršalo/.test(e.message))) toast("Disk Google: " + (e && e.message ? e.message : "chyba"), 4000);
      return false;
    }).then(function (r) {
      bezi = false;
      if (!start || !r) ik(false);
      if (b) b.disabled = false;
      obnovStav();
      return r;
    });
  }

  // automaticky: pri prvom dotyku po otvorení appky a potom keď sa appka vráti do popredia (najviac raz za 10 min)
  function auto() {
    if (!nastavene() || !pripojene() || bezi) return;
    var ls_ = el("loginScreen"); if (!ls_ || !ls_.classList.contains("hidden")) return;
    if (Date.now() - poslednyPokus < 10 * 60000) return;
    if (!platnyToken()) {
      if (popupUz) return;
      popupUz = true;
    }
    skontroluj(false, true);
  }
  document.addEventListener("click", auto, { passive: true });
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible" && platnyToken()) { poslednyPokus = Math.min(poslednyPokus, Date.now() - 10 * 60000); setTimeout(auto, 300); }
  });

  document.addEventListener("DOMContentLoaded", function () {
    var sb = el("importDiskBtn");
    if (sb && nastavene()) {
      sb.classList.remove("hidden");
      sb.addEventListener("click", function () {
        var pr = el("importProgress");
        if (pr) pr.textContent = "Pripájam Disk Google…";
        skontroluj(true, false, true).then(function (ok) {
          if (!ok && pr && /Pripájam/.test(pr.textContent)) pr.textContent = "Nepodarilo sa načítať z Disku. Skús Nahrať CSV.";
        });
      });
    }
    var karta = el("profilDiskKarta");
    if (!karta) return;
    if (!nastavene()) { karta.classList.add("hidden"); var bt = el("profilDiskBtn"); if (bt) bt.classList.add("hidden"); return; }
    var b = el("profilDiskBtn");
    if (b) b.addEventListener("click", function () { skontroluj(!pripojene(), false); });
    obnovStav();
  });
  window.DpbDisk = { zabudniToken: zabudniToken, subor: suborZDisku, druhaPraca: druhaPracaZDisku, skontroluj: skontroluj, auto: auto, obnovStav: obnovStav };
})();
