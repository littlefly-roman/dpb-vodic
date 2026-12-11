#!/usr/bin/env python3
"""Parser rozpisov striedačov (str_<linka>_<rezim>_<datum>.pdf, DPB "Vozidlový cestovný poriadok").
Použitie: python3 striedace.py <súbor.pdf|priečinok> > striedace.json
Každá strana = jeden striedač. Tabuľka má ľavý a pravý stĺpec (1. a 2. časť zmeny)."""
import sys, re, json, pathlib, pdfplumber

CAS = re.compile(r'^\d{1,2}:\d{2}$')
POR = re.compile(r'^\d+/\d+$')
def rezim_kod(s):
    s = s.lower()
    if 'prázdniny' in s: return 'PDL'
    if s.startswith('pracovný'): return 'PD'
    if s.startswith('sobota'): return 'SN'
    raise ValueError(f'neznámy režim: {s!r}')

def riadky(words, tol=3):
    out = []
    for w in sorted(words, key=lambda w: (w['top'], w['x0'])):
        if out and abs(out[-1][0] - w['top']) <= tol: out[-1][1].append(w)
        else: out.append([w['top'], [w]])
    return [(t, sorted(ws, key=lambda w: w['x0'])) for t, ws in out]

def hhmm(s): h, m = s.split(':'); return int(h) * 60 + int(m)

def strana(pg, subor, cislo):
    ws = pg.extract_words()
    ws = [w for w in ws if w['top'] < 360]          # pod tabuľkou je pätička (názov súboru, dátum tlače)
    rs = riadky(ws)
    txt = [' '.join(w['text'] for w in ws_) for _, ws_ in rs]
    hl = next((t for t in txt if t.startswith('Striedač:')), None)
    m = re.match(r'Striedač:\s*(\d+)/(\d+)\s+Režim:\s*(.+?)\s+Zastávka:\s*(.+)$', hl or '')
    if not m: raise ValueError(f'{subor} s.{cislo}: hlavička nesedí: {hl!r}')
    linka, str_, rezim, zast = m.group(1), int(m.group(2)), m.group(3), m.group(4)
    X = 300
    zmeny, prevz = {}, []
    for (t, r), tx in zip(rs, txt):
        for strana_ in (0, 1):
            sl = [w['text'] for w in r if (w['x0'] < X) == (strana_ == 0)]
            s = ' '.join(sl)
            if s.startswith('nástup:'):
                mm = re.match(r'nástup:\s*(\S*)\s*ukončenie:\s*(\S*)$', s)
                if not mm: raise ValueError(f'{subor} s.{cislo}: riadok nástupu nesedí: {s!r}')
                zmeny[strana_] = (mm.group(1) or None, mm.group(2) or None)
            elif sl and POR.match(sl[0]):
                if len(sl) != 3 or not (CAS.match(sl[1]) and CAS.match(sl[2])):
                    raise ValueError(f'{subor} s.{cislo}: riadok poradia nesedí: {s!r}')
                prevz.append({'zmena': strana_ + 1, 'poradie': sl[0], 'preberá': sl[1], 'odovzdáva': sl[2]})
    # kontroly
    for p in prevz:
        if hhmm(p['odovzdáva']) <= hhmm(p['preberá']): raise ValueError(f'{subor} s.{cislo}: odovzdáva pred preberá: {p}')
    for z in (1, 2):
        ps = [p for p in prevz if p['zmena'] == z]
        for a, b in zip(ps, ps[1:]):
            if hhmm(b['preberá']) < hhmm(a['odovzdáva']): raise ValueError(f'{subor} s.{cislo}: prekrytie {a} / {b}')
        if ps and (z - 1) in zmeny:
            n, u = zmeny[z - 1]
            if not (n and u and hhmm(n) <= hhmm(ps[0]['preberá']) and hhmm(ps[-1]['odovzdáva']) <= hhmm(u)):
                raise ValueError(f'{subor} s.{cislo}: prebratia mimo zmeny {n}–{u}')
    kod = re.search(r'_(PD|SN|PDL)_', pathlib.Path(subor).name)
    if kod and kod.group(1) != rezim_kod(rezim): raise ValueError(f'{subor} s.{cislo}: režim v názve {kod.group(1)} ≠ v hlavičke {rezim}')
    return {'linka': linka, 'striedač': str_, 'režim': rezim_kod(rezim), 'zastávka': zast,
            'zmeny': [{'nástup': zmeny[i][0], 'ukončenie': zmeny[i][1]} for i in sorted(zmeny) if zmeny[i][0]],
            'prebratia': prevz, 'zdroj': f'{pathlib.Path(subor).name}#{cislo}'}

def subor(path):
    with pdfplumber.open(path) as pdf:
        return [strana(pg, path, i + 1) for i, pg in enumerate(pdf.pages)]

if __name__ == '__main__':
    p = pathlib.Path(sys.argv[1])
    fs = sorted(p.glob('str_*.pdf')) if p.is_dir() else [p]
    res = [x for f in fs for x in subor(f)]
    json.dump(res, sys.stdout, ensure_ascii=False, indent=1)
