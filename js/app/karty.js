/* =============================================================
   app/karty.js — Vykreslenie dňa (render), karty služieb, voľné služby a globálne zatváranie okien.
   Vznikol rozdelením js/app/hlavna.js (Fáza 2); správanie je rovnaké.
   Závislosti: app/stav.js (appState, prvky stránky). Funkcie z iných
   modulov sa volajú cez window.DpbApp až pri použití, takže na poradí
   načítania modulov nezáleží (okrem stav.js, ktorý ide prvý).
============================================================= */
(() => {
        const A = window.DpbApp;
        const esc = window.DpbPomocne.esc; // všetko z CSV alebo od používateľa ide do innerHTML cez esc()
        const { formatDateKey, formatDisplayDate, isToday } = window.DpbCas;
        const { appState, container, dateHeader, calendarPanel, showToast, dpbDenJednaNepritomnost } = A;
        const getBurzaSluzbyPreDen = (...a) => A.getBurzaSluzbyPreDen(...a); // z iného modulu, hľadá sa až pri volaní
        const renderList = (...a) => A.renderList(...a); // z iného modulu, hľadá sa až pri volaní
        const burzaVolneText = (...a) => A.burzaVolneText(...a); // z iného modulu, hľadá sa až pri volaní
        const renderCalendar = (...a) => A.renderCalendar(...a); // z iného modulu, hľadá sa až pri volaní
        const openGrafikon = (...a) => A.openGrafikon(...a); // z iného modulu, hľadá sa až pri volaní
        const otvorBurzuPreDen = (...a) => A.otvorBurzuPreDen(...a); // z iného modulu, hľadá sa až pri volaní
        const kalendarSynchronizujMesiac = (...a) => A.kalendarSynchronizujMesiac(...a); // z iného modulu, hľadá sa až pri volaní

        /* ==========================
   RENDER
========================== */

        function render() {
          // DPB: ensure current date is loaded before rendering
          if (appState.currentDriver && typeof DPBData !== "undefined") {
            const d = appState.selectedDate;
            const key =
              window.DpbPomocne.kluc(d);
            if (!appState.servicesByDate[key]) {
              appState.servicesByDate[key] = DPBData.getServicesForDate(
                appState.currentDriver,
                key,
              );
            }
          }
          if (window._ikonaPrepnutia) window._ikonaPrepnutia(appState.viewMode);
          if (appState.vs && window.DpbVS) renderVS();
          else if (appState.viewMode === "cards") renderCards();
          else renderList();

          if (!calendarPanel.classList.contains("hidden")) {
            kalendarSynchronizujMesiac(); // nastaví mesiac a rok kalendára podľa vybraného dňa
            renderCalendar();
          }
        }

        /* ==========================
   CARDS
========================== */

        // Karta „Voľno“ s burzou prepne okno na flex-stĺpec; pri každom novom vykreslení ho treba vrátiť,
        // inak sa zoznam mesiaca stlačí na tenké prázdne pruhy.
        function resetContainerLayout() {
          container.style.display = "";
          container.style.flexDirection = "";
          container.style.height = "";
        }

        // Menu na karte „Voľno“ (tri bodky vpravo hore): položky podľa toho, či je deň minulý, dnešný alebo budúci
        function pridajMenuVolno(volno, kluc) {
          const dnes = formatDateKey(new Date());
          const polozky = [];
          if (kluc < dnes) polozky.push({ a: "reklamacia", t: "Reklamácia" });
          else {
            if (!(typeof DPBData !== "undefined" && DPBData.jeVolnoPlan && DPBData.jeVolnoPlan(appState.currentDriver, kluc))) polozky.push({ a: "volne", t: "Voľné služby" });
            polozky.push({ a: "ziadost_sluzba", t: "Žiadosť o službu" });
            polozky.push({ a: "zmena_stavu", t: "Zmena stavu" });
          }
          volno.classList.add("volno-s-menu");
          const mb = document.createElement("div");
          mb.className = "card-menu-btn service-menu-trigger volno-menu-btn chev-pod";
          mb.setAttribute("aria-label", "Menu karty");
          mb.innerHTML =
            '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>';
          const menu = document.createElement("div");
          menu.className = "service-menu volno-menu";
          polozky.forEach(function (it) {
            const d = document.createElement("div");
            d.className = "menu-item";
            d.textContent = it.t;
            d.addEventListener("click", function (e) {
              e.stopPropagation();
              if (it.a === "volne") otvorBurzuPreDen(kluc);
              else if (it.a === "reklamacia" && window.DpbReklamacia) window.DpbReklamacia.otvor({ date: kluc, volno: true });
              else if (it.a === "ziadost_sluzba" && window.DpbZiadostSluzby) window.DpbZiadostSluzby.otvor({ date: kluc });
              else if (it.a === "zmena_stavu" && window.DpbZmenaStavu) window.DpbZmenaStavu.otvor({ date: kluc, volno: true });
              else if (window._showToast) window._showToast("Pripravuje sa");
              closeAllGlobal();
            });
            menu.appendChild(d);
          });
          const cd = document.createElement("div");
          cd.className = "menu-item menu-item-cancel";
          cd.textContent = "Zrušiť";
          cd.addEventListener("click", function (e) { e.stopPropagation(); closeAllGlobal(); });
          menu.appendChild(cd);
          mb.addEventListener("click", function (e) {
            e.stopPropagation();
            const bolo = menu.classList.contains("active");
            closeAllGlobal();
            if (!bolo) { menu.classList.add("active"); mb.classList.add("open"); }
          });
          volno.appendChild(mb);
          volno.appendChild(menu);
        }

        // Deň len z plánu (S_): samostatná mini karta s oznamom (karty služieb sa nemenia)
        function planMiniKarta() {
          const d = document.createElement("div");
          d.className = "plan-mini";
          d.innerHTML = "<span>Plánovaná služba</span><span>Služba môže byť zmenená</span>";
          return d;
        }

        // VS: dátum, kalendár a swipe sú z hlavnej obrazovky, obsah dňa kreslí js/funkcie/vs.js
        function renderVS() {
          window._menuScroll = null;
          dateHeader.innerHTML = formatDisplayDate(appState.selectedDate);
          dateHeader.classList.toggle("je-dnes", formatDateKey(appState.selectedDate) === formatDateKey(new Date()));
          container.innerHTML = "";
          resetContainerLayout();
          window.DpbVS.vykresli(container, formatDateKey(appState.selectedDate));
        }

        function renderCards() {
          const key = formatDateKey(appState.selectedDate);
          const services = dpbDenJednaNepritomnost(appState.servicesByDate[key] || []);
          window._menuScroll = null;

          dateHeader.innerHTML = formatDisplayDate(appState.selectedDate);
          dateHeader.classList.toggle("je-dnes", formatDateKey(appState.selectedDate) === formatDateKey(new Date()));
          container.innerHTML = "";
          resetContainerLayout();

          if (services.length === 0 && window.DPBData && DPBData.jeMimoDat && appState.currentDriver && DPBData.jeMimoDat(appState.currentDriver, key)) {
            // deň mimo dát exportu: nepíšeme „Voľno“, len oznam
            const bd = document.createElement("div");
            bd.className = "volno-card volno-bez-dat";
            bd.innerHTML =
              '<div class="volno-icon"><svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg></div>' +
              '<div class="volno-text volno-text-oznam">Údaje nie sú k dispozícii</div>';
            container.appendChild(bd);
            if (window.DpbDruhaPraca) { try { DpbDruhaPraca.vloz(container, key); } catch (e) {} }
            return;
          }
          if (services.length === 0) {
            const selKey =
              window.DpbPomocne.kluc(appState.selectedDate);
            const jeVBuduco = appState.selectedDate > new Date();
            const jeDnesV = isToday(appState.selectedDate);
            const burzaSluzby = jeVBuduco || jeDnesV ? getBurzaSluzbyPreDen(selKey) : [];
            // dnes: ak v ten deň nič nie je, ale sú vhodné služby v iné dni, ukáž všeobecný oznam (ako pri dni so službou)
            const maVseobecne = jeDnesV && !burzaSluzby.length && typeof Burza !== "undefined" && Burza.pocetVhodnych && Burza.pocetVhodnych() > 0;
            const maVBurze = burzaSluzby.length > 0;

            const volno = document.createElement("div");
            volno.className = "volno-card";
            volno.innerHTML = `
      <div class="volno-icon"><svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg></div>
      <div class="volno-text">Voľno</div>
    `;
            pridajMenuVolno(volno, selKey);

            container.appendChild(volno);
            if (window.DpbDruhaPraca) { try { DpbDruhaPraca.vloz(container, selKey); } catch (e) {} }
            if (maVBurze) {
              const r = document.createElement("button");
              r.type = "button";
              r.className = "burza-link-row";
              r.textContent = burzaVolneText(burzaSluzby.length);
              r.addEventListener("click", () => otvorBurzuPreDen(selKey));
              container.appendChild(r);
            } else if (maVseobecne) {
              const r = document.createElement("button");
              r.type = "button";
              r.className = "burza-link-row";
              r.textContent = "Sú dostupné voľné služby";
              r.addEventListener("click", () => otvorBurzuPreDen());
              container.appendChild(r);
            }
            return;
          }

          const fragment = document.createDocumentFragment();
          if (services.some((x) => x._karta && x._karta.plan)) fragment.appendChild(planMiniKarta());

          services.forEach((service) => {
            // DPB: use new card builder if available
            if (service._vzor && typeof window.buildNewCard === "function") {
              service.date = key;
              fragment.appendChild(window.buildNewCard(service));
              return;
            }
            const card = document.createElement("div");
            card.className = "service-card";

            // ── Vodič (striedam / strieda ma) ──
            function buildDriverSection(driver, align) {
              if (!driver) return null;
              const sec = document.createElement("div");
              sec.className = "driver-section driver-" + align;

              const nameEl = document.createElement("div");
              nameEl.className = "driver-name";
              const arrow = align === "left" ? "↑" : "↓";
              nameEl.innerHTML = `<span class="drv-swap">${arrow}</span><span class="drv-text">${esc(driver.name)}</span>`;

              if (driver.phone) {

                const contact = document.createElement("div");
                contact.className = "driver-contact";
                contact.innerHTML = `<a class="driver-phone" href="tel:${esc(driver.phone.replace(/\s/g, ""))}"><svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 11.93 19.79 19.79 0 0 1 1.61 3.3 2 2 0 0 1 3.6 1.11h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 8.7A16 16 0 0 0 14 15.76l.94-.95a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 21.73 17z"/></svg> ${esc(driver.phone)}</a>`;
                sec.appendChild(nameEl);
                sec.appendChild(contact);

                nameEl.addEventListener("click", (e) => {
                  e.stopPropagation();
                  const isOpen = contact.classList.contains("active");
                  closeAllGlobal();
                  if (!isOpen) {
                    contact.classList.add("active");
                    nameEl.classList.add("open");
                    scrollCardIntoView(card);
                  }
                });
              } else {
                sec.appendChild(nameEl);
              }
              return sec;
            }

            const beforeSection = buildDriverSection(service.before, "left");
            const afterSection = buildDriverSection(service.after, "right");

            // ── Hlavná sekcia služby ──
            const main = document.createElement("div");
            main.className = "service-main";
            main.innerHTML = `
      <div class="service-head">
        <span class="service-title clickable-line">${esc(service.line)}</span>
        <span class="service-menu-trigger"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg></span>
      </div>
      <div class="service-meta">
        <div class="service-meta-item">
          <span class="service-meta-icon"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg></span>
          <span class="service-meta-val">${esc(service.time)}</span>
        </div>
        <div class="service-meta-item">
          <span class="service-meta-icon"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg></span>
          <span class="service-meta-val">${esc(service.route)}</span>
        </div>
        <div class="service-meta-item">
          <span class="service-meta-icon"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="3" width="15" height="13" rx="2"/><path d="M16 8h4l3 3v5h-7V8z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg></span>
          <span class="service-meta-val">Vozidlo ${esc(service.vehicleText || service.vehicle)}</span>
        </div>
      </div>
    `;

            const menuTrigger = main.querySelector(".service-menu-trigger");

            // ── Riadok vodičov ──
            const driversRow = document.createElement("div");
            driversRow.className = "drivers-row";
            if (beforeSection) driversRow.appendChild(beforeSection);
            if (afterSection) driversRow.appendChild(afterSection);

            const menu = document.createElement("div");
            menu.className = "service-menu";
            menu.innerHTML = `
      <div class="menu-item" data-action="grafikon"><span class="menu-item-icon"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg></span> Grafikon</div>
      <div class="menu-item" data-action="vymena"><span class="menu-item-icon"><svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M17 1l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="M7 23l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg></span> Požiadať o výmenu</div>
      <div class="menu-item" data-action="stav"><span class="menu-item-icon"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></span> Zmeniť stav</div>
    `;

            if (beforeSection) card.appendChild(beforeSection);
            card.appendChild(main);
            if (afterSection) card.appendChild(afterSection);
            card.appendChild(menu);

            card.addEventListener("click", (e) => {
              if (
                e.target.closest(".driver-name") ||
                e.target.closest(".driver-contact") ||
                e.target.closest(".clickable-line") ||
                e.target.closest(".service-menu-trigger")
              )
                return;
              const isOpen = menu.classList.contains("active");
              closeAllGlobal();
              if (!isOpen) {
                menu.classList.add("active");
                card.classList.add("menu-open");
                menuTrigger.classList.add("open");
                scrollCardIntoView(card);
              }
            });

            menuTrigger.addEventListener("click", (e) => {
              e.stopPropagation();
              const isOpen = menu.classList.contains("active");
              closeAllGlobal();
              if (!isOpen) {
                menu.classList.add("active");
                card.classList.add("menu-open");
                menuTrigger.classList.add("open");
                scrollCardIntoView(card);
              }
            });

            menu.querySelectorAll(".menu-item").forEach((item) => {
              item.addEventListener("click", (e) => {
                e.stopPropagation();
                if (item.dataset.action === "grafikon") openGrafikon(service);
                else if (item.dataset.action === "vymena")
                  showToast("Žiadosť o výmenu odoslaná");
                else if (item.dataset.action === "stav")
                  showToast("Zmena stavu – pripravujeme…");
                closeAllGlobal();
              });
            });

            main
              .querySelector(".clickable-line")
              .addEventListener("click", (e) => {
                e.stopPropagation();
                openGrafikon(service);
              });

            fragment.appendChild(card);
          });

          // Druhá práca (vlastný kalendár vodiča): karty sa zaradia podľa času medzi služby DPB
          if (window.DpbDruhaPraca) {
            try {
              const uz = Array.prototype.slice.call(fragment.children), off = uz.length - services.length;
              if (off === 0 || off === 1)
                services.forEach((sv, i) => {
                  const k = sv._karta, n = uz[off + i];
                  if (k && n && typeof k.od_min === "number") { n.dataset.od = String(k.od_min); if (typeof k.do_min === "number") n.dataset.do = String(k.do_min); }
                });
              DpbDruhaPraca.vloz(fragment, key);
            } catch (e) {}
          }
          container.appendChild(fragment);
          (function () {
            if (isToday(appState.selectedDate) || !(appState.selectedDate > new Date())) {
              // dnes (a len dnes – vo včerajšku oznam nie je): všeobecný klikateľný oznam, ak sú dostupné voľné služby
              if (isToday(appState.selectedDate) && typeof Burza !== "undefined" && Burza.pocetVhodnych && Burza.pocetVhodnych() > 0) {
                var g = document.createElement("button");
                g.type = "button";
                g.className = "burza-link-row";
                g.textContent = "Sú dostupné voľné služby";
                g.addEventListener("click", function () { otvorBurzuPreDen(); });
                container.appendChild(g);
              }
              return;
            }
            var bs = getBurzaSluzbyPreDen(key);
            if (!bs.length) return;
            var r = document.createElement("button");
            r.type = "button";
            r.className = "burza-link-row";
            r.textContent = burzaVolneText(bs.length);
            r.addEventListener("click", function () { otvorBurzuPreDen(key); });
            container.appendChild(r);
          })();
        }

        /* ==========================
   INTERACTIONS
========================== */

        function closeAllGlobal() {
          if (window._menuScroll != null) {
            const t = window._menuScroll;
            window._menuScroll = null;
            container.scrollTo({ top: t.sc, behavior: "smooth" });
            if (window.scrollY !== t.win) window.scrollTo({ top: t.win, behavior: "smooth" });
          }
          container
            .querySelectorAll(".service-menu")
            .forEach((m) => m.classList.remove("active"));
          container
            .querySelectorAll(".driver-contact")
            .forEach((c) => c.classList.remove("active"));
          container
            .querySelectorAll(".driver-name")
            .forEach((n) => n.classList.remove("open"));
          container
            .querySelectorAll(".service-card")
            .forEach((c) => c.classList.remove("menu-open"));
          container
            .querySelectorAll(".service-menu-trigger")
            .forEach((t) => t.classList.remove("open"));
        }

        function scrollCardIntoView(card) {
          const cr = container.getBoundingClientRect();
          const br = card.getBoundingClientRect();
          const p = 12;
          if (br.top < cr.top + p)
            container.scrollBy({
              top: br.top - cr.top - p,
              behavior: "smooth",
            });
          else if (br.bottom > cr.bottom - p)
            container.scrollBy({
              top: br.bottom - cr.bottom + p,
              behavior: "smooth",
            });
        }

        document.addEventListener("click", (e) => {
          if (
            !e.target.closest(".service-card") &&
            !e.target.closest(".grafikon-modal")
          )
            closeAllGlobal();
        });


        A.render = render;
        A.renderCards = renderCards;
        A.resetContainerLayout = resetContainerLayout;
        A.closeAllGlobal = closeAllGlobal;
})();
