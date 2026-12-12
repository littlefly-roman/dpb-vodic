/* =============================================================
   app/navigacia.js — Spodná navigácia, skoky z notifikácií, prechod cez polnoc a prepínač zoznam/karty.
   Vznikol rozdelením js/app/hlavna.js (Fáza 2); správanie je rovnaké.
   Závislosti: app/stav.js (appState, prvky stránky). Funkcie z iných
   modulov sa volajú cez window.DpbApp až pri použití, takže na poradí
   načítania modulov nezáleží (okrem stav.js, ktorý ide prvý).
============================================================= */
(() => {
        const A = window.DpbApp;
        const { formatDateKey } = window.DpbCas;
        const { appState, btnList, btnToday, dpbToggle, servicesView, employerView, showToast } = A;
        const render = (...a) => A.render(...a); // z iného modulu, hľadá sa až pri volaní

        /* ==========================
   BOTTOM NAV
========================== */

        function otvorBurzuPreDen(dateKey) {
          setActiveNav("burza");
          servicesView.classList.add("hidden");
          employerView.classList.add("hidden");
          document.getElementById("burzaView").classList.remove("hidden");
          Burza.init(dateKey);
        }

        // skok z notifikácie: {den:"YYYY-MM-DD"} = karta dňa, {burza:"YYYY-MM-DD"|true} = Burza
        window.DpbIdiNa = function (cil) {
          if (!cil) return;
          if (cil.burza) { otvorBurzuPreDen(cil.burza === true ? undefined : cil.burza); return; }
          if (cil.den) {
            var p = cil.den.split("-").map(Number);
            appState.selectedDate = new Date(p[0], p[1] - 1, p[2]);
            appState.viewMode = "cards";
            setActiveNav("today");
            document.getElementById("burzaView").classList.add("hidden");
            employerView.classList.add("hidden");
            servicesView.classList.remove("hidden");
            dpbToggle.classList.remove("active-view");
            appState.mainView = "services";
            render();
          }
        };

        function setActiveNav(id) {
          // Cestovné poriadky sú „obrazovka“ nad obsahom: iná záložka ich zatvorí
          var cpm = document.getElementById("cpModal");
          if (id !== "prehlad" && cpm && cpm.classList.contains("active")) {
            var cpc = document.getElementById("cpClose");
            if (cpc) cpc.click(); else cpm.classList.remove("active");
          }
          // VS je režim hlavnej obrazovky; Poriadky (okno nad obsahom) ho nemenia
          if (id !== "prehlad") {
            appState.vs = id === "vs";
            servicesView.classList.toggle("vs-rezim", appState.vs);
          }
          var pv = document.getElementById("profilView");
          // Poriadky ("prehlad") sú okno nad obsahom: obrazovka pod nimi ostáva, aby späť vedelo vrátiť predošlú
          if (pv && id !== "profil" && id !== "prehlad") pv.classList.add("hidden");
          var nvw = document.getElementById("nastaveniaView");
          if (nvw && id !== "nastavenia" && id !== "prehlad") nvw.classList.add("hidden");
          var hv = document.getElementById("hladatView");
          if (hv && id !== "hladat" && id !== "prehlad") hv.classList.add("hidden");
          document
            .querySelectorAll(".bottom-nav button")
            .forEach((btn) =>
              btn.classList.toggle("active", btn.dataset.nav === id),
            );
        }

        btnToday.addEventListener("click", () => {
          appState.selectedDate = new Date();
          appState.viewMode = "cards";
          setActiveNav("today");
          document.getElementById("burzaView").classList.add("hidden");
          employerView.classList.add("hidden");
          servicesView.classList.remove("hidden");
          dpbToggle.classList.remove("active-view");
          appState.mainView = "services";
          render();
        });

        // Po polnoci (appka ostala otvorená/v pozadí): ak bol zobrazený „dnešok“, posuň sa na nový dnešný deň
        var _denKluc = formatDateKey(new Date());
        function poPolnoci() {
          var nk = formatDateKey(new Date());
          if (nk === _denKluc) return;
          var bolDnes = formatDateKey(appState.selectedDate) === _denKluc;
          _denKluc = nk;
          if (bolDnes) {
            appState.selectedDate = new Date();
            if (appState.mainView === "services") render();
          }
        }
        document.addEventListener("dpb-druha-praca", function () { if (appState.currentDriver && appState.mainView === "services") render(); });
        document.addEventListener("visibilitychange", function () { if (!document.hidden) poPolnoci(); });
        window.addEventListener("pageshow", poPolnoci);
        window.addEventListener("focus", poPolnoci);
        setInterval(poPolnoci, 60000);

        document
          .querySelectorAll(".bottom-nav button:not(#btnToday)")
          .forEach((btn) => {
            btn.addEventListener("click", () => {
              setActiveNav(btn.dataset.nav);
              if (btn.dataset.nav === "burza") {
                servicesView.classList.add("hidden");
                employerView.classList.add("hidden");
                document.getElementById("burzaView").classList.remove("hidden");
                Burza.init();
              } else {
                if (btn.dataset.nav !== "prehlad") document.getElementById("burzaView").classList.add("hidden");
                if (btn.dataset.nav === "prehlad") {
                  document.getElementById("cpModal").classList.add("active");
                  if (window._zastavkyDomov) window._zastavkyDomov();
                  setTimeout(function () {
                    var el = document.getElementById("cpStanicaInput");
                    if (el) el.focus();
                  }, 100);
                } else if (btn.dataset.nav === "vs") {
                  employerView.classList.add("hidden");
                  servicesView.classList.remove("hidden");
                  appState.viewMode = "cards";
                  appState.mainView = "services";
                  render();
                } else if (btn.dataset.nav === "hladat" && window.Hladat) {
                  window.Hladat.otvor();
                } else if (btn.dataset.nav === "profil" && window.Profil) {
                  servicesView.classList.add("hidden");
                  employerView.classList.add("hidden");
                  window.Profil.otvor();
                } else if (btn.dataset.nav === "nastavenia" && window.Profil) {
                  servicesView.classList.add("hidden");
                  employerView.classList.add("hidden");
                  window.Profil.otvorNastavenia();
                } else
                  showToast(
                    `${btn.querySelector(".nav-label").textContent} – pripravujeme…`,
                  );
              }
            });
          });

        // Ikona prepínača ukazuje, NA ČO sa prepne: v kartách = zoznam, v zozname = karta
        const IKONA_ZOZNAM =
          '<line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /><line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" />';
        const IKONA_KARTA = '<rect x="3" y="4" width="18" height="16" rx="2" /><line x1="3" y1="10" x2="21" y2="10" />';
        function ikonaPrepnutia(mode) {
          const sv = btnList.querySelector("svg");
          if (sv) sv.innerHTML = mode === "list" ? IKONA_KARTA : IKONA_ZOZNAM;
          btnList.setAttribute("aria-label", mode === "list" ? "Zobraziť karty" : "Zobraziť zoznam");
        }
        window._ikonaPrepnutia = ikonaPrepnutia;
        btnList.addEventListener("click", () => {
          appState.viewMode = appState.viewMode === "cards" ? "list" : "cards";
          ikonaPrepnutia(appState.viewMode);
          render();
        });


        A.otvorBurzuPreDen = otvorBurzuPreDen;
})();
