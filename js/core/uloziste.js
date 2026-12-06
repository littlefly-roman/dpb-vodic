/* Lokálne úložisko (IndexedDB) pre výpravcovské funkcie – zatiaľ len v tomto zariadení, nič sa nikam neposiela.
   Rozhranie je malé a nezávislé od IndexedDB, aby sa neskôr dalo vymeniť za server bez zásahu do zvyšku appky:
     DpbUloziste.pridaj(zbierka, záznam) -> Promise      (denník je len na pridávanie, zápis sa nikdy nemení ani nemaže)
     DpbUloziste.zoznam(zbierka)         -> Promise<[]>
     DpbUloziste.vyexportuj()            -> Promise<JSON text>   (núdzový prenos medzi zariadeniami)
     DpbUloziste.importuj(text)          -> Promise<počet nových>  (pridá len záznamy, ktoré ešte nemá – podľa id)
   Zbierky: "burza_dennik". */
(function (root) {
  "use strict";
  var DB = "dpb_vyprava", VERZIA = 2, ZBIERKY = ["burza_dennik", "ziadosti_dennik"];
  var _db = null;
  /* Iný názov databázy (napr. pre skutočné dáta oddelene od vzorových); volať pred prvým zápisom/čítaním. */
  function pouzi(nazov) { if (nazov !== DB) { DB = nazov; _db = null; } }

  function otvor() {
    if (_db) return _db;
    _db = new Promise(function (ok, chyba) {
      var r = root.indexedDB.open(DB, VERZIA);
      r.onupgradeneeded = function () {
        ZBIERKY.forEach(function (z) { if (!r.result.objectStoreNames.contains(z)) r.result.createObjectStore(z, { keyPath: "id" }); });
      };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { _db = null; chyba(r.error); };
    });
    return _db;
  }
  function tx(zbierka, mod, fn) {
    return otvor().then(function (db) {
      return new Promise(function (ok, chyba) {
        var t = db.transaction(zbierka, mod), o = t.objectStore(zbierka), res = fn(o);
        t.oncomplete = function () { ok(res && res.result !== undefined ? res.result : undefined); };
        t.onerror = t.onabort = function () { chyba(t.error); };
      });
    });
  }
  function pridaj(zbierka, zaznam) {
    return tx(zbierka, "readwrite", function (o) { return o.add(zaznam); }); // add: existujúce id sa neprepíše
  }
  function zoznam(zbierka) {
    return tx(zbierka, "readonly", function (o) { return o.getAll(); });
  }
  function vyexportuj() {
    return Promise.all(ZBIERKY.map(function (z) { return zoznam(z); })).then(function (v) {
      var o = { verzia: 1, vytvorene: new Date().toISOString() }; ZBIERKY.forEach(function (z, i) { o[z] = v[i]; });
      return JSON.stringify(o);
    });
  }
  function importuj(text) {
    var o = JSON.parse(text), pocet = 0;
    return ZBIERKY.reduce(function (p, z) {
      return p.then(function () { return zoznam(z); }).then(function (mam) {
        var ids = {}; mam.forEach(function (x) { ids[x.id] = 1; });
        return (o[z] || []).reduce(function (q, x) { return q.then(function () { if (ids[x.id]) return; pocet++; return pridaj(z, x); }); }, Promise.resolve());
      });
    }, Promise.resolve()).then(function () { return pocet; });
  }
  root.DpbUloziste = { pouzi: pouzi, pridaj: pridaj, zoznam: zoznam, vyexportuj: vyexportuj, importuj: importuj, ZBIERKY: ZBIERKY };
})(typeof self !== "undefined" ? self : this);
