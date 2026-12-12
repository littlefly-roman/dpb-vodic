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

// Koniec úseku v minútach od polnoci; ak končí „skôr“ než začal (alebo v rovnakej minúte),
// ide o prechod cez polnoc a pripočíta sa 24 hodín. Rovnaké pravidlo „<=“ bolo v export.js na 2 miestach.
function koniecPoPolnoci(odMin, doMin) {
  return doMin <= odMin ? doMin + 1440 : doMin;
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
    dlzkaMin,
  };
})();
