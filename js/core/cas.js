/* =============================================================
   core/cas.js — pomocné funkcie pre dátum a čas (čistá logika, bez DOM)
   Načítava sa pred app/hlavna.js, ktorá si ich preberá z window.DpbCas.
============================================================= */
window.DpbCas = (() => {
function formatDateKey(date) {
  return window.DpbPomocne.kluc(date);
}

function formatDisplayDate(date) {
  const den = date.toLocaleDateString("sk-SK", { weekday: "long" });
  const datum = date.toLocaleDateString("sk-SK", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  return (
    `<span class="date-day">${den.charAt(0).toUpperCase() + den.slice(1)}</span>` +
    `<span class="date-date">${datum.replace(/\s+/g, "")}</span>`
  );
}

function formatMonthTitle(date) {
  const s = date.toLocaleDateString("sk-SK", {
    month: "long",
    year: "numeric",
  });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function isToday(date) {
  return formatDateKey(date) === formatDateKey(new Date());
}
function isSameDay(a, b) {
  return formatDateKey(a) === formatDateKey(b);
}

function timeToSeconds(t) {
  if (!t) return 0;
  const p = t.split(":");
  return (
    parseInt(p[0]) * 3600 + parseInt(p[1]) * 60 + parseInt(p[2] || 0)
  );
}

// JEDINÉ miesto pre výpočet „cez polnoc“ (predtým ~40 kópií po súboroch).
// Dve pravidlá, ktoré sa líšia len pri rovnakých časoch:
//  1) koniecPoPolnoci(od, do): úsek od–do; ak do <= od, končí až nasledujúci deň (rovnaký čas = 24 h).
//  2) casPoCase(ref, t):       čas t, ktorý nasleduje po ref; ak t < ref, je už po polnoci (rovnaký čas = 0).
// Parameter den: 1440 (minúty, predvolené), 86400 (sekundy), 86400000 (ms).
function koniecPoPolnoci(od, doo, den = 1440) {
  return doo <= od ? doo + den : doo;
}

function casPoCase(ref, t, den = 1440) {
  return t < ref ? t + den : t;
}

// Odchod v skorých ranných hodinách (do 4:00) pri „teraz“ po 12:00 je už zajtra (sekundy od polnoci).
// Používa odpocet.js aj obratisko.js (predtým dve rovnaké kópie).
function skoreRanoDnes(t, teraz) {
  return t < 4 * 3600 && teraz > 12 * 3600 ? t + 86400 : t;
}

// Dĺžka úseku v minútach aj cez polnoc (22:00–06:00 = 480).
function dlzkaMin(odMin, doMin) {
  return koniecPoPolnoci(odMin, doMin) - odMin;
}

  return {
    formatDateKey,
    formatDisplayDate,
    formatMonthTitle,
    isToday,
    isSameDay,
    timeToSeconds,
    koniecPoPolnoci,
    casPoCase,
    skoreRanoDnes,
    dlzkaMin,
  };
})();
