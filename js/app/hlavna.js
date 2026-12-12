/* =============================================================
   app/hlavna.js — zloženie aplikácie
   Pôvodný 1 800-riadkový súbor je od Fázy 2 rozdelený na moduly v js/app/
   (stav, burza-most, zamestnavatel, karty, zoznam, swipe, kalendar-panel,
   grafikon-modal, navigacia). Tento súbor len sprístupní vnútorné funkcie
   cez window._… tak ako predtým; používajú ich ďalšie skripty.
   Musí sa načítať ako posledný z modulov app/ (pred render-hook.js).
============================================================= */
(() => {
        const A = window.DpbApp;
        const { loadText, loadJR, doplnSM, popisSpoja, skolskaLinka, cielSkolskehoSpoja, jeSluzobna, jeDp, extractObeh, parseSpoje, parseKV, parseSM } =
          window.GrafikonParsery;
        const { appState, grafikonModal, grafikonContent, grafikonLeft, grafikonRight, grafikonLive, showToast } = A;
        const { render, closeAllGlobal, openGrafikon } = A;

        // DPB: expose internals
        window.appState = appState;
        window._render = render;
        window._closeAllGlobal = closeAllGlobal;
        window._openGrafikon = openGrafikon;
        window._showToast = showToast;
        window._loadText = loadText;
        window._loadJR = loadJR;
        window._doplnSM = doplnSM;
        window._popisSpoja = popisSpoja;
        window._skolskaLinka = skolskaLinka;
        window._jeSluzobna = jeSluzobna;
        window._jeDp = jeDp;
        window._cielSkolskehoSpoja = cielSkolskehoSpoja;
        window._parseSpoje = parseSpoje;
        window._extractObeh = extractObeh;
        window._parseKV = parseKV;
        window._parseSM = parseSM;
        window._grafikonModal = () => grafikonModal;
        window._grafikonContent = () => grafikonContent;
        window._grafikonLeft = () => grafikonLeft;
        window._grafikonRight = () => grafikonRight;
        window._grafikonLive = () => grafikonLive;
        window._appState = () => appState;
        window._dataFolders = () => appState.dataFolders;
})();
