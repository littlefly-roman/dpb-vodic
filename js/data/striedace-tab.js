// Tabuľka striedačov a prestávok pre daný deň. Nové dáta (window.STRIEDACE_CP, tools/cp-parser/build_striedace.py)
// platia od dátumu PDF; pre skoršie dni ostáva stará tabuľka DPB_STATIC.str. Nikdy sa nemiešajú.
(function (root) {
  "use strict";
  function kluc(d) { return String(d || "").replace(/-/g, ""); }
  // dateKey = "YYYY-MM-DD" (alebo YYYYMMDD) → { "linka/striedač|typ dňa": [{od, z, k:[…]}] }
  function tab(dateKey) {
    var all = root.STRIEDACE_CP, dk = kluc(dateKey), platne = null;
    if (all && dk) Object.keys(all).forEach(function (k) { if (k <= dk && (!platne || k > platne)) platne = k; });
    if (platne) return all[platne];
    return (root.DPB_STATIC && root.DPB_STATIC.str) || {};
  }
  root.DpbStriedace = { tab: tab };
})(typeof window !== "undefined" ? window : globalThis);
