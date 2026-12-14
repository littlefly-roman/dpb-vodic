#!/usr/bin/env python3
"""Z PDF rozpisov striedačov (str_<linka>_<PD|SN|PDL>_<yyyymmdd>.pdf) spraví js/data/striedace_cp.js.
Použitie: python3 -I tools/cp-parser/build_striedace.py <priečinok s str_*.pdf>
Dátum berie z názvu súboru. Existujúce dátumy v striedace_cp.js ostanú, ten istý dátum sa prepíše.
Appka od tohto dátumu používa len tieto dáta (prestávky, karta striedača, itinerár); pre skoršie dni ostáva stará tabuľka.
Formát: dátum → "linka/striedač|typ dňa" → [{od, z, k:[{kurz, prebera, odovzdava}]}]; typ dňa: 1 = PD, 2 a 3 = SN, 4 = PDL.
Končí chybou, ak parser niečomu nerozumie (nič sa nehádže)."""
import sys, re, json, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import striedace as S

TYP = {'PD': [1], 'SN': [2, 3], 'PDL': [4]}
def pad(t): h, m = t.split(':'); return '%02d:%s' % (int(h), m)

def main(src):
    src = pathlib.Path(src); datum = None; tab = {}; n = 0
    for f in sorted(src.rglob('str_*.pdf')):
        m = re.fullmatch(r'str_\d+_(PD|SN|PDL)_(\d{8})\.pdf', f.name)
        if not m: raise SystemExit('Neznámy názov súboru: ' + f.name)
        d = m.group(2); datum = datum or d
        if d != datum: raise SystemExit('Rôzne dátumy v súboroch: %s a %s' % (datum, d))
        for s in S.subor(f):
            zm = sorted({p['zmena'] for p in s['prebratia']})
            if len(zm) != len(s['zmeny']): raise SystemExit('%s: počet zmien nesedí s prebratiami' % s['zdroj'])
            slots = []
            for z, zz in zip(zm, s['zmeny']):
                k = sorted([p for p in s['prebratia'] if p['zmena'] == z], key=lambda p: S.hhmm(p['preberá']))
                slots.append({'od': pad(zz['nástup']), 'z': s['zastávka'],
                              'k': [{'kurz': p['poradie'], 'prebera': p['preberá'], 'odovzdava': p['odovzdáva']} for p in k]})
                n += len(k)
            for t in TYP[s['režim']]:
                kl = '%s/%d|%d' % (s['linka'], s['striedač'], t)
                if kl in tab: raise SystemExit('Duplicita: ' + kl)
                tab[kl] = slots
    if not datum: raise SystemExit('V priečinku nie sú súbory str_*.pdf')
    out = pathlib.Path(__file__).resolve().parents[2] / 'js' / 'data' / 'striedace_cp.js'
    vsetko = {}
    if out.exists():
        mm = re.search(r'=\s*(\{.*\});\s*$', out.read_text(encoding='utf8'), re.S)
        if mm: vsetko = json.loads(mm.group(1))
    vsetko[datum] = tab
    out.write_text('// Striedači a prestávky z PDF rozpisov (tools/cp-parser/build_striedace.py). Nemeniť ručne.\n'
                   '// platí od dátumu → "linka/striedač|typ dňa" → [{od, z, k:[{kurz, prebera, odovzdava}]}]\n'
                   'window.STRIEDACE_CP = ' + json.dumps(vsetko, ensure_ascii=False, separators=(',', ':'), sort_keys=True) + ';\n', encoding='utf8')
    print('Hotovo: %s, %d striedačov (kľúčov), %d prebratí → %s' % (datum, len(tab), n, out))
main(sys.argv[1])
