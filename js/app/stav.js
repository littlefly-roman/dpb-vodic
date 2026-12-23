/* =============================================================
   app/stav.js — spoločný stav aplikácie a odkazy na prvky stránky
   Vznikol rozdelením js/app/hlavna.js (Fáza 2); správanie je rovnaké.
   Načítava sa PRVÝ z modulov app/ a vytvára objekt window.DpbApp,
   cez ktorý si moduly navzájom volajú funkcie.
   Tvar window.appState sa nemení.
============================================================= */
window.DpbApp = {};
(() => {
        const A = window.DpbApp;

/* ==========================
   STATE
========================== */

        const appState = {
          selectedDate: new Date(),
          servicesByDate: {},
          viewMode: "cards",
          mainView: "services",
          grafikonInterval: null,
          dataFolders: [
            "20260216",
            "20260829",
            "20260901",
            "20260904",
            "20260904_corr",
            "20260907",
            "20260915",
            "20260919",
            "20260926",
            "20261003",
            "20261031",
            "20261102",
            "20261116",
            "20261125",
            "20261201",
            "20261202",
            "20261204",
            "20261213",
            "20261223",
          ],
        };

        /* ==========================
   DOM
========================== */

        const container = document.getElementById("servicesContainer");
        const dateHeader = document.getElementById("todayDate");
        const btnList = document.getElementById("btnList");
        const btnToday = document.getElementById("btnToday");
        const calendarPanel = document.getElementById("calendarPanel");
        const grafikonModal = document.getElementById("grafikonModal");
        const grafikonContent = document.getElementById("grafikonContent");
        const grafikonLeft = document.getElementById("grafikonLeft");
        const grafikonRight = document.getElementById("grafikonRight");
        const grafikonLive = document.getElementById("grafikonLive");
        const closeGrafikonBtn = document.getElementById("closeGrafikon");
        const toast = document.getElementById("toast");
        const dpbToggle = document.getElementById("dpbToggle");
        const servicesView = document.getElementById("servicesView");
        const employerView = document.getElementById("employerView");

        /* ==========================
   HELPERS
========================== */

        let toastTimer = null;
        function showToast(msg, duration = 2200) {
          toast.textContent = msg;
          toast.classList.add("show");
          clearTimeout(toastTimer);
          toastTimer = setTimeout(
            () => toast.classList.remove("show"),
            duration,
          );
        }


/* Delená služba s tou istou neprítomnosťou na oboch častiach (napr. Nemoc 6:24–8:50 aj 12:56–19:11) = jedna karta */
function dpbDenJednaNepritomnost(arr) {
  if (!arr || arr.length < 2) return arr;
  const jedna = {}, out = [];
  arr.forEach(function (x) {
    if (!x || x._vzor !== "NEPRÍTOMNOSŤ") { out.push(x); return; }
    const k = (x.line || "") + "|" + ((x._karta && x._karta.kod) || "");
    const f = jedna[k];
    if (!f) { jedna[k] = x; out.push(x); return; }
    const od = (f.time || "").split("–")[0].trim(), dox = (x.time || "").split("–")[1];
    const c = Object.assign({}, f, { _karta: Object.assign({}, f._karta) }); // kópia, aby sa nezmenili dáta pre výkaz
    if (od && dox) c.time = od + " – " + dox.trim();
    if (x._karta && x._karta.do) c._karta.do = x._karta.do;
    out[out.indexOf(f)] = c; jedna[k] = c;
  });
  return out;
}

        A.appState = appState;
        A.container = container;
        A.dateHeader = dateHeader;
        A.btnList = btnList;
        A.btnToday = btnToday;
        A.calendarPanel = calendarPanel;
        A.grafikonModal = grafikonModal;
        A.grafikonContent = grafikonContent;
        A.grafikonLeft = grafikonLeft;
        A.grafikonRight = grafikonRight;
        A.grafikonLive = grafikonLive;
        A.closeGrafikonBtn = closeGrafikonBtn;
        A.dpbToggle = dpbToggle;
        A.servicesView = servicesView;
        A.employerView = employerView;
        A.showToast = showToast;
        A.dpbDenJednaNepritomnost = dpbDenJednaNepritomnost;
})();
