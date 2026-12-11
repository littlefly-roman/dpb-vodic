#!/usr/bin/env python3
"""Z dispečerských PDF (Di_E_<PD|SN|PDL>_<yyyymmdd>.pdf) spraví js/data/kolaje_cp.js (koľaje pri príjazde na konečnú).
Použitie: python3 -I tools/cp-parser/build_kolaje.py <priečinok s Di_E_*.pdf>
Dátum a režim berie z názvu súboru. Existujúce dátumy v kolaje_cp.js ostanú, ten istý dátum sa prepíše.
Končí chybou, ak parser niečomu nerozumie (nič sa nehádže)."""
import sys, re, json, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import kolaje as K

LINKA = {'Hlavná stanica': '1', 'Nám. Ľ. Štúra': '1', 'Komisárky': '3', 'Južné mesto': '3',
         'Pri kríži': '4', 'Zlaté piesky': '4', 'Stn. Nové Mesto': '4', 'Kútiky': '9', 'Astronomická': '9'}
KOD = {'vnútorná koľaj': 'i', 'vonkajšia koľaj': 'o'}
def kod(t):
    if t in KOD: return KOD[t]
    m = re.fullmatch(r'koľaj č\.(\d+)', t)
    if m: return m.group(1)
    raise SystemExit('Neznámy text koľaje: ' + repr(t))

def main(src):
    src = pathlib.Path(src); data = {}; datum = None; chyby = []
    for f in sorted(src.rglob('Di_E_*.pdf')):
        m = re.fullmatch(r'Di_E_(PD|SN|PDL)_(\d{8})\.pdf', f.name)
        if not m: continue
        rez, d = m.groups(); datum = datum or d
        if d != datum: raise SystemExit('Rôzne dátumy v súboroch: %s a %s' % (datum, d))
        for b in K.D.subor(f):
            v = K.vyhodnot(b)
            for e in v.get('chyby', []): chyby.append((f.name, e))
            for o in v['odchody']:
                if not o['koľaj']: continue
                if o['do'] not in LINKA: raise SystemExit('Neznáma konečná: ' + o['do'])
                (data.setdefault(rez, {}).setdefault(LINKA[o['do']], {}).setdefault(o['do'], {})
                     .setdefault(str(o['poradie']), []).append([o['čas'], kod(o['koľaj'])]))
    if chyby: raise SystemExit('Parser nerozumie:\n' + '\n'.join(map(str, chyby)))
    if not datum: raise SystemExit('V priečinku nie sú súbory Di_E_*.pdf')
    out = pathlib.Path(__file__).resolve().parents[2] / 'js' / 'data' / 'kolaje_cp.js'
    vsetko = {}
    if out.exists():
        mm = re.search(r'=\s*(\{.*\});\s*$', out.read_text(encoding='utf8'), re.S)
        if mm: vsetko = json.loads(mm.group(1))
    vsetko[datum] = data
    out.write_text('// Koľaje pri príjazde na konečnú z dispečerských PDF (tools/cp-parser/build_kolaje.py). Nemeniť ručne.\n'
                   '// dátum platnosti → režim (PD/SN/PDL) → linka → konečná → poradie → [[čas odchodu, koľaj]]; koľaj: i = vnútorná, o = vonkajšia, číslo = koľaj č.\n'
                   'window.KOLAJE_CP = ' + json.dumps(vsetko, ensure_ascii=False, separators=(',', ':'), sort_keys=True) + ';\n', encoding='utf8')
    n = sum(len(v) for r in data.values() for l in r.values() for t in l.values() for v in t.values())
    print('Hotovo: %s, %d odchodov s koľajou → %s' % (datum, n, out))
main(sys.argv[1])
