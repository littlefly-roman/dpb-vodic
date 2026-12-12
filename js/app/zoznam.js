/* =============================================================
   app/zoznam.js — Zoznamový pohľad (mesiac po dňoch).
   Vznikol rozdelením js/app/hlavna.js (Fáza 2); správanie je rovnaké.
   Závislosti: app/stav.js (appState, prvky stránky). Funkcie z iných
   modulov sa volajú cez window.DpbApp až pri použití, takže na poradí
   načítania modulov nezáleží (okrem stav.js, ktorý ide prvý).
============================================================= */
(() => {
        const A = window.DpbApp;
        const esc = window.DpbPomocne.esc; // všetko z CSV alebo od používateľa ide do innerHTML cez esc()
        const { formatDateKey, formatMonthTitle, isToday } = window.DpbCas;
        const { appState, container, dateHeader, dpbDenJednaNepritomnost } = A;
        const render = (...a) => A.render(...a); // z iného modulu, hľadá sa až pri volaní
        const resetContainerLayout = (...a) => A.resetContainerLayout(...a); // z iného modulu, hľadá sa až pri volaní
        const _jeAktualnyMesiac = (...a) => A._jeAktualnyMesiac(...a); // z iného modulu, hľadá sa až pri volaní

        /* ==========================
   LIST
========================== */

        const DAY_NAMES = ["Ne", "Po", "Ut", "St", "Št", "Pi", "So"];

        function renderList() {
          container.innerHTML = "";
          resetContainerLayout();
          // Mesiac rovnakým štýlom ako date-date
          dateHeader.innerHTML = `<span class="date-date" style="text-transform:capitalize">${formatMonthTitle(appState.selectedDate)}</span>`;
          dateHeader.classList.toggle("je-dnes", _jeAktualnyMesiac(appState.selectedDate));
          // prepínač 1 / 2 (DPB / druhá práca) – len ak sú dva kalendáre
          const dva = !!(window.DpbDruhaPraca && DpbDruhaPraca.povolene());
          if (!dva) appState.zoznamDp = false;
          container.appendChild(buildListFragment(appState.selectedDate.getFullYear(), appState.selectedDate.getMonth()));
        }

        // Zoznam dní z vlastného kalendára druhej práce (rovnaký vzhľad ako zoznam DPB)
        function buildListFragmentDp(year, month) {
          const lastDay = new Date(year, month + 1, 0).getDate(), fragment = document.createDocumentFragment();
          const hm = (m) => Math.floor(m / 60) + ":" + String(m % 60).padStart(2, "0");
          for (let d = 1; d <= lastDay; d++) {
            const date = new Date(year, month, d), key = formatDateKey(date), ev = DpbDruhaPraca.pre(key);
            const dow = date.getDay(), isHoliday = window.Calendar && window.Calendar.isSviatok(date), isPokoj = window.Calendar && window.Calendar.isHoliday(date);
            const group = document.createElement("div");
            group.className = "list-day-group" + (isHoliday ? " is-holiday" : "") + (dow === 0 || dow === 6 || isPokoj ? " is-weekend" : "");
            const klik = (row) => row.addEventListener("click", () => { appState.selectedDate = date; appState.viewMode = "cards"; render(); });
            if (!ev.length) {
              const row = buildListRow(d, DAY_NAMES[dow], "Voľno", "", isToday(date), true, false);
              klik(row); group.appendChild(row);
            } else ev.forEach((e, i) => {
              const sl = !e.typ || e.typ === "sluzba", c = DpbDruhaPraca.cisty(e);
              const row = buildListRow(i === 0 ? d : "", i === 0 ? DAY_NAMES[dow] : "", sl ? "Služba" : e.t,
                e.od == null || e["do"] == null ? "" : hm(e.od) + " – " + (e["do"] >= 1440 ? "24:00" : hm(e["do"])),
                isToday(date) && i === 0, false, isHoliday && sl, sl && c != null ? hm(c) : "");
              klik(row); group.appendChild(row);
            });
            fragment.appendChild(group);
          }
          return fragment;
        }

        // „K dispozícii je 1 voľná služba“ / „K dispozícii sú 2 voľné služby“ / „K dispozícii je 5 voľných služieb“
        function burzaVolneText(n) {
          return "Sú dostupné voľné služby";
        }

        // Zoznam dní jedného mesiaca (používa ho zoznam aj náhľad pri swipe)
        function buildListFragment(year, month) {
          if (appState.zoznamDp && window.DpbDruhaPraca && DpbDruhaPraca.povolene()) return buildListFragmentDp(year, month);
          const lastDay = new Date(year, month + 1, 0).getDate();

          // DPB: prefill all days in this month
          if (appState.currentDriver && typeof DPBData !== "undefined") {
            for (let d = 1; d <= lastDay; d++) {
              const key = formatDateKey(new Date(year, month, d));
              if (!appState.servicesByDate[key]) {
                appState.servicesByDate[key] = DPBData.getServicesForDate(
                  appState.currentDriver,
                  key,
                );
              }
            }
          }

          const fragment = document.createDocumentFragment();

          for (let d = 1; d <= lastDay; d++) {
            const date = new Date(year, month, d);
            const key = formatDateKey(date);
            const services = dpbDenJednaNepritomnost(appState.servicesByDate[key] || []);
            const today = isToday(date);
            const dayName = DAY_NAMES[date.getDay()];
            const dow = date.getDay();
            const isWeekend = dow === 0 || dow === 6;
            const isHoliday =
              window.Calendar && window.Calendar.isSviatok(date);
            const isPokoj = window.Calendar && window.Calendar.isHoliday(date);
            const group = document.createElement("div");
            group.className =
              "list-day-group" +
              (isHoliday ? " is-holiday" : "") + (isWeekend || isPokoj ? " is-weekend" : "");

            if (services.length === 0) {
              const row = buildListRow(
                d,
                dayName,
                (window.DPBData && DPBData.jeMimoDat && appState.currentDriver && DPBData.jeMimoDat(appState.currentDriver, key)) ? "Bez údajov" : "Voľno",
                "",
                today,
                true,
                false,
              );
              row.addEventListener("click", () => {
                appState.selectedDate = date;
                appState.viewMode = "cards";
                render();
              });
              group.appendChild(row);
            } else {
              services.forEach((s, i) => {
                const isSluzba =
                  s._vzor !== "NEPRÍTOMNOSŤ" && s._vzor !== "VOLNO";
                const row = buildListRow(
                  i === 0 ? d : "",
                  i === 0 ? dayName : "",
                  s.line,
                  s.time,
                  today && i === 0,
                  false,
                  isHoliday && isSluzba,
                  (function () {
                    // čistý výkon = výkon − PJO (len ak ho export obsahuje)
                    const cc = window.DpbCistyCas && window.DpbCistyCas.zaKartu(s._karta);
                    return cc ? window.DpbCistyCas.fmt(cc.cisty) : "";
                  })(),
                );
                row.addEventListener("click", () => {
                  appState.selectedDate = date;
                  appState.viewMode = "cards";
                  render();
                });
                group.appendChild(row);
              });
            }
            fragment.appendChild(group);
          }
          return fragment;
        }

        function buildListRow(
          date,
          dayName,
          line,
          time,
          today,
          volno,
          sviatokSluzba,
          cisty,
        ) {
          const row = document.createElement("div");
          row.className = "list-row" + (today ? " is-today" : "");
          const lineClass =
            "list-line" +
            (volno ? " volno" : "") +
            (sviatokSluzba ? " sviatok-sluzba" : "");
          row.innerHTML = `
    <div class="list-date">${esc(date)}</div>
    <div class="list-day-name">${esc(dayName)}</div>
    <div class="${lineClass}">${esc(line)}</div>
    <div class="list-time">${esc(time)}</div>${cisty ? `<div class="list-cisty">${esc(cisty)}</div>` : ""}
  `;
          return row;
        }


        A.renderList = renderList;
        A.burzaVolneText = burzaVolneText;
        A.buildListFragment = buildListFragment;
})();
