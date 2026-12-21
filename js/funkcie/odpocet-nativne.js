/* Upozornenia odpočtu v Android obale (Capacitor): lokálne notifikácie so zvukmi odpočtu, aby zazneli aj pri
   zamknutej obrazovke a minimalizovanej appke. V prehliadači (PWA) táto časť ticho neexistuje – appka ďalej
   pípa sama. Zvuky (res/raw/odpocet_<krok>.wav) sú rovnaké ako tie, čo appka generuje v odpocet.js. */
(function () {
  "use strict";
  // VYPNUTE: natívne (telefónové) upozornenia sú zatiaľ vypnuté, lebo Android ich pri šetrení batérie oneskoruje.
  // Appka pípa len sama, keď je spustená a zobrazená. Kód ostáva pripravený na neskôr (stačí prepnúť na false).
  var VYPNUTE = true;
  var ID0 = 1000000;               // naše notifikácie majú id od tejto hodnoty
  var KROKY = [180, 120, 90, 60, 30, 0];
  var rad = Promise.resolve();     // volania idú po jednom (bez preteky pri rýchlych zmenách plánu)

  function ln() {
    var C = window.Capacitor;
    try { if (!C || !C.isNativePlatform || !C.isNativePlatform()) return null; } catch (e) { return null; }
    return (C.Plugins && C.Plugins.LocalNotifications) || null;
  }
  function fmt(s) { var m = Math.floor(s / 60), r = s % 60; return m + ":" + (r < 10 ? "0" : "") + r; }
  function idPre(depSek, st) { return ID0 + Math.round(depSek) * 10 + Math.max(0, KROKY.indexOf(st)); }
  function kanal(p, st) {
    var id = "odpocet_" + st;
    return p.createChannel({
      id: id, name: st > 0 ? "Odpočet – " + fmt(st) + " pred odchodom" : "Odpočet – odchod",
      description: "Zvukové upozornenie pred odchodom", importance: 5, visibility: 1,
      sound: "odpocet_" + st + ".wav", vibration: true
    }).then(function () { return id; });
  }

  /* polozky: [{ dep: sekundy dňa, cas: "HH:MM", nazov, kroky: [180,120,...] }] – naplánuje všetko od nuly */
  function synchronizuj(polozky, zvuk) {
    var p = ln(); if (!p) return;
    rad = rad.then(async function () {
      try {
        var pend = await p.getPending();
        var stare = (pend.notifications || []).filter(function (n) { return n.id >= ID0; }).map(function (n) { return { id: n.id }; });
        if (stare.length) await p.cancel({ notifications: stare });
        if (VYPNUTE || !zvuk || !polozky.length) return;
        var pr = await p.checkPermissions();
        if (pr.display !== "granted") pr = await p.requestPermissions();
        if (pr.display !== "granted") return;
        var d0 = new Date(); d0.setHours(0, 0, 0, 0);
        var zoz = [], teraz = Date.now();
        for (var i = 0; i < polozky.length; i++) {
          var it = polozky[i];
          for (var j = 0; j < it.kroky.length; j++) {
            var st = it.kroky[j], kdy = d0.getTime() + (it.dep - st) * 1000;
            if (kdy <= teraz + 1000) continue;
            var ch = await kanal(p, st);
            zoz.push({
              id: idPre(it.dep, st), channelId: ch, sound: "odpocet_" + st + ".wav",
              title: it.nazov || "Odchod",
              body: st > 0 ? "Odchod o " + fmt(st) + " (" + it.cas + ")" : "Odchod " + it.cas + " – teraz",
              schedule: { at: new Date(kdy), allowWhileIdle: true }
            });
          }
        }
        if (zoz.length) await p.schedule({ notifications: zoz });
      } catch (e) { try { console.warn("Upozornenia (natívne):", e && e.message); } catch (x) {} }
    });
  }
  /* appka je na očiach a pípne sama – natívne upozornenie tohto kroku sa zruší, aby nezaznelo dvakrát */
  function potlac(depSek, st) {
    var p = ln(); if (!p || VYPNUTE) return;
    rad = rad.then(function () { return p.cancel({ notifications: [{ id: idPre(depSek, st) }] }); }).catch(function () {});
  }

  // pri štarte zruší už naplánované natívne upozornenia z predošlých verzií
  if (VYPNUTE && ln()) setTimeout(function () { synchronizuj([], false); }, 2000);

  window.DpbNatUpozornenia = { dostupne: function () { return !!ln(); }, synchronizuj: synchronizuj, potlac: potlac, _idPre: idPre };
})();
