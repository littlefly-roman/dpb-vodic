
async function openGrafikonStriedac(kurzy, dateKey) {
  const modal = window._grafikonModal();
  const content = window._grafikonContent();
  const left = window._grafikonLeft();
  const right = window._grafikonRight();
  const live = window._grafikonLive();
  const appState = window._appState();

  if (!modal || !content) return;

  modal.classList.add("active");
  content.innerHTML = '<div class="grafikon-loading">Načítavam grafikon striedača…</div>';
  left.textContent = kurzy.length ? kurzy[0].kurz.split("/")[0] + " – striedač" : "Striedač";
  right.textContent = "";
  live.classList.add("hidden");

  const folders = window._dataFolders ? window._dataFolders() : ["20260216"];
  const folder = (window.Calendar && window.Calendar.findDataFolder)
    ? window.Calendar.findDataFolder(dateKey, folders)
    : folders[0];

  if (!folder) {
    content.innerHTML = '<div class="grafikon-error">Dáta nie sú dostupné.</div>';
    return;
  }

  const base = "data/" + folder + "/";
  const typDna = window.Calendar ? window.Calendar.getDayType(dateKey || appState.selectedDate) : 1;

  // Načítaj podporné súbory (raz pre všetky kurzy)
  const linky = [...new Set(kurzy.map(k => parseInt(k.kurz.split("/")[0])))];
  const jrMap = {}, smMap = {};
  let cileText, staniceText;

  try {
    [cileText, staniceText] = await Promise.all([
      window._loadText(base + "CILE.CL"),
      window._loadText(base + "STANICE.ZS"),
    ]);
    await Promise.all(linky.map(async (l) => {
      const kody = kurzy
        .filter((k) => parseInt(k.kurz.split("/")[0]) === l)
        .map((k) => String(l).padStart(3, "0") + String(parseInt(k.kurz.split("/")[1])).padStart(2, "0") + typDna);
      [jrMap[l], smMap[l]] = await Promise.all([
        window._loadJR(base, l, kody),
        window._loadText(base + l + ".SM"),
      ]);
    }));
  } catch(e) {
    content.innerHTML = '<div class="grafikon-error">Chyba načítania dát.</div>';
    return;
  }

  if (!cileText || !staniceText) {
    content.innerHTML = '<div class="grafikon-error">Chýbajú súbory CILE.CL alebo STANICE.ZS.</div>';
    return;
  }

  const stanice = window._parseKV(staniceText);
  const ciele = window._parseKV(cileText);

  content.innerHTML = "";
  const fragment = document.createDocumentFragment();

  const now = new Date();
  const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  const _fdk = (window.DpbCas && window.DpbCas.formatDateKey) || window.formatDateKey;
  const isToday = !!_fdk && dateKey === _fdk(new Date());

  let scrollTarget = null;

  for (const seg of kurzy) {
    const parts = seg.kurz.split("/");
    const linka = parseInt(parts[0]);
    const kurz = String(parseInt(parts[1])).padStart(2, "0");
    const jr = jrMap[linka];
    const sm = smMap[linka];

    if (!jr || !sm) continue;

    const smMapa = window._parseSM(sm);
    const obehCode = "#" + String(linka).padStart(3, "0") + kurz + typDna;
    const spoje = window._parseSpoje(window._extractObeh(jr, obehCode));

    if (!spoje.length) continue;
    await window._doplnSM(base, smMapa, spoje);

    const preberaSec = seg.prebera ? seg.prebera.split(":").reduce((a,v,i) => a + parseInt(v) * [3600,60,1][i], 0) : null;
    const odovzdavaSec = seg.odovzdava ? seg.odovzdava.split(":").reduce((a,v,i) => a + parseInt(v) * [3600,60,1][i], 0) : null;

    for (let _spojIdx = 0; _spojIdx < spoje.length; _spojIdx++) {
      const spoj = spoje[_spojIdx];
      const cielKod = smMapa[spoj.linka + "_" + spoj.smer];
      const cielBS = window._cielSkolskehoSpoja(spoj, spoje, smMapa, ciele);
      // školský spoj: cieľ = posledná zastávka spoja
      const cielNazov = window._skolskaLinka(cielBS) && spoj.zastavky.length
        ? (stanice[spoj.zastavky[spoj.zastavky.length - 1].kod] || cielBS) : cielBS;

      const casOdchodu = spoj.zastavky.length ? spoj.zastavky[0].time.substring(0, 5) : "";
      const smerPovodu = spoj.zastavky.length ? (stanice[spoj.zastavky[0].kod] || "") : "";

      // Filtruj len relevantné zastávky (v rozsahu prebera–odovzdava)
      const relevantne = preberaSec !== null && odovzdavaSec !== null
        ? spoj.zastavky.filter(z => {
            const s = z.time.split(":").reduce((a,v,i) => a + parseInt(v) * [3600,60,1][i], 0);
            return s >= preberaSec && s <= odovzdavaSec;
          })
        : spoj.zastavky;

      if (!relevantne.length) continue;

      const dir = document.createElement("div");
      const vlastnyBS = ciele[cielKod] || spoj.smer; // cieľ spoja podľa BS300 (bez úpravy školských)
      const bezCestujucich = window._jeSluzobna(vlastnyBS) || (spoj.zastavky.length > 0 && spoj.zastavky.every((z) => /^(Dp|Depo)[.\s]/i.test(stanice[z.kod] || ""))); // služobná jazda / presun len po vozovni
      const nLinky = parseInt(String(spoj.linka).replace(/^L/, ""));
      dir.className = "grafikon-direction" + (bezCestujucich ? " np" : nLinky >= 400 && nLinky < 500 ? " noc" : "");
      dir.style.cssText = "display:flex;justify-content:space-between;align-items:baseline;";
      const kEl = document.createElement("span");
      kEl.style.cssText = "font-size:1.0625rem;font-weight:700;color:inherit;";
      kEl.textContent = window._popisSpoja(spoj, linka, kurz, cielBS);
      const sEl = document.createElement("span");
      sEl.className = "g-ciel";
      sEl.textContent = "→ " + cielNazov;
      dir.appendChild(kEl);
      dir.appendChild(sEl);
      fragment.appendChild(dir);

      relevantne.forEach((z) => {
        const stopSec = z.time.split(":").reduce((a,v,i) => a + parseInt(v) * [3600,60,1][i], 0);
        const nazov = stanice[z.kod] || z.kod;

        const row = document.createElement("div");
        row.className = "grafikon-row my-service";
        if (bezCestujucich || window._jeDp(nazov)) row.classList.add("nepreprava");

        row.dataset.sec = stopSec;
        if (isToday) {
          if (stopSec < nowSec) row.classList.add("past");
          else if (!scrollTarget) scrollTarget = row;
        } else if (!scrollTarget) scrollTarget = row;

        const isLast = relevantne.indexOf(z) === relevantne.length - 1;
        const kolajInfo = isLast
          ? window.getKolajInfo(linka, parseInt(kurz), typDna, nazov, casOdchodu, smerPovodu, dateKey, spoj.zastavky.slice(0, -1).map((q) => String(q.time).substring(0, 5)))
          : null;

        row.innerHTML = `
          <div class="g-time">${window.DpbPomocne.esc(z.time.substring(0,5))}</div>
          <div class="g-stop">${window.DpbPomocne.esc(nazov)}</div>
          <div class="g-my">●</div>
          ${kolajInfo ? `<div class="g-kolaj">${window.DpbPomocne.esc(kolajInfo)}</div>` : ""}
        `;
        fragment.appendChild(row);
      });
    }
  }

  content.appendChild(fragment);

  if (isToday) {
    // LIVE: značka „Teraz“ sa presunie na ďalšiu zastávku presne v čase odchodu tej označenej (ako pri službe)
    appState.grafikonFollow = true;
    live.classList.remove("hidden", "off");
    live.textContent = "● LIVE";
    live.setAttribute("aria-pressed", "true");
    if (appState.grafikonInterval) { clearTimeout(appState.grafikonInterval); appState.grafikonInterval = null; }
    const oznac = (scroll) => {
      if (!modal.classList.contains("active")) return;
      const n2 = new Date();
      const sec = n2.getHours() * 3600 + n2.getMinutes() * 60 + n2.getSeconds();
      const rows = Array.from(content.querySelectorAll(".grafikon-row.my-service"));
      let cur = null;
      rows.forEach((r) => {
        const b = r.querySelector(".g-badge"); if (b) b.remove();
        r.classList.remove("teraz");
        const past = +r.dataset.sec < sec;
        r.classList.toggle("past", past);
        if (!past && !cur) cur = r;
      });
      content.querySelectorAll(".grafikon-direction.aktualny").forEach((d) => d.classList.remove("aktualny"));
      if (cur) {
        cur.classList.add("teraz");
        for (let q = cur.previousElementSibling; q; q = q.previousElementSibling)
          if (q.classList && q.classList.contains("grafikon-direction")) { q.classList.add("aktualny"); break; }
        cur.insertAdjacentHTML("beforeend", '<div class="g-badge">Teraz ›</div>');
        if (scroll && appState.grafikonFollow !== false)
          content.scrollTo({ top: Math.max(0, cur.offsetTop - content.clientHeight / 2 + cur.clientHeight / 2), behavior: "smooth" });
      }
      document.dispatchEvent(new CustomEvent("grafikon-teraz", { detail: cur ? cur.querySelector(".g-stop").textContent.trim() : null }));
      clearTimeout(appState.grafikonInterval);
      if (cur) {
        const ms = Math.min(600000, Math.max(800, (+cur.dataset.sec - (sec + n2.getMilliseconds() / 1000)) * 1000 + 400));
        appState.grafikonInterval = setTimeout(() => oznac(true), ms);
      }
    };
    window._grafikonRedraw = () => oznac(true);
    document.addEventListener("visibilitychange", function poPozadi() {
      if (!modal.classList.contains("active")) { document.removeEventListener("visibilitychange", poPozadi); return; }
      if (!document.hidden) oznac(true);
    });
    oznac(false);
  }

  if (scrollTarget) {
    setTimeout(() => {
      const offset = scrollTarget.offsetTop - content.clientHeight / 2 + scrollTarget.clientHeight / 2;
      content.scrollTo({ top: Math.max(0, offset), behavior: "smooth" });
    }, 60);
  }
}

