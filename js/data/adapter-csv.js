
      (function () {
        "use strict";

        window._loadCSV = function (f) {
          if (!f) return;
          var lbl = document.getElementById("_csvLbl");
          if (lbl) lbl.textContent = "...";
          var fr = new FileReader();
          fr.onload = function (e) {
            try {
              var raw = window._csv2raw(e.target.result);
              if (window.DPBData && window.DPBData._replaceRAW) {
                window.DPBData._replaceRAW(raw.drivers, raw.models, raw.trakcie, raw);
                if (lbl) {
                  lbl.textContent = "\u2713 " + f.name.slice(0, 15);
                  lbl.style.background = "rgba(80,220,80,.25)";
                }
              }
            } catch (ex) {
              alert("CSV chyba: " + ex.message);
              if (lbl) lbl.textContent = "CSV";
            }
          };
          fr.readAsText(f, "windows-1252");
        };

        window._csv2raw = function (txt) {
          function parseLine(l) {
            var r = [],
              c = "",
              q = false;
            for (var i = 0; i < l.length; i++) {
              var ch = l[i];
              if (ch === '"') q = !q;
              else if (ch === ";" && !q) {
                r.push(c.trim());
                c = "";
              } else c += ch;
            }
            r.push(c.trim());
            return r;
          }
          var gt = window.DpbOsVodica.pomocne.gt;
          var toMin = window.DpbPomocne.toMin;

          function cleanName(j, p) {
            return window.DpbOsVodica.pomocne.cleanName(j, p);
          }

          var cleanKurz = window.DpbOsVodica.pomocne.cleanKurz;
          var normKurz = window.DpbOsVodica.pomocne.normKurz;
          function isPoh(lk) {
            return /pohotovos/i.test(lk);
          }
          function is944(lk) {
            return /^944\//.test(cleanKurz(lk));
          }
          var TRKR = {
            "denn\u00e1KR": 1,
            "no\u010dn\u00e1KR": 1,
            "denn\u00e1TR": 1,
            "no\u010dn\u00e1TR": 1,
          };
          function vzorFor(lk, stan) {
            var c = cleanKurz(lk);
            if (TRKR[c]) return "TRKR";
            if (isPoh(lk)) return "POHOTOVOS\u0164";
            if (is944(lk)) return "944";
            if (/strieda/i.test(stan || "")) return "STRIEDAC";
            return "SLUZBA";
          }

          var lines = txt.split(/\r?\n/);
          var hdrs = parseLine(lines[0]).map(function (h) {
            return h.replace(/"/g, "").trim();
          });
          var rows = [];
          for (var i = 1; i < lines.length; i++) {
            if (!lines[i].trim()) continue;
            var vals = parseLine(lines[i]),
              row = {};
            hdrs.forEach(function (h, hi) {
              row[h] = (vals[hi] || "").replace(/"/g, "").trim();
            });
            rows.push(row);
          }

          // Čistenie riadkov (najnovšie verzie, zastarané pozostatky) – js/data/cisti-riadky.js
          rows = window.DpbCistiRiadky.cisti(rows);

          // pracovný pomer vodiča trvá v daný deň (bez údajov v exporte = áno); bez dňa = dnes
          window.DpbPPVDen = function (cid, den) {
            var a = (window.DpbPPInfo || {})[cid];
            if (!a || !a.length) return null;
            if (!den) { var n = new Date(); den = n.getFullYear() + "-" + String(n.getMonth() + 1).padStart(2, "0") + "-" + String(n.getDate()).padStart(2, "0"); }
            var pov = window.DpbPovoleneStrediska;
            if (pov && window.DpbOpravnenieA && window.DpbOpravnenieA[cid] === false) return false; // bez oprávnenia na električku (fiktívni vodiči)
            return a.filter(function (x) { return !/d[uů]ch/i.test(x.typ) && (!x.od || den >= x.od) && (!x.do || den <= x.do) && (!pov || !x.str || pov.indexOf(x.str) >= 0); })[0] || false;
          };
          // strediská, na ktorých sa vodiči ponúkajú (zatiaľ električky 5 a 6); pri ostrej verzii pre všetky strediská: null
          window.DpbPovoleneStrediska = window.DpbPovoleneStrediska === undefined ? ["5", "6"] : window.DpbPovoleneStrediska;
          window.DpbAktivnyPP = function (cid, den) { return window.DpbPPVDen(cid, den) !== false; };
          var names = {};
          rows.forEach(function (r) {
            var cid = r.RIDIC_CISLO;
            if (cid && !names[cid]) {
              var n = cleanName(r.RIDIC_JMENO || "", r.RIDIC_PRIJMENI || "");
              if (n && n !== "1 A") names[cid] = n;
              // priezvisko zvlášť (výpravca zoraďuje a zobrazuje „Priezvisko Meno“)
              var pz = cleanName("", r.RIDIC_PRIJMENI || ""), jm = cleanName(r.RIDIC_JMENO || "", "");
              if (pz) { window.DpbMenaDvojica = window.DpbMenaDvojica || {}; if (!window.DpbMenaDvojica[cid]) window.DpbMenaDvojica[cid] = { priezvisko: pz, meno: jm }; }
            }
            // stredisko a pracovný pomer vodiča (pre PRAVA.csv), ak ich export obsahuje
            if (cid) {
              window.DpbStredisko = window.DpbStredisko || {};
              window.DpbPracPomer = window.DpbPracPomer || {};
              if (r.RIDIC_STREDISKO) window.DpbStredisko[cid] = String(r.RIDIC_STREDISKO).trim();
              if (r.RIDIC_PP) window.DpbPracPomer[cid] = String(r.RIDIC_PP).trim();
              // druh pomeru (S_PRACPOM.TYPPRACPOMERUTX: HPP/KPČ…) a trvanie pomeru (ZACATEKPP, KONECPP) – ak ich export obsahuje
              window.DpbPPInfo = window.DpbPPInfo || {};
              if (r.RIDIC_TYPPP || r.RIDIC_PPOD || r.RIDIC_PPDO || r.RIDIC_STREDISKO) {
                var lst = window.DpbPPInfo[cid] = window.DpbPPInfo[cid] || [], ppk = String(r.RIDIC_PP || "").trim();
                if (!lst.some(function (x) { return x.pp === ppk; })) lst.push({ pp: ppk, typ: String(r.RIDIC_TYPPP || "").trim(), od: String(r.RIDIC_PPOD || "").substring(0, 10), "do": String(r.RIDIC_PPDO || "").substring(0, 10), str: String(r.RIDIC_STREDISKO || "").trim() });
              }
              if (r.RIDIC_OPRAV) { window.DpbOpravnenieA = window.DpbOpravnenieA || {}; window.DpbOpravnenieA[cid] = r.RIDIC_OPRAV === "A"; }
              // týždenný úväzok v hodinách (S_PRACPOM.UKALEND); platí hodnota z najnovšieho dňa; bez neho sa berie 37,5
              window.DpbUvazok = window.DpbUvazok || {}; window.DpbUvazokDen = window.DpbUvazokDen || {};
              var uv = parseFloat(String(r.UVAZOK || "").replace(",", ".")), dd = String(r.DATUM || "").substring(0, 10);
              if (uv > 0 && uv <= 40 && (!window.DpbUvazokDen[cid] || dd >= window.DpbUvazokDen[cid])) { window.DpbUvazok[cid] = uv; window.DpbUvazokDen[cid] = dd; }
            }
          });

          var byDate = {};
          rows.forEach(function (r) {
            // riadok „voľno“ (druh 9) nie je služba: nesmie byť ani predchodcom, ani nasledovníkom, ani striedačom
            if ((r.DRUH_SLUZBY || "").trim() === "9" && (r.ZOBRAZIT || "").trim() === "N") return;
            var d = (r.DATUM || "").substring(0, 10);
            if (!byDate[d]) byDate[d] = [];
            byDate[d].push(r);
          });

          function getZacvik(r) {
            var res = [],
              seen = {},
              om = gt(r.SKUTNASTUP || ""),
              dm = gt(r.SKUTKONEC || "");
            for (var i = 1; i <= 3; i++) {
              var rid = (r["ZACVIK" + i] || "").trim();
              if (!rid || seen[rid]) continue;
              seen[rid] = 1;
              res.push({
                rid: rid,
                meno: names[rid] || rid,
                od: gt(r["ZAC" + i + "OD"] || "") || om,
                do: gt(r["ZAC" + i + "DO"] || "") || dm,
              });
            }
            return res;
          }
          // Predchodca a nasledovník: js/data/karta-z-useku.js (index prítomných úsekov podľa dňa)
          var dnaIdx = null;
          function getPredNasl(r) {
            if (!dnaIdx) dnaIdx = window.DpbKartaZUseku.indexDna(byDate, window.DpbOsVodica.usek);
            return window.DpbKartaZUseku.predNasl(window.DpbOsVodica.usek(r), dnaIdx, names);
          }
          function getPredNaslVypravca(r) {
            if (!dnaIdx) dnaIdx = window.DpbKartaZUseku.indexDna(byDate, window.DpbOsVodica.usek);
            return window.DpbKartaZUseku.predNaslVypravca(window.DpbOsVodica.usek(r), dnaIdx, names);
          }

          // Karta neprítomnosti; pri Reklamácii (kód 50) aj hodiny a počty zo S_TREKLAMACE (minúty výkonu, z toho nočné, počet príplatkov za delenú)
          function nepKarta(r, u) {
            var kn = window.DpbKartaZUseku.nepritomnost(u);
            var rv = parseInt(r.REKL_VYKON, 10) || 0, rn = parseInt(r.REKL_NOC, 10) || 0, rd = parseInt(r.REKL_DELENA, 10) || 0;
            if (rv || rn || rd) kn.rekl = { vykon: rv, noc: rn, delena: rd };
            return kn;
          }

          function makeKarta(r, dateRows) {
            var u = window.DpbOsVodica.usek(r);
            if ((r.STAVTURNUSU || "0") !== "0") {
              return nepKarta(r, u);
            }
            var vzor = vzorFor(r.LINKAKURZ || "", r.STANSMERVYJEZD || "");
            if (vzor === "SLUZBA") vzor = "SLU\u017dBA";
            if (vzor === "STRIEDAC") vzor = "STRIEDAČ";
            var pn = vzor === "TRKR" ? getPredNaslVypravca(r) : getPredNasl(r);
            // Základ karty (SLUŽBA, POHOTOVOSŤ, TRKR, STRIEDAČ) z osi: karta-z-useku.js
            var k = window.DpbKartaZUseku.kartaZaklad(u, vzor, pn);
            if (vzor === "STRIEDAČ") return k;
            var zac = getZacvik(r);
            if (zac.length) {
              k.zacvik = zac;
              // Rola v zácviku: kto je v stĺpcoch ZACVIK1-3, je zácvikový vodič (zacvičovaný);
              // ostatní vodiči toho istého riadku výpravenky ho vedú.
              var vlastne = (r.RIDIC_CISLO || "").trim();
              var cudzi = zac.filter(function (z) {
                return z.rid !== vlastne;
              });
              if (cudzi.length) {
                k.zacvikVedie = cudzi.map(function (z) {
                  return { rid: z.rid, meno: z.meno };
                });
              } else {
                var zRid = {};
                zac.forEach(function (z) {
                  zRid[z.rid] = 1;
                });
                var kto = null;
                dateRows.forEach(function (x) {
                  var xr = (x.RIDIC_CISLO || "").trim();
                  if (
                    kto ||
                    !xr ||
                    xr === vlastne ||
                    zRid[xr] ||
                    x.STAVTURNUSU !== "0" ||
                    x.CISLO_VYPRAVENKY !== r.CISLO_VYPRAVENKY ||
                    x.RADEK !== r.RADEK
                  )
                    return;
                  kto = { rid: xr, meno: names[xr] || xr };
                });
                if (kto) k.zacvikSkym = kto;
              }
            }
            if (vzor === "POHOTOVOSŤ") k.segmenty = [];
            return k;
          }

          // Reťaze 944 a hradenia: logika je v js/data/karta-z-useku.js (zasuvka944)
          function build944(active, dateRows) {
            var res = window.DpbKartaZUseku.zasuvka944(
              active.map(window.DpbOsVodica.usek),
              function (row) {
                return getPredNasl(row, dateRows);
              },
              normKurz,
            );
            return {
              karty: res.karty,
              remaining: res.zostatok.map(function (u) {
                return u.zdroj;
              }),
            };
          }

          // Zlúčenie pohotovostí a vnorenie úsekov do pohotovosti: js/data/karta-z-useku.js
          function mergePoh(karty) {
            return window.DpbKartaZUseku.zlucPohotovosti(karty);
          }
          function nestInPoh(karty, activeRows) {
            return window.DpbKartaZUseku.vnorDoPohotovosti(
              karty,
              activeRows
                .filter(function (r) {
                  return isPoh(normKurz(r.LINKAKURZ || "", parseInt(r.TRIDENI) || 1));
                })
                .map(window.DpbOsVodica.usek),
            );
          }

          var driverRows = {}, volnoDniOut = {}, maVolno = false;
          var _dn = new Date();
          var dnesK = window.DpbPomocne.kluc(_dn);
          rows.forEach(function (r) {
            var rid = (r.RIDIC_CISLO || "").trim();
            if (!rid) return;
            var d = (r.DATUM || "").substring(0, 10);
            if (!d) return;
            // Skrytý riadok „voľno“ z balíka (druh 9): vodič má v ten deň naozaj voľno, karta sa z neho netvorí
            if ((r.DRUH_SLUZBY || "").trim() === "9" && (r.ZOBRAZIT || "").trim() === "N") {
              // 2 = voľno len z plánu (S_, deň ešte len prichádza), 1 = voľno z dispečingu
              (volnoDniOut[rid] = volnoDniOut[rid] || {})[d] = ((r.ZDROJ || "").trim() === "S" && d > dnesK) ? 2 : 1;
              maVolno = true;
              return;
            }
            if (!driverRows[rid]) driverRows[rid] = {};
            if (!driverRows[rid][d]) driverRows[rid][d] = [];
            driverRows[rid][d].push(r);
          });

          var driversOut = {},
            modelsOut = {};
          Object.keys(driverRows)
            .sort()
            .forEach(function (rid) {
              Object.values(driverRows[rid]).forEach(function (dr) {
                if (!driversOut[rid] && dr[0]) {
                  var n = cleanName(
                    dr[0].RIDIC_JMENO || "",
                    dr[0].RIDIC_PRIJMENI || "",
                  );
                  if (n && n !== "1 A") driversOut[rid] = n;
                }
              });
              var days = [];
              Object.keys(driverRows[rid])
                .sort()
                .forEach(function (date) {
                  var myRows = driverRows[rid][date],
                    dateRows = byDate[date] || [];
                  var active = myRows.filter(function (r) {
                    return r.STAVTURNUSU === "0";
                  });
                  var absent = myRows.filter(function (r) {
                    return r.STAVTURNUSU !== "0";
                  });
                  var karty = [];
                  if (
                    active.some(function (r) {
                      return is944(r.LINKAKURZ || "");
                    })
                  ) {
                    var res = build944(active, dateRows);
                    karty = karty.concat(res.karty);
                    active = res.remaining;
                  }
                  var seen = {}, delGr = {};
                  active.forEach(function (r) {
                    var key =
                      (r.LINKAKURZ || "") +
                      "|" +
                      (r.TRIDENI || "") +
                      "|" +
                      gt(r.SKUTNASTUP || "");
                    if (seen[key]) return;
                    seen[key] = 1;
                    var kk = makeKarta(r, dateRows);
                    if ((r.DRUH_SLUZBY || "").trim() === "3") {
                      var tk = (r.CISLOTURNUSU || "") + "|" + (r.RADEK || "");
                      (delGr[tk] = delGr[tk] || []).push(kk);
                    }
                    karty.push(kk);
                  });
                  // delená služba: turnus druhu 3 rozdelený na dve časti v jeden deň
                  Object.keys(delGr).forEach(function (tk) {
                    if (delGr[tk].length > 1)
                      delGr[tk].forEach(function (kk) {
                        kk.delena = true;
                      });
                  });
                  karty = mergePoh(karty);
                  karty = nestInPoh(karty, active);
                  absent.forEach(function (r) {
                    karty.push(nepKarta(r, window.DpbOsVodica.usek(r)));
                  });
                  if (karty.length) days.push({ datum: date, karty: karty });
                });
              if (days.length) modelsOut[rid] = days;
            });

          // --- Prestávky z DPB_STATIC.str (logika v karta-z-useku.js) ---
          if (window.DPB_STATIC && window.DPB_STATIC.str) {
            window.DpbKartaZUseku.pridajPrestavky(
              modelsOut,
              driversOut,
              window.DPB_STATIC.str,
              function (date) {
                return window.Calendar ? window.Calendar.getDayType(date) : 1;
              },
              toMin,
            );
          }
          // --- end prestávka resolution ---

          // Domovská trakcia vodiča: osobné číslo patrí jednej trakcii, berie sa TYPDOPRAVY
          // z jeho riadkov (pri zmesi vyhráva najčastejší kód).
          var trakcieOut = {};
          var _poc = {};
          rows.forEach(function (r) {
            var rid = (r.RIDIC_CISLO || "").trim();
            var t = (r.TYPDOPRAVY || "").trim();
            if (!rid || !t) return;
            _poc[rid] = _poc[rid] || {};
            _poc[rid][t] = (_poc[rid][t] || 0) + 1;
          });
          Object.keys(_poc).forEach(function (rid) {
            trakcieOut[rid] = Object.keys(_poc[rid]).sort(function (a, b) {
              return _poc[rid][b] - _poc[rid][a];
            })[0];
          });

          // Voľné služby pre Burzu (js/data/volne-sluzby.js) a dni, ktoré export pokrýva
          var dniExportu = {};
          rows.forEach(function (r) {
            var d = (r.DATUM || "").substring(0, 10);
            if (d) dniExportu[d] = 1;
          });
          return {
            drivers: driversOut,
            models: modelsOut,
            trakcie: trakcieOut,
            volne: window.DpbVolneSluzby ? window.DpbVolneSluzby.najdi(rows) : [],
            volneDni: Object.keys(dniExportu),
            volnoDni: volnoDniOut,
            maVolno: maVolno,
          };
        };
      })();
    