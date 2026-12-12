/* =============================================================
   app/zamestnavatel.js — Prepínanie hlavného pohľadu (služby / zamestnávateľ) a pohľad zamestnávateľa.
   Vznikol rozdelením js/app/hlavna.js (Fáza 2); správanie je rovnaké.
   Závislosti: app/stav.js (appState, prvky stránky). Funkcie z iných
   modulov sa volajú cez window.DpbApp až pri použití, takže na poradí
   načítania modulov nezáleží (okrem stav.js, ktorý ide prvý).
============================================================= */
(() => {
        const A = window.DpbApp;
        const esc = window.DpbPomocne.esc; // všetko z CSV alebo od používateľa ide do innerHTML cez esc()
        const { appState, dpbToggle, servicesView, employerView } = A;

        /* ==========================
   PREPÍNANIE HLAVNÉHO POHĽADU
========================== */

        dpbToggle.addEventListener("click", () => {
          document.getElementById("burzaView").classList.add("hidden");
          document.getElementById("profilView").classList.add("hidden");
          document.getElementById("nastaveniaView").classList.add("hidden");
          if (appState.mainView === "services") {
            servicesView.classList.add("hidden");
            employerView.classList.remove("hidden");
            dpbToggle.classList.add("active-view");
            appState.mainView = "employer";
          } else {
            employerView.classList.add("hidden");
            servicesView.classList.remove("hidden");
            dpbToggle.classList.remove("active-view");
            appState.mainView = "services";
          }
        });

        /* ==========================
   EMPLOYER VIEW
========================== */

        const employerStructure = {
          DEaT: {
            label: "Divízia električiek a trolejbusov",
            operations: {
              DPE: {
                label: "Prevádzka električiek",
                workplaces: ["Jurajov dvor", "Krasňany"],
              },
              DPT: {
                label: "Prevádzka trolejbusov",
                workplaces: ["Hroboňova", "Trnávka"],
              },
            },
          },
          DA: {
            label: "Divízia autobusov",
            operations: {
              "I.DPA": { label: "1. dopravná prevádzka autobusov", workplaces: [] },
              "II.DPA": { label: "2. dopravná prevádzka autobusov", workplaces: [] },
              "III.DPA": { label: "3. dopravná prevádzka autobusov", workplaces: [] },
            },
          },
        };

        let activeDiv = "DEaT";
        let activeOp = "DPE";
        let activeWp = "Jurajov dvor";

        function renderEmployer() {
          const divRow = document.getElementById("divisionRow");
          const opRow = document.getElementById("operationRow");
          const wpRow = document.getElementById("workplaceRow");
          const content = document.getElementById("overlayContent");

          divRow.innerHTML = "";
          opRow.innerHTML = "";
          wpRow.innerHTML = "";
          wpRow.style.display = "none";

          // Divízie
          Object.keys(employerStructure).forEach((divKey) => {
            const btn = document.createElement("button");
            btn.className =
              "hier-btn" + (divKey === activeDiv ? " active" : "");
            btn.textContent = divKey;
            btn.title = employerStructure[divKey].label;
            btn.addEventListener("click", () => {
              activeDiv = divKey;
              activeOp = Object.keys(employerStructure[divKey].operations)[0];
              activeWp =
                employerStructure[divKey].operations[activeOp].workplaces[0] ||
                null;
              renderEmployer();
            });
            divRow.appendChild(btn);
          });

          // Prevádzky
          const ops = employerStructure[activeDiv].operations;
          Object.keys(ops).forEach((opKey) => {
            const btn = document.createElement("button");
            btn.className = "hier-btn" + (opKey === activeOp ? " active" : "");
            btn.textContent = opKey;
            btn.title = ops[opKey].label;
            btn.addEventListener("click", () => {
              activeOp = opKey;
              activeWp = ops[opKey].workplaces[0] || null;
              renderEmployer();
            });
            opRow.appendChild(btn);
          });

          // Pracoviská – zobraziť len ak existujú
          const workplaces = ops[activeOp]?.workplaces || [];
          if (workplaces.length > 0) {
            wpRow.style.display = "";
            workplaces.forEach((wp) => {
              const btn = document.createElement("button");
              btn.className = "hier-btn" + (wp === activeWp ? " active" : "");
              btn.textContent = wp;
              btn.addEventListener("click", () => {
                activeWp = wp;
                renderEmployer();
              });
              wpRow.appendChild(btn);
            });
          } else {
            wpRow.style.display = "none";
          }

          // Kontakty
          const contacts = window.DpbKontakty
            ? window.DpbKontakty.zamestnanciPre(activeOp, activeWp)
            : [];

          const title =
            ops[activeOp]?.label + (activeWp ? " – " + activeWp : "");
          content.innerHTML = `<div class="hier-section-title">${esc(title)}</div>`;
          if (!contacts.length)
            content.insertAdjacentHTML(
              "beforeend",
              '<div style="color:var(--text-3);font-size:0.9375rem;padding:12px 2px">Kontakty sa pripravujú.</div>',
            );

          contacts.forEach((p) => {
            const card = document.createElement("div");
            card.className = "person-card";
            card.innerHTML = `
      <div class="person-role">${esc(p.role)}</div>
      <div class="person-name">${esc(p.name)}</div>
      <div class="person-contacts">
        ${p.mobil ? `<a href="tel:${esc(p.mobil.replace(/\s/g, ""))}"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg> ${esc(p.mobil)}</a>` : ""}
        ${p.pevna ? `<a href="tel:${esc(p.pevna.replace(/\s/g, ""))}"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 11.93 19.79 19.79 0 0 1 1.61 3.3 2 2 0 0 1 3.6 1.11h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 8.7A16 16 0 0 0 14 15.76l.94-.95a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 21.73 17z"/></svg> ${esc(p.pevna)}</a>` : ""}
        ${p.email ? `<a href="mailto:${esc(p.email)}"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg> ${esc(p.email)}</a>` : ""}
      </div>
    `;
            content.appendChild(card);
          });
        }

        renderEmployer();


})();
