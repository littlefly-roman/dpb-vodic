
      /* ==========================
   BURZA SLUŽIEB
   Samostatný modul — zapracovať do projektu
   Závislosti: style.css (zdieľané CSS premenné)
========================== */

      const Burza = (() => {
        const esc = window.DpbPomocne.esc; // údaje z CSV a od používateľa idú do HTML len cez esc()
        /* --------------------------
   POMOCNÉ
-------------------------- */

        function padZ(n) {
          return String(n).padStart(2, "0");
        }

        function dateKey(date) {
          return (
            date.getFullYear() +
            "-" +
            padZ(date.getMonth() + 1) +
            "-" +
            padZ(date.getDate())
          );
        }

        /* --------------------------
   VOĽNÉ SLUŽBY (z CSV: js/data/volne-sluzby.js)
   Voľná služba je štandardná služba (linka/poradie) alebo pohotovosť bez vodiča; pri delenej
   službe len voľná časť. Vodič ju vidí, len ak je rovnakej trakcie, ešte nezačala a ten deň
   nemá žiadnu službu ani neprítomnosť. (Neskôr pribudne kontrola povinných odpočinkov.)
-------------------------- */

        let _volneVerzia = -1;

        function syncVolne() {
          if (typeof DPBData === "undefined" || !DPBData.getVolneSluzby) return;
          const v = DPBData.getVolneVerzia();
          if (v === _volneVerzia) return;
          _volneVerzia = v;
          const nove = DPBData.getVolneSluzby();
          const noveId = new Set(nove.map((x) => x.id));
          // preč idú len nerezervované služby, ktoré už nie sú v dátach
          state.sluzby = state.sluzby.filter(
            (s) => s.stav !== "volna" || noveId.has(s.id),
          );
          const mam = new Set(state.sluzby.map((s) => s.id));
          nove.forEach((x) => {
            if (mam.has(x.id)) return;
            const p = x.dateKey.split("-").map(Number);
            const datum = new Date(p[0], p[1] - 1, p[2]);
            state.sluzby.push({
              id: x.id,
              datum,
              dateKey: x.dateKey,
              line: x.line,
              nazov: x.nazov || x.line,
              podnazov: x.podnazov || "",
              pohotovost: !!x.pohotovost,
              plan: !!x.plan,
              cas: x.cas,
              odMin: x.odMin,
              doMin: x.doMin,
              startH: x.odMin / 60,
              startMs: x.startMs,
              od: x.stanicaOd || "",
              kam: x.stanicaDo || "",
              trakcia: x.trakcia || "",
              stav: "volna", // volna | rezervovana | obsadena
              rezervaciaId: null,
            });
          });
          state.sluzby.sort((a, b) => a.startMs - b.startMs);
        }

        const kluc = (d) => window.DpbPomocne.kluc(d);

        // Práca vodiča (všetky karty s časom okrem neprítomnosti) + jeho vlastné aktívne rezervácie z burzy
        function kontrolaOdpocinku(rid, s) {
          const O = window.DpbOdpocinok;
          if (!O) return { ok: true, skrateny: null };
          const prace = O.praceVodica(window.RAW && window.RAW.models, rid);
          state.rezervacie.forEach((r) => {
            if (r.stav !== "odoslana" && r.stav !== "riesenie" && r.stav !== "schvalena") return;
            const q = state.sluzby.find((x) => x.id === r.sluzbaId);
            if (q && q.id !== s.id && q.doMin > q.odMin) prace.push({ od: O.abs(q.dateKey, q.odMin), do: O.abs(q.dateKey, q.doMin) });
          });
          const r = O.skontroluj(prace, { od: O.abs(s.dateKey, s.odMin), do: O.abs(s.dateKey, s.doMin) });
          let skr = null;
          if (r.skrateny) {
            const f = (m) => (m === Infinity ? "" : Math.floor(m / 60) + ":" + String(Math.round(m % 60)).padStart(2, "0") + "\u00a0hod");
            const pred = r.skrateny.pred !== Infinity && r.skrateny.pred < O.DEN_OK ? f(r.skrateny.pred) : "";
            const po = r.skrateny.po !== Infinity && r.skrateny.po < O.DEN_OK ? f(r.skrateny.po) : "";
            if (pred && po) skr = "Voľno by si mal len " + pred + " pred službou a " + po + " po nej.";
            else if (pred) skr = "Pred službou by si mal len " + pred + " voľna.";
            else if (po) skr = "Po službe by si mal len " + po + " voľna.";
          }
          // Dni okolo služby (±7), o ktorých vodič nemá v dátach nič: odpočinok sa tam berie ako voľný, preto upozornenie
          let neznamy = null;
          if (r.ok) {
            // Známy je deň, v ktorom má vodič službu/neprítomnosť, ale aj deň s voľnom z exportu (rovnako ako karta dňa: „Voľno“ vs. „Bez údajov“)
            const D = window.DPBData;
            const nz = O.neznameDni(O.znameDni(window.RAW && window.RAW.models, rid), s.dateKey, kluc(new Date()))
              .filter((d) => !(D && D.jeMimoDat) || D.jeMimoDat(rid, d));
            if (nz.length) {
              const f = (d) => { const p = d.split("-"); return +p[2] + "." + +p[1] + "."; };
              neznamy = "Odpočinok sa nedá úplne overiť: chýbajú údaje o tvojich službách (" + nz.slice(0, 3).map(f).join(", ") + (nz.length > 3 ? " a ďalšie" : "") + ").";
            }
          }
          return { ok: r.ok, skrateny: skr, delena: r.delena, neznamy: neznamy };
        }

        function dostupna(s) {
          if (s.stav === "obsadena") return false;
          if (s.stav === "rezervovana") return true; // vlastná rezervácia ostáva vidieť
          if (s.startMs <= Date.now()) return false; // len od aktuálneho času
          const vsetky = !!(window.DpbPrava && window.DpbPrava.vsetkyVolne && window.DpbPrava.vsetkyVolne());
          if (s.plan) return vsetky; // linky z plánu (S tabuľky) vidí len ten, kto má právo vsetky_volne
          if (vsetky) return true; // bez filtra trakcie, neprítomnosti a odpočinku
          const rid = window.appState && window.appState.currentDriver;
          if (rid && typeof DPBData !== "undefined") {
            const tr = DPBData.getTrakciaKod ? DPBData.getTrakciaKod(rid) : null;
            if (tr && s.trakcia && tr !== s.trakcia) return false;
            // neprítomnosť (dovolenka, voľno…) v ten deň nie je prekážka: vodič nejazdí a dovolenku možno zrušiť (rozhodnutie 30.11.2026)
            // Odpočinok (zákon 462/2007): denný 11 h (skrátený 6–11 h sa ukáže s upozornením) a týždenný 35 h
            const o = kontrolaOdpocinku(rid, s);
            s.upozornenie = [o.skrateny, o.neznamy].filter(Boolean).join(" ") || null;
            s.delena = !!o.delena;
            if (!o.ok) return false;
          }
          return true;
        }

        /* --------------------------
   STATE
-------------------------- */

        const state = {
          sluzby: [],
          rezervacie: [], // { id, sluzbaId, cas, stav: odoslana|riesenie|schvalena|zamietnuta|zrusena }
          notifikacie: [], // { id, text, cas, precitana, typ }
          aktZalozka: "volne", // volne | rezervacie | notifikacie
          expandSluzba: null,
          expandRez: null,
          notifBadge: 0,
          denFilter: null, // ak je set, zobrazí len služby z tohto dňa
        };

        let nextId = 1;
        function uid() {
          return `id-${nextId++}`;
        }

        /* --------------------------
   SIMULÁCIA SCHVAĽOVANIA
-------------------------- */

        function simulujSchvalenie(rezervaciaId) {
          const delay = 5000 + Math.random() * 10000; // 5-15s

          // po 2s → stav "riesenie"
          setTimeout(() => {
            const rez = state.rezervacie.find((r) => r.id === rezervaciaId);
            if (!rez || rez.stav !== "odoslana") return;
            rez.stav = "riesenie";
            pridajNotifikaciu(
              `Tvoja rezervácia ${pop(rez)} je v riešení.`,
              "info",
            );
            render();
          }, 2000);

          // po delay → schválenie alebo zamietnutie
          setTimeout(() => {
            const rez = state.rezervacie.find((r) => r.id === rezervaciaId);
            if (!rez || rez.stav !== "riesenie") return;

            const schvalena = Math.random() < 0.7;

            if (schvalena) {
              rez.stav = "schvalena";
              rez.casRiesenia = new Date();
              // služba zmizne z burzy
              const sluzba = state.sluzby.find((s) => s.id === rez.sluzbaId);
              if (sluzba) sluzba.stav = "obsadena";
              // Zapíš do kalendára vodiča
              if (typeof aplikujBurzuDoKalendara === "function")
                aplikujBurzuDoKalendara(rez);
              // automaticky zamietnuť ostatné rezervácie na tú istú službu
              state.rezervacie
                .filter(
                  (r) =>
                    r.sluzbaId === rez.sluzbaId &&
                    r.id !== rezervaciaId &&
                    r.stav !== "schvalena",
                )
                .forEach((r) => {
                  r.stav = "zamietnuta";
                  r.casRiesenia = new Date();
                  pridajNotifikaciu(
                    `Rezervácia ${pop(r)} bola zamietnutá — služba obsadená.`,
                    "error",
                  );
                });
              pridajNotifikaciu(
                `Rezervácia ${pop(rez)} bola schválená!`,
                "success",
              );
            } else {
              rez.stav = "zamietnuta";
              rez.casRiesenia = new Date();
              // služba sa vráti späť ako voľná
              const sluzba = state.sluzby.find((s) => s.id === rez.sluzbaId);
              if (sluzba) sluzba.stav = "volna";
              pridajNotifikaciu(
                `Rezervácia ${pop(rez)} bola zamietnutá.`,
                "error",
              );
            }
            render();
          }, delay);
        }

        // „linky 3/16" pre kurz, „služby Dispozičný vodič" pre pohotovosť
        function pop(x) {
          return x.pohotovost ? `služby ${x.line}` : `linky ${x.line}`;
        }

        function pridajNotifikaciu(text, typ) {
          state.notifikacie.unshift({
            id: uid(),
            text,
            typ,
            cas: new Date(),
            precitana: false,
          });
          state.notifBadge++;
          updateBadge();
          // Pošli aj do globálneho notif systému
          if (typeof Notif !== "undefined") {
            const titul =
              typ === "success"
                ? "Burza — schválené"
                : typ === "error"
                  ? "Burza — zamietnuté"
                  : "Burza";
            Notif.pridaj(titul, text, "burza");
          }
        }

        function updateBadge() {
          const badge = document.getElementById("burzaBadge");
          if (!badge) return;
          if (state.notifBadge > 0) {
            badge.textContent = state.notifBadge > 9 ? "9+" : state.notifBadge;
            badge.classList.remove("hidden");
          } else {
            badge.classList.add("hidden");
          }
        }

        /* --------------------------
   FORMAT HELPERS
-------------------------- */

        const DNI = ["Ne", "Po", "Ut", "St", "Št", "Pi", "So"];
        const MESIAC = [
          "jan",
          "feb",
          "mar",
          "apr",
          "máj",
          "jún",
          "júl",
          "aug",
          "sep",
          "okt",
          "nov",
          "dec",
        ];

        // Ikony: hodiny pred časom, poloha pred trasou (jeden riadok „od – kam“)

        const IK_CAS = '<svg class="burza-ik" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>';

        const IK_POLOHA = '<svg class="burza-ik" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>';

        // Text trasy: rovnaký začiatok a koniec sa píše len raz, „striedač“ len raz
        // Pohotovosť (sedavá záloha) má len miesto nástupu; ostatné služby miesto nástupu aj ukončenia
        function trasaText(od, kam, pohotovost) {
          if (pohotovost) return od || kam || "";
          const pre = /^striedač\s+/i;
          if (od && kam && pre.test(od) && pre.test(kam)) kam = kam.replace(pre, "");
          return [od, kam].filter(Boolean).join(" \u2013 ");
        }
        function trasaHtml(od, kam, pohotovost) {

          const t = trasaText(od, kam, pohotovost);

          return t ? `<div class="burza-trasa">${IK_POLOHA}<span class="burza-trasa-val">${esc(t)}</span></div>` : "";

        }


        function formatDatum(date) {
          return `${DNI[date.getDay()]} ${date.getDate()}. ${MESIAC[date.getMonth()]}`;
        }

        function formatCas(date) {
          return padZ(date.getHours()) + ":" + padZ(date.getMinutes());
        }

        function formatRelative(date) {
          const diff = Math.floor((new Date() - date) / 1000);
          if (diff < 60) return "práve teraz";
          if (diff < 3600) return `pred ${Math.floor(diff / 60)} min`;
          if (diff < 86400) return `pred ${Math.floor(diff / 3600)} hod`;
          return formatDatum(date);
        }

        /* --------------------------
   RENDER
-------------------------- */

        function render() {
          const el = document.getElementById("burzaView");
          if (!el || el.classList.contains("hidden")) return;

          renderZalozky();

          if (state.aktZalozka === "volne") renderVolne();
          else if (state.aktZalozka === "rezervacie") renderRezacie();
          else if (state.aktZalozka === "notifikacie") renderNotifikacie();
        }

        function renderZalozky() {
          ["volne", "rezervacie", "notifikacie"].forEach((id) => {
            const btn = document.getElementById(`burza-tab-${id}`);
            if (btn) btn.classList.toggle("active", state.aktZalozka === id);
          });
        }

        /* ---- VOĽNÉ SLUŽBY ---- */

        function renderVolne() {
          const cont = document.getElementById("burzaContent");
          cont.innerHTML = "";

          syncVolne();
          const visible = state.sluzby.filter(
            (s) =>
              dostupna(s) &&
              (!state.denFilter || s.dateKey === state.denFilter),
          );

          if (visible.length === 0) {
            cont.innerHTML = prazdnyStav(
              "calendar-x",
              "Žiadne voľné služby",
              "Momentálne nie sú k dispozícii žiadne voľné služby.",
            );
            return;
          }

          // Skupiny podľa dátumu
          const skupiny = {};
          visible.forEach((s) => {
            if (!skupiny[s.dateKey])
              skupiny[s.dateKey] = { datum: s.datum, sluzby: [] };
            skupiny[s.dateKey].sluzby.push(s);
          });

          const frag = document.createDocumentFragment();

          Object.values(skupiny).forEach((skupina) => {
            // Hlavička dňa
            const hdr = document.createElement("div");
            hdr.className = "burza-day-header";
            const dnes = new Date();
            dnes.setHours(0, 0, 0, 0);
            const jeDnes = skupina.datum.getTime() === dnes.getTime();
            var _dn = ["Nedeľa", "Pondelok", "Utorok", "Streda", "Štvrtok", "Piatok", "Sobota"], _d = skupina.datum;
            hdr.textContent = (jeDnes ? "Dnes · " : "") + _dn[_d.getDay()] + "  " + _d.getDate() + "." + (_d.getMonth() + 1) + "." + _d.getFullYear();
            frag.appendChild(hdr);

            // Karty skupiny
            const group = document.createElement("div");
            group.className = "burza-group";

            skupina.sluzby.forEach((s) => {
              const row = document.createElement("div");
              const rezervovana = s.stav === "rezervovana";

              // Má vodič na tento deň už aktívnu rezerváciu?
              const uzRezervovanyDen = state.rezervacie.some(
                (r) =>
                  r.dateKey === s.dateKey &&
                  r.sluzbaId !== s.id &&
                  (r.stav === "odoslana" ||
                    r.stav === "riesenie" ||
                    r.stav === "schvalena"),
              );

              const mozeRezervovat = !rezervovana && !uzRezervovanyDen && !s.plan;

              row.className = "burza-row" + (rezervovana ? " rezervovana" : "");
              row.dataset.id = s.id;

              row.innerHTML = `
        <div class="burza-row-main">
          <div class="burza-row-left">
            <span class="burza-linka ${rezervovana ? "italic" : ""}">${esc(s.nazov || s.line)}${s.podnazov ? `<span class="burza-podnazov">${esc(s.podnazov)}</span>` : ""}</span>
            <span class="burza-cas">${IK_CAS}${esc(s.cas)}</span>
            ${s.upozornenie ? `<span class="burza-upoz">${esc(s.upozornenie)}</span>` : ""}
          </div>
          <div class="burza-row-right burza-row-actions">
            ${
              rezervovana
                ? `<span class="burza-stav-badge">v riešení</span><span class="burza-kriz">✕</span>`
                : s.plan ? `<span class="burza-uz-rez">Plán</span>`
                : uzRezervovanyDen
                  ? `<span class="burza-uz-rez">Nedostupné</span>`
                  : `<button class="burza-btn-rez">Rezervovať</button>`
            }
          </div>
        </div>
        <div class="burza-row-detail hidden" id="detail-${esc(s.id)}">
          ${trasaHtml(s.od, s.kam, s.pohotovost)}
          <div class="burza-detail-btns">
            <button class="burza-btn-close">Zavrieť</button>
            ${mozeRezervovat ? `<button class="burza-btn-rez-detail">Rezervovať</button>` : ""}
          </div>
        </div>
      `;

              // Klik na riadok → rozbalí detail a schová tlačidlo Rezervovať v riadku
              row
                .querySelector(".burza-row-main")
                .addEventListener("click", (e) => {
                  if (e.target.closest(".burza-btn-rez")) return;
                  toggleDetail(s.id);
                });

              // Rezervovať (riadok) — schová sa pri rozbalení cez CSS .expanded
              const btnRez = row.querySelector(".burza-btn-rez");
              if (btnRez)
                btnRez.addEventListener("click", (e) => {
                  e.stopPropagation();
                  rezervuj(s.id);
                });

              // Zavrieť (detail)
              row
                .querySelector(".burza-btn-close")
                .addEventListener("click", (e) => {
                  e.stopPropagation();
                  closeDetail(s.id);
                });

              // Rezervovať (detail)
              const btnRezDet = row.querySelector(".burza-btn-rez-detail");
              if (btnRezDet)
                btnRezDet.addEventListener("click", (e) => {
                  e.stopPropagation();
                  rezervuj(s.id);
                });

              group.appendChild(row);
            });

            frag.appendChild(group);
          });

          cont.appendChild(frag);
        }

        function toggleDetail(id) {
          const det = document.getElementById(`detail-${id}`);
          if (!det) return;
          const isOpen = !det.classList.contains("hidden");
          // zatvoriť všetky
          document
            .querySelectorAll(".burza-row-detail")
            .forEach((d) => d.classList.add("hidden"));
          document
            .querySelectorAll(".burza-row")
            .forEach((r) => r.classList.remove("expanded"));
          if (!isOpen) {
            det.classList.remove("hidden");
            det.closest(".burza-row").classList.add("expanded");
          }
        }

        function closeDetail(id) {
          const det = document.getElementById(`detail-${id}`);
          if (det) det.classList.add("hidden");
          const row = det?.closest(".burza-row");
          if (row) row.classList.remove("expanded");
        }

        function rezervuj(sluzbaId) {
          const sluzba = state.sluzby.find((s) => s.id === sluzbaId);
          if (!sluzba || sluzba.stav !== "volna" || sluzba.plan) return;

          sluzba.stav = "rezervovana";

          const rez = {
            id: uid(),
            sluzbaId,
            line: sluzba.nazov || sluzba.line,
            podnazov: sluzba.podnazov || "",
            pohotovost: !!sluzba.pohotovost,
            cas: sluzba.cas,
            datum: sluzba.datum,
            dateKey: sluzba.dateKey,
            od: sluzba.od,
            kam: sluzba.kam,
            stav: "odoslana",
            casOdoslania: new Date(),
            casRiesenia: null,
          };
          state.rezervacie.unshift(rez);
          sluzba.rezervaciaId = rez.id;

          pridajNotifikaciu(
            `Rezervácia ${pop({ line: sluzba.nazov || sluzba.line, pohotovost: sluzba.pohotovost })} bola odoslaná.`,
            "info",
          );

          closeDetail(sluzbaId);
          render();

          // Kým nie je server: ukáž text hlásenia (dá sa upraviť), nič sa neposiela
          try {
            const rid = window.appState && window.appState.currentDriver;
            const meno = (window.RAW && window.RAW.drivers && window.RAW.drivers[rid]) || "—";
            const dk = String(sluzba.dateKey || "").split("-");
            const riadky = [
              "Žiadosť o službu z burzy",
              "Vodič: " + meno + " (os. č. " + rid + ")",
              "Dátum: " + (dk.length === 3 ? parseInt(dk[2], 10) + ". " + parseInt(dk[1], 10) + ". " + dk[0] : (sluzba.datum || "")),
              "Služba: " + (sluzba.nazov || sluzba.line) + (sluzba.podnazov ? " (" + sluzba.podnazov + ")" : ""),
              sluzba.cas ? "Čas: " + sluzba.cas : "",
            ].filter(Boolean);
            if (window.DpbZmenaStavu && window.DpbZmenaStavu.ukaz) window.DpbZmenaStavu.ukaz(riadky.join("\n"), "Žiadosť o službu z burzy");
          } catch (e) {}

          // Simulácia odpovede je odpojená: rezervácia ostáva „odoslaná“, kým ju nezmení reálna odpoveď zo servera.
          // (funkcia simulujSchvalenie je ponechaná vyššie len ako vzor pre napojenie servera)
        }

        function zrusRezervaciju(rezId) {
          const rez = state.rezervacie.find((r) => r.id === rezId);
          if (!rez || (rez.stav !== "odoslana" && rez.stav !== "riesenie"))
            return;
          rez.stav = "zrusena";
          rez.casRiesenia = new Date();
          const sluzba = state.sluzby.find((s) => s.id === rez.sluzbaId);
          if (sluzba) {
            sluzba.stav = "volna";
            sluzba.rezervaciaId = null;
          }
          pridajNotifikaciu(
            `Rezervácia ${pop(rez)} bola zrušená vodičom.`,
            "info",
          );
          render();
        }

        /* ---- MOJE REZERVÁCIE ---- */

        const STAVY = {
          odoslana: { label: "Odoslaná", color: "orange" },
          riesenie: { label: "V riešení", color: "blue" },
          schvalena: { label: "Schválená", color: "green" },
          zamietnuta: { label: "Zamietnutá", color: "red" },
          zrusena: { label: "Zrušená vodičom", color: "gray" },
        };

        function renderRezacie() {
          const cont = document.getElementById("burzaContent");
          cont.innerHTML = "";

          if (state.rezervacie.length === 0) {
            cont.innerHTML = prazdnyStav(
              "inbox",
              "Žiadne rezervácie",
              "Zatiaľ si si nežiadal o žiadnu službu.",
            );
            return;
          }

          const frag = document.createDocumentFragment();

          state.rezervacie.forEach((rez) => {
            const stav = STAVY[rez.stav];
            const card = document.createElement("div");
            card.className = `burza-rez-card stav-${esc(rez.stav)}`;

            const isOpen = state.expandRez === rez.id;

            card.innerHTML = `
      <div class="burza-rez-main">
        <div class="burza-rez-left">
          <span class="burza-linka">${esc(rez.line)}${rez.podnazov ? `<span class="burza-podnazov">${esc(rez.podnazov)}</span>` : ""}</span>
          <span class="burza-cas">${IK_CAS}${esc(rez.cas)}</span>
          <span class="burza-datum-small">${formatDatum(rez.datum)}</span>
        </div>
        <div class="burza-rez-right">
          <span class="burza-stav-dot stav-${rez.stav}"></span>
          <span class="burza-stav-text">${stav.label}</span>
        </div>
      </div>
      <div class="burza-rez-detail ${isOpen ? "" : "hidden"}">
        ${trasaHtml(rez.od, rez.kam, rez.pohotovost)}
        <div class="burza-timeline">
          <div class="burza-tl-item">
            <span class="burza-tl-dot stav-odoslana"></span>
            <span class="burza-tl-label">Odoslaná</span>
            <span class="burza-tl-cas">${formatCas(rez.casOdoslania)}</span>
          </div>
          ${
            rez.casRiesenia
              ? `
          <div class="burza-tl-item">
            <span class="burza-tl-dot stav-${rez.stav}"></span>
            <span class="burza-tl-label">${stav.label}</span>
            <span class="burza-tl-cas">${formatCas(rez.casRiesenia)}</span>
          </div>`
              : ""
          }
        </div>
        ${
          rez.stav === "odoslana" || rez.stav === "riesenie"
            ? `
        <div class="burza-detail-btns" style="margin-top:12px;">
          <button class="burza-btn-zrus">Zrušiť rezerváciu</button>
        </div>`
            : ""
        }
      </div>
    `;

            card.addEventListener("click", (e) => {
              if (e.target.closest(".burza-btn-zrus")) return;
              state.expandRez = isOpen ? null : rez.id;
              renderRezacie();
            });

            const btnZrus = card.querySelector(".burza-btn-zrus");
            if (btnZrus)
              btnZrus.addEventListener("click", (e) => {
                e.stopPropagation();
                zrusRezervaciju(rez.id);
              });

            frag.appendChild(card);
          });

          cont.appendChild(frag);
        }

        /* ---- NOTIFIKÁCIE ---- */

        function renderNotifikacie() {
          const cont = document.getElementById("burzaContent");
          cont.innerHTML = "";

          // Označiť všetky ako prečítané
          state.notifikacie.forEach((n) => (n.precitana = true));
          state.notifBadge = 0;
          updateBadge();

          if (state.notifikacie.length === 0) {
            cont.innerHTML = prazdnyStav(
              "bell-off",
              "Žiadne notifikácie",
              "Zatiaľ nemáš žiadne správy.",
            );
            return;
          }

          const frag = document.createDocumentFragment();

          state.notifikacie.forEach((n) => {
            const item = document.createElement("div");
            item.className = `burza-notif typ-${esc(n.typ)} ${n.precitana ? "precitana" : ""}`;
            item.innerHTML = `
      <span class="burza-notif-dot typ-${esc(n.typ)}"></span>
      <div class="burza-notif-body">
        <div class="burza-notif-text">${esc(n.text)}</div>
        <div class="burza-notif-cas">${formatRelative(n.cas)}</div>
      </div>
    `;
            frag.appendChild(item);
          });

          cont.appendChild(frag);
        }

        /* --------------------------
   HELPERS
-------------------------- */

        function prazdnyStav(icon, title, sub) {
          return `<div class="burza-empty">
    <div class="burza-empty-icon">${icon === "calendar-x" ? "📅" : icon === "inbox" ? "📭" : "🔔"}</div>
    <div class="burza-empty-title">${title}</div>
    <div class="burza-empty-sub">${sub}</div>
  </div>`;
        }

        /* --------------------------
   INIT — volaj po DOMContentLoaded
-------------------------- */

        function init(dateKey) {
          // Nastav filter ak bol zadaný
          state.denFilter = dateKey || null;
          state.aktZalozka = "volne";

          // Záložky
          ["volne", "rezervacie", "notifikacie"].forEach((id) => {
            const btn = document.getElementById(`burza-tab-${id}`);
            if (!btn) return;
            // Odstráň starý listener (clone trick)
            const clone = btn.cloneNode(true);
            btn.parentNode.replaceChild(clone, btn);
            clone.addEventListener("click", () => {
              state.aktZalozka = id;
              render();
            });
          });

          // Hlavička: prepínač „Z dňa / Všetky“ (len keď sa Burza otvorí z karty dňa)
          const cont = document.getElementById("burzaContent");
          state.denKarty = dateKey || null;
          let hdr = document.getElementById("burza-filter-hdr");
          if (state.denKarty) {
            if (!hdr) {
              hdr = document.createElement("div");
              hdr.id = "burza-filter-hdr";
              hdr.className = "burza-filter-hdr";
              cont.parentNode.insertBefore(hdr, cont);
            }
            const dp = state.denKarty.split("-");
            const popisDna = dp.length === 3 ? parseInt(dp[2], 10) + ". " + parseInt(dp[1], 10) + ". " : state.denKarty;
            hdr.innerHTML = "";
            hdr.style.cssText = "display:flex;gap:6px;padding:4px;background:var(--surface-2);border-radius:12px;margin:0 0 10px";
            [["den", "Z dňa " + popisDna], ["vsetky", "Všetky"]].forEach(function (x) {
              const b = document.createElement("button");
              b.type = "button";
              b.dataset.rozsah = x[0];
              b.textContent = x[1];
              b.style.cssText = "flex:1;padding:9px 6px;border:0;border-radius:9px;font-size:0.9375rem;font-weight:700;cursor:pointer;";
              b.addEventListener("click", function () {
                state.denFilter = x[0] === "den" ? state.denKarty : null;
                nastavPrepinac();
                render();
              });
              hdr.appendChild(b);
            });
            nastavPrepinac();
          } else if (hdr) {
            hdr.remove();
          }
          function nastavPrepinac() {
            const h = document.getElementById("burza-filter-hdr");
            if (!h) return;
            Array.prototype.forEach.call(h.children, function (b) {
              const on = (b.dataset.rozsah === "den") === !!state.denFilter;
              b.style.background = on ? "var(--surface)" : "transparent";
              b.style.color = on ? "var(--text-1)" : "var(--text-2)";
              b.style.boxShadow = on ? "0 1px 3px rgba(0,0,0,.12)" : "none";
            });
          }

          // swipe v režime dňa posunie deň o ±1 (aj keď v ten deň nič nie je)
          const bv = document.getElementById("burzaView");
          if (bv && !bv._swipeDen) {
            bv._swipeDen = true;
            bv.style.touchAction = "pan-y"; // vodorovné ťahanie si nezoberie prehliadač (inak dotyk zruší)
            let x0 = 0, y0 = 0, sled = false, tahaj = false, bezi = false, duch = null, duchSmer = 0;
            const obsah = function () { return document.getElementById("burzaContent"); };
            const aktivny = function () { return !!state.denFilter && state.aktZalozka === "volne"; };
            const susedny = function (smer) {
              const p = state.denFilter.split("-").map(Number), d = new Date(p[0], p[1] - 1, p[2] + smer);
              return { d: d, key: window.DpbPomocne.kluc(d) };
            };
            // náhľad susedného dňa (ako na hlavnej karte): vykreslí sa do kópie vedľa obsahu
            const zrusDucha = function () { if (duch) { duch.remove(); duch = null; } duchSmer = 0; };
            const urobDucha = function (smer) {
              zrusDucha();
              const c = obsah(), povodny = state.denFilter;
              state.denFilter = susedny(smer).key;
              render();
              duch = c.cloneNode(false);
              duch.removeAttribute("id");
              while (c.firstChild) duch.appendChild(c.firstChild);
              state.denFilter = povodny;
              render();
              const sir = bv.clientWidth || 360;
              duch.style.cssText = "position:absolute;left:" + c.offsetLeft + "px;top:" + c.offsetTop + "px;width:" + c.offsetWidth + "px;height:" + c.offsetHeight + "px;overflow:hidden;pointer-events:none;transition:none;transform:translateX(" + (smer * sir) + "px)";
              bv.style.position = "relative";
              c.parentNode.appendChild(duch);
              duchSmer = smer;
            };
            const nastav = function (dx) {
              const c = obsah(), sir = bv.clientWidth || 360;
              c.style.transition = "none"; c.style.transform = "translateX(" + dx + "px)";
              if (duch) { duch.style.transition = "none"; duch.style.transform = "translateX(" + (dx + duchSmer * sir) + "px)"; }
            };
            const animuj = function (dx, hotovo) {
              const c = obsah(), tr = "transform .2s ease-out";
              c.style.transition = tr; c.style.transform = dx ? "translateX(" + dx + "px)" : "";
              if (duch) { duch.style.transition = tr; duch.style.transform = "translateX(" + (dx + duchSmer * (bv.clientWidth || 360)) + "px)"; }
              setTimeout(hotovo, 210);
            };
            bv.addEventListener("touchstart", function (e) {
              if (e.touches.length !== 1 || bezi) { sled = false; return; }
              sled = true; tahaj = false; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
            }, { passive: true });
            bv.addEventListener("touchmove", function (e) {
              if (!sled || !aktivny()) return;
              const dx = e.touches[0].clientX - x0, dy = e.touches[0].clientY - y0;
              if (!tahaj && (Math.abs(dx) < 12 || Math.abs(dx) < 1.5 * Math.abs(dy))) return;
              tahaj = true;
              const smer = dx < 0 ? 1 : -1;
              if (smer !== duchSmer) urobDucha(smer);
              nastav(dx);
            }, { passive: true });
            ["touchend", "touchcancel"].forEach(function (ev) { bv.addEventListener(ev, function (e) {
              if (!sled) return; sled = false;
              const c = obsah();
              if (!tahaj || !aktivny()) { zrusDucha(); c.style.transition = ""; c.style.transform = ""; return; }
              const dx = e.changedTouches[0].clientX - x0, sir = bv.clientWidth || 360;
              if (Math.abs(dx) < 50 || ev === "touchcancel") {
                bezi = true;
                animuj(0, function () { zrusDucha(); c.style.transition = ""; bezi = false; });
                return;
              }
              const smer = dx < 0 ? 1 : -1;
              bezi = true;
              animuj(-smer * sir, function () {
                const n = susedny(smer);
                state.denFilter = state.denKarty = n.key;
                const b = document.querySelector("#burza-filter-hdr [data-rozsah=den]");
                if (b) b.textContent = "Z dňa " + n.d.getDate() + ". " + (n.d.getMonth() + 1) + ". ";
                zrusDucha();
                c.style.transition = "none"; c.style.transform = "";
                render();
                bezi = false;
              });
            }, { passive: true }); });
          }

          render();
        }

        // Gesto späť: ak je Burza otvorená s filtrom dňa, vráti na zoznam služieb dňa
        function zrusFilter() {
          if (!state.denKarty) return false;
          // späť vráti na deň karty (ak je zapnuté „Z dňa“), inak na dnes (ak je zapnuté „Všetky“)
          const cielDen = state.denFilter ? state.denKarty : dateKey(new Date());
          state.denFilter = null;
          state.denKarty = null;
          const h = document.getElementById("burza-filter-hdr");
          if (h) h.remove();
          document.getElementById("burzaView").classList.add("hidden");
          document.getElementById("servicesView").classList.remove("hidden");
          document.querySelectorAll(".bottom-nav button").forEach((b) => b.classList.remove("active"));
          document.getElementById("btnToday").classList.add("active");
          if (window.DpbIdiNa) window.DpbIdiNa({ den: cielDen });
          return true;
        }

        function getVolnePreDen(dateKey) {
          syncVolne();
          return state.sluzby.filter(
            (s) => s.dateKey === dateKey && s.stav === "volna" && dostupna(s),
          );
        }

        // počet voľných služieb, ktoré by vodič naozaj mohol vziať (trakcia, neprítomnosť, povinný odpočinok) – rovnaké kritérium ako v zozname Burzy
        function pocetVhodnych() {
          syncVolne();
          return state.sluzby.filter((s) => s.stav === "volna" && dostupna(s)).length;
        }

        return { init, render, zrusFilter, getVolnePreDen, pocetVhodnych, rezervuj, getStav: (id) => state.rezervacie.find(r => r.sluzbaId === id && ["odoslana","riesenie","schvalena"].includes(r.stav)) || null };
      })();
    