// Obratiská kurzu: spoje kurzu, ktoré končia v rozsahu služby a majú v grafikone poznámku o prejazde obratiskom (koľaj).
// Vráti [{ cas: "H:MM:SS" (príchod na konečnú), nazov (konečná), kolaj (text koľaje) }] zoradené podľa času.
window.obratiskaKurzu = async function (kurz, dateKey, od, do_) {
  try {
    const p = String(kurz).split("/");
    if (!p[1] || !window.getKolajInfo) return [];
    const linka = parseInt(p[0]), kn = String(parseInt(p[1])).padStart(2, "0");
    const folders = window._dataFolders ? window._dataFolders() : [];
    const folder = window.Calendar && window.Calendar.findDataFolder ? window.Calendar.findDataFolder(dateKey, folders) : null;
    if (!folder) return [];
    const base = "data/" + folder + "/";
    const d = new Date(+dateKey.slice(0, 4), +dateKey.slice(5, 7) - 1, +dateKey.slice(8, 10));
    const typDna = window.Calendar.getDayType(d);
    const sek = (t) => { if (typeof t === "number") return t; const q = String(t || "").split(":"); return q.length > 1 ? (+q[0]) * 3600 + (+q[1]) * 60 + (+q[2] || 0) : null; };
    let odS = sek(od), doS = sek(do_);
    if (odS == null || doS == null) return [];
    doS = window.DpbCas.koniecPoPolnoci(odS, doS, 86400);
    const kod = String(linka).padStart(3, "0") + kn + typDna;
    const [staniceText, jr, sm] = await Promise.all([
      window._loadText(base + "STANICE.ZS"),
      window._loadJR(base, linka, [kod]),
      window._loadText(base + linka + ".SM"),
    ]);
    if (!staniceText || !jr || !sm) return [];
    const stanice = window._parseKV(staniceText);
    // súradnice zastávok (STANICE.ZS: kód, názov, dĺžka, šírka) – na spúšťanie upozornenia podľa polohy
    const polohy = {};
    for (const riadok of staniceText.split("\n")) {
      const q = riadok.trim().split("\t");
      if (q.length < 4) continue;
      const lo = parseFloat(String(q[2]).replace(",", ".")), la = parseFloat(String(q[3]).replace(",", "."));
      if (isFinite(lo) && isFinite(la)) polohy[q[0].trim()] = [la, lo];
    }
    const smMapa = window._parseSM(sm);
    const spoje = window._parseSpoje(window._extractObeh(jr, "#" + String(linka).padStart(3, "0") + kn + typDna));
    if (!spoje.length) return [];
    await window._doplnSM(base, smMapa, spoje);
    const out = [];
    spoje.forEach((spoj) => {
      if (!spoj.zastavky.length) return;
      const prva = spoj.zastavky[0], last = spoj.zastavky[spoj.zastavky.length - 1];
      let t = sek(last.time);
      if (t == null) return;
      if (t < odS && t + 86400 <= doS + 60) t += 86400;
      if (t < odS || t > doS) return;
      const nazov = stanice[last.kod] || last.kod;
      const kolaj = window.getKolajInfo(linka, parseInt(kn), typDna, nazov, prva.time.substring(0, 5), stanice[prva.kod] || "", dateKey, spoj.zastavky.slice(0, -1).map((q) => String(q.time).substring(0, 5)));
      if (!kolaj) return;
      const tt = t % 86400;
            // Spúšťacia zastávka: štandardne samotná konečná (príchod na obratisko); výnimky = zastávka pred ňou:
      // konečná Zlaté piesky, Hlavná stanica, Stn. Vinohrady (tam je pred ňou Nám. Biely kríž)
      const pred1 = spoj.zastavky.length > 1 ? spoj.zastavky[spoj.zastavky.length - 2] : null;
      const vynimka = nazov === "Zlaté piesky" || nazov === "Hlavná stanica" || nazov === "Stn. Vinohrady";
      const pz = vynimka ? pred1 : last;
      const pp = pz && polohy[pz.kod] ? { kod: pz.kod, nazov: stanice[pz.kod] || pz.kod, lat: polohy[pz.kod][0], lon: polohy[pz.kod][1] } : null;
      // zastávka pred spúšťacou zastávkou: z jej polohy sa električka musí priblížiť (jazda správnym smerom)
      const iz = spoj.zastavky.length - (vynimka ? 2 : 1);
      const pz0 = iz >= 1 ? spoj.zastavky[iz - 1] : null;
      const pp0 = pz0 && polohy[pz0.kod] ? { kod: pz0.kod, nazov: stanice[pz0.kod] || pz0.kod, lat: polohy[pz0.kod][0], lon: polohy[pz0.kod][1] } : null;
      out.push({ t, cas: Math.floor(tt / 3600) + ":" + String(Math.floor((tt % 3600) / 60)).padStart(2, "0") + ":" + String(tt % 60).padStart(2, "0"), nazov, kolaj, pred: pp, pred0: pp0 });
    });
    // Výhybky: polohy a popisy z data/vyhybky.json (označené na mape); vetvu určuje trasa jazdy (zastávky za výhybkou).
    // Okno sa ukáže ~100 m pred výhybkou (rozhoduje obratisko.js podľa polohy), v časovom režime pri odchode zo zastávky pred výhybkou.
    const VM = window.VYHYBKY_MODEL;
    let vyhybky = [];
    try {
      if (VM) {
        if (!window._vyhybkyData) window._vyhybkyData = Promise.all([fetch("data/vyhybky.json").then((r) => r.json()), fetch("data/vyhybky-cisla.json").then((r) => r.json()).catch(() => ({}))]).then((a) => { const tun = (a[0].vyhybky || []).find((v) => /^vjazd do tunela/i.test(v.popis || "")); return (a[0].vyhybky || []).map((v, i) => { const q = VM.parsuj(v); if (q) { q.cislo = a[1][i + 1] || ""; if (q.cislo === "23" && tun) q.tunel = { lat: tun.lat, lon: tun.lon }; } return q; }).filter(Boolean); }).catch(() => []);
        vyhybky = await window._vyhybkyData;
      }
    } catch (e) {}
    const znamN = {};
    Object.keys(stanice).forEach((k) => { znamN[VM ? VM.norm(stanice[k]) : ""] = 1; });
    spoje.forEach((spoj) => {
      // doplnenie zastávok, cez ktoré sa prechádza bez zastavenia (napr. Vazovova medzi Krížnou a Blumentálom)
      const zs = [];
      spoj.zastavky.forEach((z, q) => {
        zs.push(z);
        const nx = spoj.zastavky[q + 1];
        (nx && VM.vloz([z.kod, nx.kod]).slice(1, -1) || []).forEach((kv) => {
          // čas prechodu = podľa vzdialenosti medzi zastávkami (pri dlhom úseku, napr. dojazd do vozovne, by čas odchodu bol o minúty skorší)
          let tv = z.time;
          const a = sek(z.time), b2 = sek(nx.time);
          if (a != null && b2 != null && polohy[z.kod] && polohy[kv] && polohy[nx.kod]) {
            const d1 = VM.dm(polohy[z.kod][0], polohy[z.kod][1], polohy[kv][0], polohy[kv][1]), d2 = VM.dm(polohy[kv][0], polohy[kv][1], polohy[nx.kod][0], polohy[nx.kod][1]);
            let bb = b2; if (bb < a) bb += 86400;
            if (d1 + d2 > 0) tv = Math.floor((a + (bb - a) * d1 / (d1 + d2)) % 86400);
          }
          zs.push({ kod: kv, time: tv, virtual: true });
        });
      });
      const trasa = zs.map((z) => stanice[z.kod] || z.kod), vTrase = [];
      // výjazd z depa (jazda z Dp/Depo na 1–2 zastávky): električka štartuje z haly a výhybkou prejde ešte pred prvou zastávkou,
      // preto sa pri nej nekontroluje, či výhybka leží „za“ zastávkou v smere jazdy
      const jeDepoN = (z) => /^(dp|depo)\b/i.test(String(stanice[z.kod] || ""));
      const vyjazdDepo = spoj.zastavky.length <= 2 && jeDepoN(spoj.zastavky[0]);
      vyhybky.forEach((sw, k) => {
        const r = VM.zhoda(sw, trasa, znamN, zs.map((z) => (!vyjazdDepo && polohy[z.kod] ? { lat: polohy[z.kod][0], lon: polohy[z.kod][1], kod: z.kod } : null)));
        if (r.i == null) return;
        // popis „zastávka; vetva A/vetva B“ = výhybka proti hrotu pri jazde zo zastávky (tú vodič prestavuje);
        // „dojazd …“ je príjazdová výhybka do vozovne, tú vodič neprestavuje
        if (sw.dojazd) return;
        const z = zs[r.i];
        if (!polohy[z.kod]) return;
        let t = sek(z.time);
        if (t == null) return;
        if (t < odS && t + 86400 <= doS + 60) t += 86400;
        if (t < odS || t > doS) return;
        const tt = t % 86400;
        const cas = Math.floor(tt / 3600) + ":" + String(Math.floor((tt % 3600) / 60)).padStart(2, "0") + ":" + String(tt % 60).padStart(2, "0");
        const zl = polohy[z.kod];
        const vz = VM.dm(zl[0], zl[1], sw.lat, sw.lon);
        vTrase.push({ t: t + vz / 1e5 + (z.virtual ? 0.5 : 0), cas, nazov: (function (n) { return VM.nazovText ? VM.nazovText(n) : n; })((r.nepriamy || VM.norm(stanice[z.kod]) === VM.norm(sw.zast.replace(/^obratisko\s+/i, ""))) ? (stanice[z.kod] || sw.zast) : sw.zast.replace(/^obratisko\s+/i, "")), kolaj: "", vyhybka: true, smer: VM.smerText ? VM.smerText(r.vetva) : r.vetva, cislo: sw.cislo, ri: r.i, id: "#" + k, pred: { kod: z.kod, nazov: stanice[z.kod] || sw.zast, lat: zl[0], lon: zl[1], p1: (zs[r.i - 1] && polohy[zs[r.i - 1].kod]) ? { lat: polohy[zs[r.i - 1].kod][0], lon: polohy[zs[r.i - 1].kod][1] } : null }, x: sw.tunel ? { lat: sw.tunel.lat, lon: sw.tunel.lon } : { lat: sw.lat, lon: sw.lon }, tunel: !!sw.tunel });
      });
      // výhybky tesne za sebou (do 150 m): ďalšie okno sa spustí hneď, ako sa ukáže predchádzajúce (obe sa ukážu postupne)
      vTrase.sort((a, b) => a.t - b.t);
      vTrase.forEach((w, n) => {
        w.skup = w.id + "@" + w.cas;   // skupina je jedna jazda (rovnaká výhybka v iných spojoch je iná skupina)
        if (n > 0) {
          const q = vTrase[n - 1];
          // výhybky za sebou bez obsluhovanej zastávky medzi nimi = jedna skupina (jedno okno)
          let spolu = w.ri >= q.ri;
          for (let u = q.ri + 1; spolu && u <= w.ri; u++) if (!zs[u].virtual) spolu = false;
          if (spolu) w.skup = q.skup;
          if (VM.dm(q.x.lat, q.x.lon, w.x.lat, w.x.lon) <= 150) { w.pozadu = q.id; w.cas = q.cas; w.t = q.t + 0.0005; w.pred = q.pred; }
        }
        out.push(w);
      });
    });
    out.sort((a, b) => a.t - b.t);
    return out.map((x) => ({ cas: x.cas, nazov: x.nazov, kolaj: x.kolaj, pred: x.pred, pred0: x.pred0, vyhybka: x.vyhybka, smer: x.smer, hl: x.hl, id: x.id, x: x.x, pozadu: x.pozadu, cislo: x.cislo, skup: x.skup, tunel: x.tunel }));
  } catch (e) { return []; }
};
