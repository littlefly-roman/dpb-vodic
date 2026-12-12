/* =============================================================
   app/burza-most.js — Prepojenie Burzy s kalendárom vodiča (po schválení rezervácie pridá službu do dňa).
   Vznikol rozdelením js/app/hlavna.js (Fáza 2); správanie je rovnaké.
   Závislosti: app/stav.js (appState, prvky stránky). Funkcie z iných
   modulov sa volajú cez window.DpbApp až pri použití, takže na poradí
   načítania modulov nezáleží (okrem stav.js, ktorý ide prvý).
============================================================= */
(() => {
        const A = window.DpbApp;
        const { appState } = A;
        const render = (...a) => A.render(...a); // z iného modulu, hľadá sa až pri volaní

        /* ==========================
   BURZA BRIDGE
   Prepojenie burzy s kalendárom vodiča
========================== */

        function getBurzaSluzbyPreDen(dateKey) {
          if (typeof Burza === "undefined") return [];
          return Burza.getVolnePreDen(dateKey);
        }

        window.aplikujBurzuDoKalendara = function (rezervacia) {
          // Po schválení rezervácie pridaj službu do kalendára vodiča
          const key = rezervacia.dateKey;
          if (!appState.servicesByDate[key]) appState.servicesByDate[key] = [];
          appState.servicesByDate[key].push({
            line: rezervacia.line,
            linka: /\d+\/\d+/.test(rezervacia.line) ? parseInt(rezervacia.line.split("/")[0]) : "",
            kurz: /\d+\/\d+/.test(rezervacia.line) ? parseInt(rezervacia.line.split("/")[1]) : "",
            vehicle: "—",
            time: rezervacia.cas,
            route: rezervacia.od && rezervacia.kam ? `${rezervacia.od} → ${rezervacia.kam}` : "",
            before: null,
            after: null,
            _zBurzy: true,
          });
          // Prerender ak je tento deň zobrazený
          const sel = appState.selectedDate;
          const selKey =
            window.DpbPomocne.kluc(sel);
          if (selKey === key) render();
        };


        A.getBurzaSluzbyPreDen = getBurzaSluzbyPreDen;
})();
