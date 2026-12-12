/* =============================================================
   app/grafikon-modal.js — Okno s grafikonom kurzu (openGrafikon) a jeho živý režim.
   Vznikol rozdelením js/app/hlavna.js (Fáza 2); správanie je rovnaké.
   Závislosti: app/stav.js (appState, prvky stránky). Funkcie z iných
   modulov sa volajú cez window.DpbApp až pri použití, takže na poradí
   načítania modulov nezáleží (okrem stav.js, ktorý ide prvý).
============================================================= */
(() => {
        const A = window.DpbApp;
        const esc = window.DpbPomocne.esc; // všetko z CSV alebo od používateľa ide do innerHTML cez esc()
        const { formatDateKey, isToday, timeToSeconds } = window.DpbCas;
        const { loadText, loadJR, doplnSM, popisSpoja, skolskaLinka, cielSkolskehoSpoja, jeSluzobna, jeDp, extractObeh, parseSpoje, parseKV, parseSM } =
          window.GrafikonParsery;
        const { appState, grafikonModal, grafikonContent, grafikonLeft, grafikonRight, grafikonLive, closeGrafikonBtn } = A;

        /* ==========================
   GRAFIKON – PARSER
========================== */

        /* ==========================
   GRAFIKON – MODAL
========================== */

        async function openGrafikon(service) {
          const dateKey = service.datum || formatDateKey(appState.selectedDate);
          // zCP = otvorené zo Službového cestovného poriadku: LIVE tlačidlo je dostupné vždy
          // (sleduje aktuálny čas dňa), ale predvolene vypnuté. Z dashboardu (dnes) je LIVE zapnutý.
          const today = (service.datum ? service.datum === formatDateKey(new Date()) : isToday(appState.selectedDate)) || !!service.zCP;

          if (appState.grafikonInterval) {
            clearInterval(appState.grafikonInterval);
            appState.grafikonInterval = null;
          }

          // LIVE prepínač: zapnutý = poriadok sleduje aktuálny čas (posun na „Teraz“),
          // vypnutý = len ručné rolovanie, pozícia sa pri obnovení nemení.
          appState.grafikonFollow = !service.zCP;
          grafikonLive.classList.toggle("off", !appState.grafikonFollow);
          grafikonLive.textContent = appState.grafikonFollow ? "● LIVE" : "○ LIVE";
          grafikonLive.setAttribute("aria-pressed", appState.grafikonFollow ? "true" : "false");
          grafikonModal.classList.add("active");
          grafikonContent.innerHTML = `<div class="grafikon-loading">Načítavam grafikon…</div>`;
          grafikonLeft.textContent = `Linka ${service.line}`; // textContent je bezpečný sám, esc() by zobrazil napr. &amp;
          grafikonRight.textContent = `Vozidlo ${service.vehicleText || service.vehicle}`;
          grafikonLive.classList.add("hidden");

          const folder = Calendar.findDataFolder(dateKey, appState.dataFolders);
          if (!folder) {
            grafikonContent.innerHTML = `<div class="grafikon-error">Dáta pre tento dátum nie sú dostupné.</div>`;
            return;
          }

          const base = `data/${folder}/`;
          const linka = service.linka || parseInt(service.line.split("/")[0]);
          const kurz = String(
            service.kurz || service.line.split("/")[1],
          ).padStart(2, "0");
          const typ = service.typ || Calendar.getDayType(service.datum || appState.selectedDate);
          appState._grafDateKey = dateKey;
          const obehCode = "#" + String(linka).padStart(3, "0") + kurz + typ;

          const [jr, sm, cileText, staniceText] = await Promise.all([
            loadJR(base, linka, [obehCode]),
            loadText(base + linka + ".SM"),
            loadText(base + "CILE.CL"),
            loadText(base + "STANICE.ZS"),
          ]);

          if (!jr || !sm || !cileText || !staniceText) {
            grafikonContent.innerHTML = `<div class="grafikon-error">Nepodarilo sa načítať dáta.</div>`;
            return;
          }

          const stanice = parseKV(staniceText);
          const ciele = parseKV(cileText);
          const smMapa = parseSM(sm);
          const spoje = parseSpoje(extractObeh(jr, obehCode));
          await doplnSM(base, smMapa, spoje);

          if (spoje.length === 0) {
            grafikonContent.innerHTML = `<div class="grafikon-error">Grafikon nenájdený (${esc(obehCode)})</div>`;
            return;
          }

          const times = service.time.match(/(\d{1,2}:\d{2})/g) || [];
          const startSec = times[0] ? timeToSeconds(times[0] + ":00") : null;
          const endSec = times[1] ? timeToSeconds(times[1] + ":00") : null;
          const strRanges = (service.strTime || "")
            .split("|")
            .map(function (r) {
              const m = r.match(/(\d{1,2}:\d{2})/g) || [];
              return m.length >= 2
                ? {
                    s: timeToSeconds(m[0] + ":00"),
                    e: timeToSeconds(m[1] + ":00"),
                  }
                : null;
            })
            .filter(Boolean);

          function draw() {
            const ulozenaPozicia = grafikonContent.scrollTop;
            const now = new Date();
            const nowSec =
              now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
            renderGrafikonContent(
              spoje,
              stanice,
              ciele,
              smMapa,
              startSec,
              endSec,
              nowSec,
              today,
              strRanges,
              linka,
              kurz,
              typ,
              dateKey,
            );
            if (!appState.grafikonFollow) grafikonContent.scrollTop = ulozenaPozicia;
            // hlavička: vozidlo platné v danom čase (nie jedno číslo na celý kurz)
            try {
              const K = window.DpbKurzKto;
              if (K) {
                const sekH = today ? nowSec : (startSec != null ? startSec : spoje[0] && spoje[0].zastavky.length ? timeToSeconds(spoje[0].zastavky[0].time) : null);
                const kt = K.kto(linka + "/" + parseInt(kurz, 10), dateKey, sekH);
                if (kt && kt.voz) grafikonRight.textContent = "Vozidlo " + kt.voz;
              }
            } catch (e) {}
          }

          draw();
          window._grafikonRedraw = draw;

          if (today) {
            grafikonLive.classList.remove("hidden");
            // Obnova presne vtedy, keď uplynie čas označenej („Teraz“) zastávky – potom sa označí ďalšia; nie po pevnom intervale.
            const dalsiMs = () => {
              const t = grafikonContent.querySelector(".grafikon-row.teraz .g-time");
              if (t) {
                const q = t.textContent.trim().split(":");
                const sec = (+q[0] || 0) * 3600 + (+q[1] || 0) * 60 + (+q[2] || 0);
                const n = new Date();
                const now = n.getHours() * 3600 + n.getMinutes() * 60 + n.getSeconds() + n.getMilliseconds() / 1000;
                if (sec > now) return Math.min(600000, Math.max(800, (sec - now) * 1000 + 400));
              }
              return 30000;
            };
            const planDraw = () => {
              clearTimeout(appState.grafikonInterval);
              appState.grafikonInterval = setTimeout(() => {
                if (!grafikonModal.classList.contains("active")) return;
                draw();
                planDraw();
              }, dalsiMs());
            };
            planDraw();
            const poPozadi = () => {
              if (!grafikonModal.classList.contains("active")) { document.removeEventListener("visibilitychange", poPozadi); return; }
              if (!document.hidden) { draw(); planDraw(); }
            };
            document.addEventListener("visibilitychange", poPozadi);
          }
        }

        function renderGrafikonContent(
          spoje,
          stanice,
          ciele,
          smMapa,
          startSec,
          endSec,
          nowSec,
          isLive,
          strRanges,
          linka,
          kurz,
          obehTyp,
          dateKey,
        ) {
          grafikonContent.innerHTML = "";
          const fragment = document.createDocumentFragment();
          let nearestEl = null;
          let nearestDiff = Infinity;

          spoje.forEach((spoj, _spojIdx) => {
            const cielKod = smMapa[spoj.linka + "_" + spoj.smer];
            const _cielBS = cielSkolskehoSpoja(spoj, spoje, smMapa, ciele);
            // školský spoj: cieľ = posledná zastávka spoja
            const cielNazov = skolskaLinka(_cielBS) && spoj.zastavky.length
              ? (stanice[spoj.zastavky[spoj.zastavky.length - 1].kod] || _cielBS) : _cielBS;

            // Čas odchodu z prvej zastávky (pre lookup výnimiek) + smer pôvodu
            const _casOdchodu = spoj.zastavky.length ? spoj.zastavky[0].time.substring(0, 5) : "";
            const _smerPovodu = spoj.zastavky.length ? (stanice[spoj.zastavky[0].kod] || "") : "";

            const dir = document.createElement("div");
            const _vlastnyBS = ciele[cielKod] || spoj.smer; // cieľ spoja podľa BS300 (bez úpravy školských)
            const _bezCestujucich = jeSluzobna(_vlastnyBS) || (spoj.zastavky.length > 0 && spoj.zastavky.every((z) => /^(Dp|Depo)[.\s]/i.test(stanice[z.kod] || ""))); // služobná jazda / presun len po vozovni
            const _nLinky = parseInt(String(spoj.linka).replace(/^L/, ""));
            dir.className = "grafikon-direction" + (_bezCestujucich ? " np" : _nLinky >= 400 && _nLinky < 500 ? " noc" : "");
            dir.style.cssText = "display:flex;justify-content:space-between;align-items:baseline;";
            const _kurzEl = document.createElement("span");
            _kurzEl.style.cssText = "font-size:1.0625rem;font-weight:700;color:inherit;";
            _kurzEl.textContent = popisSpoja(spoj, linka, kurz, _cielBS);
            const _smerEl = document.createElement("span");
            _smerEl.className = "g-ciel";
            _smerEl.textContent = "→ " + cielNazov;
            // zvonček: odpočet do odchodu z prvej zastávky spoja (len pre dnešný deň)
            const _lav = document.createElement("span");
            _lav.style.cssText = "display:inline-flex;align-items:center;gap:8px;min-width:0";
            _lav.appendChild(_kurzEl);
            if (window.DpbOdpocet && spoj.zastavky.length && formatDateKey(appState.selectedDate) === formatDateKey(new Date())) {
              _lav.appendChild(window.DpbOdpocet.tlacidlo({
                key: String(linka) + "/" + String(kurz) + "|" + spoj.zastavky[0].time,
                cas: spoj.zastavky[0].time,
                nazov: (_smerPovodu ? _smerPovodu + " \u2192 " : "") + cielNazov,
              }));
            }
            dir.appendChild(_lav);
            dir.appendChild(_smerEl);
            fragment.appendChild(dir);

            spoj.zastavky.forEach((z) => {
              const stopSec = timeToSeconds(z.time);
              const nazov = stanice[z.kod] || z.kod;
              const inService =
                startSec !== null &&
                endSec !== null &&
                stopSec >= startSec &&
                stopSec <= endSec;

              const row = document.createElement("div");
              row.className = "grafikon-row";
              if (formatDateKey(appState.selectedDate) === formatDateKey(new Date())) {
                row.setAttribute("data-odp-cas", z.time);
                row.setAttribute("data-odp-key", "row|" + linka + "/" + kurz + "|" + z.time + "|" + z.kod);
                row.setAttribute("data-odp-nazov", nazov + " (" + linka + "/" + kurz + ")");
              }
              if (inService) row.classList.add("my-service");
              if (_bezCestujucich || jeDp(nazov)) row.classList.add("nepreprava");
              if (
                strRanges &&
                strRanges.some(function (r) {
                  return stopSec >= r.s && stopSec <= r.e;
                })
              )
                row.classList.add("highlight");

              if (isLive) {
                // Prevádzkový deň: časy po polnoci (do 3:00) patria na koniec dňa
                const _norm = (t) => (t < 3 * 3600 ? t + 86400 : t);
                const _stopN = _norm(stopSec),
                  _nowN = _norm(nowSec);
                if (_stopN < _nowN) {
                  row.classList.add("past");
                } else {
                  const diff = _stopN - _nowN;
                  if (diff < nearestDiff) {
                    nearestDiff = diff;
                    nearestEl = row;
                  }
                }
              }

              const _isLast = spoj.zastavky.indexOf(z) === spoj.zastavky.length - 1;
              const _kolajInfo = _isLast
                ? window.getKolajInfo(linka, parseInt(kurz), obehTyp || Calendar.getDayType(appState.selectedDate), nazov, _casOdchodu, _smerPovodu, dateKey, spoj.zastavky.slice(0, -1).map((q) => String(q.time).substring(0, 5)))
                : null;
              row.innerHTML = `
        <div class="g-time">${esc(z.time)}</div>
        <div class="g-stop">${esc(nazov)}</div>
        ${inService ? '<div class="g-my">●</div>' : ""}
        ${_kolajInfo ? `<div class="g-kolaj">${esc(_kolajInfo)}</div>` : ""}
      `;
              fragment.appendChild(row);
            });
          });

          grafikonContent.appendChild(fragment);

          if (nearestEl) {
            nearestEl.classList.add("teraz");
            // hlavička spoja, do ktorého aktuálny riadok patrí, je výrazná (čierna)
            for (let _p = nearestEl.previousElementSibling; _p; _p = _p.previousElementSibling) {
              if (_p.classList && _p.classList.contains("grafikon-direction")) { _p.classList.add("aktualny"); break; }
            }
            nearestEl.innerHTML += '<div class="g-badge">Teraz ›</div>';
            if (appState.grafikonFollow !== false) setTimeout(() => {
              const offset =
                nearestEl.offsetTop -
                grafikonContent.clientHeight / 2 +
                nearestEl.clientHeight / 2;
              grafikonContent.scrollTo({
                top: Math.max(0, offset),
                behavior: "smooth",
              });
            }, 60);
          } else if (startSec !== null) {
            // Nie je live alebo nie je najbližší – scroll na začiatok služby
            let anchorEl = null;
            let anchorDiff = Infinity;
            grafikonContent
              .querySelectorAll(".grafikon-row")
              .forEach(function (row) {
                const tEl = row.querySelector(".g-time");
                if (!tEl) return;
                const tSec = timeToSeconds(tEl.textContent.trim() + ":00");
                const diff = Math.abs(tSec - startSec);
                if (diff < anchorDiff) {
                  anchorDiff = diff;
                  anchorEl = row;
                }
              });
            if (anchorEl) {
              setTimeout(() => {
                const offset =
                  anchorEl.offsetTop -
                  grafikonContent.clientHeight / 2 +
                  anchorEl.clientHeight / 2;
                grafikonContent.scrollTo({
                  top: Math.max(0, offset),
                  behavior: "smooth",
                });
              }, 60);
            }
          }
        }

        function closeGrafikon() {
          grafikonModal.classList.remove("active");
          // Grafikon otvorený z Cestovných poriadkov: po zavretí sa vrátime do okna Cestovných poriadkov
          if (window._grafikonSpatCp) {
            window._grafikonSpatCp = false;
            const cp = document.getElementById("cpModal");
            if (cp) cp.classList.add("active");
          }
          if (appState.grafikonInterval) {
            clearInterval(appState.grafikonInterval);
            appState.grafikonInterval = null;
          }
        }

        closeGrafikonBtn.addEventListener("click", closeGrafikon);

        function prepniLive() {
          appState.grafikonFollow = !appState.grafikonFollow;
          grafikonLive.classList.toggle("off", !appState.grafikonFollow);
          grafikonLive.textContent = appState.grafikonFollow ? "● LIVE" : "○ LIVE";
          grafikonLive.setAttribute("aria-pressed", appState.grafikonFollow ? "true" : "false");
          // po zapnutí sa hneď posunie na aktuálny čas
          if (appState.grafikonFollow && window._grafikonRedraw) window._grafikonRedraw();
        }
        grafikonLive.addEventListener("click", prepniLive);
        grafikonLive.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            prepniLive();
          }
        });

        // Zatváranie grafikonu potiahnutím prstom bolo zrušené (zatváralo ho aj omylom) – zatvára sa len tlačidlom Zavrieť.


        A.openGrafikon = openGrafikon;
})();
