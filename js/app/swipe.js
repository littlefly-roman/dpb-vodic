/* =============================================================
   app/swipe.js — Potiahnutie prstom doľava/doprava, zmena dňa a mesiaca.
   Vznikol rozdelením js/app/hlavna.js (Fáza 2); správanie je rovnaké.
   Závislosti: app/stav.js (appState, prvky stránky). Funkcie z iných
   modulov sa volajú cez window.DpbApp až pri použití, takže na poradí
   načítania modulov nezáleží (okrem stav.js, ktorý ide prvý).
============================================================= */
(() => {
        const A = window.DpbApp;
        const { formatDateKey, formatDisplayDate, formatMonthTitle } = window.DpbCas;
        const { appState, container, dateHeader, grafikonModal, dpbDenJednaNepritomnost } = A;
        const render = (...a) => A.render(...a); // z iného modulu, hľadá sa až pri volaní
        const renderCards = (...a) => A.renderCards(...a); // z iného modulu, hľadá sa až pri volaní
        const buildListFragment = (...a) => A.buildListFragment(...a); // z iného modulu, hľadá sa až pri volaní

        /* ==========================
   SWIPE
========================== */

        let touchStartX = 0,
          touchStartY = 0,
          isSwiping = false,
          swipeAnimating = false;
        let swipeGhost = null,
          swipeDir = 0;
        const SWIPE_THRESHOLD = 50;
        const swipeWrapper = document.getElementById("swipeWrapper");

        function buildGhostForOffset(offset) {
          const ghost = document.createElement("div");
          ghost.className = "swipe-slide-ghost";

          if (appState.vs && window.DpbVS) {
            const dv = new Date(appState.selectedDate);
            dv.setDate(dv.getDate() + offset);
            window.DpbVS.vykresli(ghost, formatDateKey(dv));
          } else if (appState.viewMode === "cards") {
            const d = new Date(appState.selectedDate);
            d.setDate(d.getDate() + offset);
            const key = formatDateKey(d);
            if (
              !appState.servicesByDate[key] &&
              appState.currentDriver &&
              typeof DPBData !== "undefined"
            ) {
              appState.servicesByDate[key] = DPBData.getServicesForDate(
                appState.currentDriver,
                key,
              );
            }
            // header
            // cards — shallow clone of what renderCards would produce (no date header — stays fixed above)
            const services = dpbDenJednaNepritomnost(appState.servicesByDate[key] || []);
            if (services.length === 0) {
              const v = document.createElement("div");
              v.className = "volno-card";
              if (window.DPBData && DPBData.jeMimoDat && appState.currentDriver && DPBData.jeMimoDat(appState.currentDriver, key)) {
                v.classList.add("volno-bez-dat");
                v.innerHTML = '<div class="volno-icon"><svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg></div><div class="volno-text volno-text-oznam">Údaje nie sú k dispozícii</div>';
              } else
              v.innerHTML =
                '<div class="volno-icon"><svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg></div><div class="volno-text">Voľno</div>';
              ghost.appendChild(v);
            } else {
              services.forEach((s) => {
                if (s._vzor && typeof window.buildNewCard === "function") {
                  const tmpService = Object.assign({}, s, { date: key });
                  try {
                    ghost.appendChild(window.buildNewCard(tmpService));
                  } catch (e) {}
                } else {
                  const c = document.createElement("div");
                  c.className = "service-card";
                  const t = document.createElement("div");
                  t.className = "service-title";
                  t.textContent = s.line;
                  const tm = document.createElement("div");
                  tm.className = "service-time";
                  tm.textContent = s.time;
                  c.appendChild(t);
                  c.appendChild(tm);
                  ghost.appendChild(c);
                }
              });
            }
          } else {
            // zoznam mesiaca: náhľad susedného mesiaca (offset = +1 nasledujúci, -1 predchádzajúci)
            const cm = new Date(appState.selectedDate.getFullYear(), appState.selectedDate.getMonth() + offset, 1);
            ghost.appendChild(buildListFragment(cm.getFullYear(), cm.getMonth()));
          }
          return ghost;
        }

        swipeWrapper.addEventListener(
          "touchstart",
          (e) => {
            if (grafikonModal.classList.contains("active") || swipeAnimating)
              return;
            touchStartX = e.touches[0].clientX;
            touchStartY = e.touches[0].clientY;
            isSwiping = true;
            swipeDir = 0;
            container.classList.remove("swipe-anim");
          },
          { passive: true },
        );

        swipeWrapper.addEventListener(
          "touchmove",
          (e) => {
            if (!isSwiping || grafikonModal.classList.contains("active"))
              return;
            const deltaX = e.touches[0].clientX - touchStartX;
            const deltaY = e.touches[0].clientY - touchStartY;
            if (Math.abs(deltaY) > Math.abs(deltaX) + 8) {
              isSwiping = false;
              _vratSwipeSpat();
              return;
            }

            const newDir = deltaX < 0 ? -1 : 1;

            // smer sa zmenil — znič starý ghost
            if (swipeGhost && newDir !== swipeDir) {
              _cleanGhost();
            }

            // vytvor ghost ak ešte neexistuje
            if (!swipeGhost && Math.abs(deltaX) > 8) {
              swipeDir = newDir;
              swipeGhost = buildGhostForOffset(-newDir); // -1 = nasledujúci (príde zľava pri swipe left)
              const _gap = 32;
              const ghostStart =
                newDir < 0
                  ? swipeWrapper.offsetWidth + _gap
                  : -(swipeWrapper.offsetWidth + _gap);
              swipeGhost.style.transform = `translateX(${ghostStart}px)`;
              swipeWrapper.appendChild(swipeGhost);
              _titleGhostCreate(-newDir);
            }

            if (swipeGhost) {
              const w = swipeWrapper.offsetWidth + 32;
              const ghostBase = swipeDir < 0 ? w : -w;
              container.style.transform = `translateX(${deltaX}px)`;
              swipeGhost.style.transform = `translateX(${ghostBase + deltaX}px)`;
              _swipeVisual(deltaX, swipeWrapper.offsetWidth);
            } else {
              container.style.transform = `translateX(${deltaX}px)`;
            }
          },
          { passive: true },
        );

        // ── Vizuál swipe: nadpis (deň / mesiac) sa posúva a prelína spolu s obsahom, odchádzajúci obsah tmavne ──
        function _jeAktualnyMesiac(d) {
          const n = new Date();
          return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth();
        }
        let hdrGhost = null;
        function _titleGhostCreate(offset) {
          _titleGhostRemove();
          const g = document.createElement("div");
          g.className = "section-header hdr-ghost";
          if (appState.viewMode === "cards") {
            const d = new Date(appState.selectedDate);
            d.setDate(d.getDate() + offset);
            g.innerHTML = formatDisplayDate(d);
            if (formatDateKey(d) === formatDateKey(new Date())) g.classList.add("je-dnes");
          } else {
            const cm = new Date(appState.selectedDate.getFullYear(), appState.selectedDate.getMonth() + offset, 1);
            g.innerHTML = `<span class="date-date" style="text-transform:capitalize">${formatMonthTitle(cm)}</span>`;
            if (_jeAktualnyMesiac(cm)) g.classList.add("je-dnes");
          }
          g.style.left = dateHeader.offsetLeft + "px";
          g.style.top = dateHeader.offsetTop + "px";
          g.style.width = dateHeader.offsetWidth + "px";
          g.style.opacity = "0";
          dateHeader.parentNode.appendChild(g);
          hdrGhost = g;
        }
        function _titleGhostRemove() {
          if (hdrGhost) { hdrGhost.remove(); hdrGhost = null; }
          dateHeader.classList.remove("swipe-anim");
          dateHeader.style.transform = "";
          dateHeader.style.opacity = "";
        }
        function _swipeVisual(deltaX, w) {
          const p = Math.min(1, Math.abs(deltaX) / w);
          container.style.opacity = String(1 - 0.4 * p);
          if (swipeGhost) swipeGhost.style.opacity = String(0.55 + 0.45 * p);
          dateHeader.style.transform = `translateX(${deltaX * 0.35}px)`;
          dateHeader.style.opacity = String(Math.max(0, 1 - 2 * p));
          if (hdrGhost) {
            const sign = deltaX < 0 ? 1 : -1;
            hdrGhost.style.transform = `translateX(${sign * (1 - p) * 70}px)`;
            hdrGhost.style.opacity = String(Math.max(0, 2 * p - 1));
          }
        }
        function _swipeVisualAnim(on) {
          [container, swipeGhost, hdrGhost, dateHeader].forEach((e) => { if (e) e.classList.toggle("swipe-anim", on); });
        }
        function _swipeVisualEnd(exitTo) {
          _swipeVisualAnim(true);
          container.style.opacity = "0.6";
          dateHeader.style.transform = `translateX(${exitTo * 0.35}px)`;
          dateHeader.style.opacity = "0";
          if (swipeGhost) swipeGhost.style.opacity = "1";
          if (hdrGhost) { hdrGhost.style.transform = "translateX(0)"; hdrGhost.style.opacity = "1"; }
        }
        function _swipeVisualCancel() {
          _swipeVisualAnim(true);
          container.style.opacity = "";
          dateHeader.style.transform = "";
          dateHeader.style.opacity = "";
          if (hdrGhost) { hdrGhost.style.transform = `translateX(${swipeDir < 0 ? 70 : -70}px)`; hdrGhost.style.opacity = "0"; }
        }

        function _cleanGhost() {
          if (swipeGhost) {
            swipeGhost.remove();
            swipeGhost = null;
          }
          _titleGhostRemove();
          container.style.opacity = "";
          swipeDir = 0;
        }

        function finishSwipe(direction) {
          swipeAnimating = true;
          const w = swipeWrapper.offsetWidth;
          const exitTo = direction < 0 ? -w : w;
          const ghostFinal = 0;

          container.classList.add("swipe-anim");
          container.style.transform = `translateX(${exitTo}px)`;
          if (swipeGhost) {
            swipeGhost.classList.add("swipe-anim");
            swipeGhost.style.transform = `translateX(${ghostFinal}px)`;
          }
          _swipeVisualEnd(exitTo);

          setTimeout(() => {
            container.classList.remove("swipe-anim");
            _cleanGhost();
            container.style.transform = "";
            if (direction < 0) {
              appState.viewMode === "cards" ? changeDay(1) : changeMonth(1);
            } else {
              appState.viewMode === "cards" ? changeDay(-1) : changeMonth(-1);
            }
            swipeAnimating = false;
          }, 290);
        }

        swipeWrapper.addEventListener(
          "touchend",
          (e) => {
            if (!isSwiping || grafikonModal.classList.contains("active"))
              return;
            const diffX = e.changedTouches[0].clientX - touchStartX;
            isSwiping = false;

            if (diffX < -SWIPE_THRESHOLD) {
              finishSwipe(-1);
            } else if (diffX > SWIPE_THRESHOLD) {
              finishSwipe(1);
            } else {
              _vratSwipeSpat();
            }
          },
          { passive: true },
        );

        // Vráti kartu na pôvodné miesto (zrušený / nedotiahnutý swipe, prerušený dotyk)
        function _vratSwipeSpat() {
          container.classList.add("swipe-anim");
          container.style.transform = "";
          if (swipeGhost) {
            const w = swipeWrapper.offsetWidth;
            swipeGhost.classList.add("swipe-anim");
            swipeGhost.style.transform = `translateX(${swipeDir < 0 ? w : -w}px)`;
            swipeGhost.style.opacity = "0.55";
          }
          _swipeVisualCancel();
          setTimeout(() => {
            container.classList.remove("swipe-anim");
            container.style.transform = "";
            _cleanGhost();
          }, 290);
        }
        swipeWrapper.addEventListener("touchcancel", () => {
          if (swipeAnimating) return;
          isSwiping = false;
          _vratSwipeSpat();
        }, { passive: true });

        function changeDay(offset) {
          const d = new Date(appState.selectedDate);
          d.setDate(d.getDate() + offset);
          appState.selectedDate = d;
          render();
        }

        function changeMonth(offset) {
          // Najprv mesiac, až potom deň (31. + 1 mesiac nesmie preskočiť o mesiac ďalej: 31.10. → 30.11.)
          const src = appState.selectedDate;
          const cielMesiac = new Date(src.getFullYear(), src.getMonth() + offset, 1);
          const max = new Date(cielMesiac.getFullYear(), cielMesiac.getMonth() + 1, 0).getDate();
          cielMesiac.setDate(Math.min(src.getDate(), max));
          appState.selectedDate = cielMesiac;
          render();
        }


        A._jeAktualnyMesiac = _jeAktualnyMesiac;
})();
