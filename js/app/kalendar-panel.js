/* =============================================================
   app/kalendar-panel.js — Panel kalendára (výber dňa a mesiaca).
   Vznikol rozdelením js/app/hlavna.js (Fáza 2); správanie je rovnaké.
   Závislosti: app/stav.js (appState, prvky stránky). Funkcie z iných
   modulov sa volajú cez window.DpbApp až pri použití, takže na poradí
   načítania modulov nezáleží (okrem stav.js, ktorý ide prvý).
============================================================= */
(() => {
        const A = window.DpbApp;
        const { formatDateKey, isToday, isSameDay } = window.DpbCas;
        const { appState, dateHeader, calendarPanel } = A;
        const render = (...a) => A.render(...a); // z iného modulu, hľadá sa až pri volaní

        /* ==========================
   KALENDÁR
========================== */

        // Swipe vľavo/vpravo v rozbalenom kalendári prepne mesiac
        (function () {
          let sx = 0, sy = 0, aktivny = false;
          calendarPanel.addEventListener("touchstart", (e) => {
            if (e.touches.length !== 1) { aktivny = false; return; }
            sx = e.touches[0].clientX; sy = e.touches[0].clientY; aktivny = true;
          }, { passive: true });
          calendarPanel.addEventListener("touchend", (e) => {
            if (!aktivny) return;
            aktivny = false;
            const t = e.changedTouches[0];
            const dx = t.clientX - sx, dy = t.clientY - sy;
            if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
            const b = calendarPanel.querySelector('[data-kal="' + (dx < 0 ? "next" : "prev") + '"]');
            if (b) b.click();
          }, { passive: true });
        })();
        let calendarMonth = appState.selectedDate.getMonth();
        let calendarYear = appState.selectedDate.getFullYear();

        // Klik na dátum otvára/zatvára kalendár
        dateHeader.addEventListener("click", () => {
          if (!calendarPanel.classList.contains("hidden")) {
            calendarPanel.classList.add("hidden");
            return;
          }
          calendarMonth = appState.selectedDate.getMonth();
          calendarYear = appState.selectedDate.getFullYear();
          renderCalendar();
          calendarPanel.classList.remove("hidden");
        });

        // V zozname mesiaca nasleduje nadpis aj zoznam mesiac, ktorý prelistuješ v kalendári (šípky aj swipe)
        function kalendarPresunMesiac() {
          if (appState.viewMode === "list") {
            const max = new Date(calendarYear, calendarMonth + 1, 0).getDate();
            appState.selectedDate = new Date(calendarYear, calendarMonth, Math.min(appState.selectedDate.getDate(), max));
            render();
            calendarPanel.classList.remove("hidden");
          }
          renderCalendar();
        }

        function renderCalendar() {
          calendarPanel.innerHTML = "";

          const header = document.createElement("div");
          header.className = "calendar-header";

          const prev = document.createElement("button");
          prev.textContent = "‹";
          prev.dataset.kal = "prev";
          prev.addEventListener("click", () => {
            calendarMonth--;
            if (calendarMonth < 0) {
              calendarMonth = 11;
              calendarYear--;
            }
            kalendarPresunMesiac();
          });

          const title = document.createElement("div");
          title.className = "cal-title";
          const ts = new Date(calendarYear, calendarMonth).toLocaleDateString(
            "sk-SK",
            { month: "long", year: "numeric" },
          );
          title.textContent = ts.charAt(0).toUpperCase() + ts.slice(1);

          const next = document.createElement("button");
          next.textContent = "›";
          next.dataset.kal = "next";
          next.addEventListener("click", () => {
            calendarMonth++;
            if (calendarMonth > 11) {
              calendarMonth = 0;
              calendarYear++;
            }
            kalendarPresunMesiac();
          });

          header.append(prev, title, next);
          calendarPanel.appendChild(header);

          const weekdays = document.createElement("div");
          weekdays.className = "calendar-weekdays";
          ["Po", "Ut", "St", "Št", "Pi", "So", "Ne"].forEach((d) => {
            const wd = document.createElement("div");
            wd.className = "calendar-weekday";
            wd.textContent = d;
            weekdays.appendChild(wd);
          });
          calendarPanel.appendChild(weekdays);

          const grid = document.createElement("div");
          grid.className = "calendar-grid";
          const startDay =
            (new Date(calendarYear, calendarMonth, 1).getDay() + 6) % 7;
          const daysInMonth = new Date(
            calendarYear,
            calendarMonth + 1,
            0,
          ).getDate();

          for (let i = 0; i < startDay; i++)
            grid.appendChild(document.createElement("div"));

          for (let d = 1; d <= daysInMonth; d++) {
            const cellDate = new Date(calendarYear, calendarMonth, d);
            const key = formatDateKey(cellDate);
            const cell = document.createElement("div");
            cell.className = "calendar-cell";
            cell.textContent = d;
            if (isToday(cellDate)) cell.classList.add("today");
            if (isSameDay(cellDate, appState.selectedDate))
              cell.classList.add("selected");
            // služby dňa načítame pre celý mesiac (nielen pre dni, ktoré si už otvoril)
            if (!appState.servicesByDate[key] && appState.currentDriver)
              appState.servicesByDate[key] = DPBData.getServicesForDate(appState.currentDriver, key);
            if (window.DpbKalZnacky) DpbKalZnacky.pridaj(cell, appState.servicesByDate[key] || []);
            else if ((appState.servicesByDate[key] || []).length > 0) cell.classList.add("has-service");
            if (Calendar.isSviatok(cellDate)) cell.classList.add("is-holiday");
            // sviatok (deň pracovného pokoja) aj víkend majú zelený podklad – aj keď sa prekrývajú
            if (Calendar.isHoliday(cellDate) || cellDate.getDay() === 0 || cellDate.getDay() === 6) cell.classList.add("is-weekend");
            cell.addEventListener("click", () => {
              appState.selectedDate = cellDate;
              appState.viewMode = "cards";
              calendarPanel.classList.add("hidden");
              render();
            });
            grid.appendChild(cell);
          }
          calendarPanel.appendChild(grid);
        }


        // volá ho render() z karty.js: mesiac a rok kalendára sú premenné tohto modulu
        function kalendarSynchronizujMesiac() {
          calendarMonth = appState.selectedDate.getMonth();
          calendarYear = appState.selectedDate.getFullYear();
        }

        A.renderCalendar = renderCalendar;
        A.kalendarSynchronizujMesiac = kalendarSynchronizujMesiac;
})();
