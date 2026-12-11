#!/usr/bin/env python3
"""Parser dispečerských cestovných poriadkov (Di_<typ>_<rezim>_<datum>.pdf, DPB).
Strana = 1–2 bloky (význam ružovej a kurzívy čítaj z legendy: striedač alebo druhý smer) (zastávka). Blok: nadpis (bold 12), hlavička hodín 00–23, riadky = poradie vozidla (kurz),
bunka = 0–2 minúty odchodu (hore→dole chronologicky), značka za minútou (* + > < A B C V ...),
ružové pozadie bunky = jazdu vykoná striedač, KURZÍVA = druhý smer v bloku s dvoma pätičkami.
Pod mriežkou: legenda a pätičky "A » B" s intervalmi. Nepozná sa nič, čo by sa dalo uhádnuť: chyby končia výnimkou."""
import sys, re, json, pathlib, pdfplumber

TOK = re.compile(r'^(\d{2})([^\d\s]*)$')
HOD = {f'{h:02d}' for h in range(24)}

def je_ruzova(c):
    return isinstance(c, (tuple, list)) and len(c) == 3 and abs(c[0] - .887) < .01 and abs(c[1] - .691) < .01

def hlavicky_hodin(ws):
    hr = []
    for w in sorted([w for w in ws if w['text'] in HOD and 'Bold' in w['fontname'] and w['top'] > 80], key=lambda w: w['top']):
        if hr and abs(hr[-1][0] - w['top']) <= 2: hr[-1][1].append(w)
        else: hr.append([w['top'], [w]])
    return [(t, sorted(v, key=lambda w: w['x0'])) for t, v in hr if len(v) == 24]

def zastavky_nadpisu(ws, t):
    """nadpis bloku = bold 12 text tesne nad hlavičkou hodín"""
    nad = [w for w in ws if t - 30 < w['top'] < t - 2 and w['size'] >= 11.5 and 'Bold' in w['fontname']]
    return ' '.join(w['text'] for w in sorted(nad, key=lambda w: (round(w['top']), w['x0'])))

def strana(pg):
    ws = pg.extract_words(extra_attrs=['fontname', 'size'])
    hr = hlavicky_hodin(ws)
    horne = [(t, h) for t, h in hr if zastavky_nadpisu(ws, t)]
    if not horne: raise ValueError('strana bez bloku')
    res = []
    for i, (t0, h0) in enumerate(horne):
        dalsi = horne[i + 1][0] - 30 if i + 1 < len(horne) else pg.height - 40
        dolne = [t for t, _ in hr if t0 + 40 < t < dalsi and not zastavky_nadpisu(ws, t)]
        t1 = dolne[0] if dolne else None
        res.append(blok(pg, ws, t0, h0, t1, dalsi))
    return res

def blok(pg, ws, t0, h0, t1, koniec):
    x0 = [w['x0'] for w in h0]; pitch = (x0[-1] - x0[0]) / 23
    def hodina(w):
        h = round((w['x0'] - x0[0]) / pitch)
        return h if 0 <= h <= 23 and abs(x0[0] + h * pitch - w['x0']) < pitch * .45 else None
    nadpis = zastavky_nadpisu(ws, t0)
    okolie = [w for w in ws if t0 + 8 < w['top'] < koniec]
    lv = sorted([w for w in okolie if w['x0'] < x0[0] - 4 and w['text'].isdigit()], key=lambda w: w['top'])
    pv = sorted([w for w in okolie if w['x0'] > x0[-1] + 20 and w['text'].isdigit()], key=lambda w: w['top'])
    if [w['text'] for w in lv] != [w['text'] for w in pv]: raise ValueError(f'štítky vľavo/vpravo nesedia: {[w["text"] for w in lv]} vs {[w["text"] for w in pv]}')
    if not lv: raise ValueError(f'blok {nadpis!r} bez riadkov')
    tops = [w['top'] for w in lv]
    rozstup = sorted(b - a for a, b in zip(tops, tops[1:]))[len(tops) // 2] if len(tops) > 1 else 13
    mriezka_dole = (t1 - 4) if t1 else tops[-1] + max(rozstup, 13) - 1
    ruz = [r for r in pg.rects if je_ruzova(r['non_stroking_color']) and t0 < r['top'] < mriezka_dole]
    riadky = {w['text']: [] for w in lv}
    ostatne = []
    for w in okolie:
        if w in lv or w in pv or not (t0 + 8 < w['top'] < mriezka_dole): continue
        m = TOK.match(w['text']); h = hodina(w)
        if not m or h is None: ostatne.append(w['text']); continue
        k = max(i for i in range(len(lv)) if tops[i] <= w['top'] + 3)
        cx, cy = (w['x0'] + w['x1']) / 2, (w['top'] + w['bottom']) / 2
        stri = any(r['x0'] - 1 <= cx <= r['x1'] + 1 and r['top'] - 1 <= cy <= r['bottom'] + 1 for r in ruz)
        riadky[lv[k]['text']].append({'čas': f'{h:02d}:{m.group(1)}', 'značka': m.group(2) or None, 'ružová': stri,
                                      'kurzíva': 'Italic' in w['fontname'], '_y': w['top']})
    for p, l in riadky.items():
        l.sort(key=lambda d: (d['čas'], d['_y']))
        for d in l: del d['_y']
    pod = [w for w in ws if mriezka_dole + 4 < w['top'] < koniec and w['top'] > (t1 or 0) - 1 and not (t1 and abs(w['top'] - t1) < 3 and w['text'] in HOD)]
    return {'nadpis': nadpis, 'poradia': riadky, 'neznáme_tokeny': ostatne,
            'pätičky': paticky(pod), 'legenda': legenda(pod, [r for r in pg.rects if je_ruzova(r['non_stroking_color'])])}

def paticky(pod):
    out, rs = [], {}
    for w in pod: rs.setdefault(round(w['top'] / 3), []).append(w)
    rs = [sorted(v, key=lambda w: w['x0']) for _, v in sorted(rs.items())]
    for r in rs:
        t = ' '.join(w['text'] for w in r)
        m = re.match(r'^(.+?)\s*»\s*(.+?)((?:\s+\d+)+)$', t)
        if not m: continue
        cisla = [w for w in r if w['text'].isdigit() and w['x0'] > 300]
        casy = [w for w in pod if abs(w['top'] - (r[0]['top'] - 10)) < 4 and re.match(r'^\d{1,2}:\d{2}$', w['text'])]
        out.append({'z': m.group(1).strip(), 'do': m.group(2).strip(), 'jazdna_doba_min': [int(w['text']) for w in cisla],
                    'hranice': [w['text'] for w in sorted(casy, key=lambda w: w['x0'])]})
    return out

def legenda(pod, ruz):
    """riadky legendy; riadok písaný kurzívou = vysvetlenie kurzívnych odchodov (druhý smer)"""
    rs = {}
    for w in pod:
        if w['x0'] < 560: rs.setdefault(round(w['top'] / 3), []).append(w)
    out = []
    for _, v in sorted(rs.items()):
        v = sorted(v, key=lambda w: w['x0'])
        t = ' '.join(w['text'] for w in v)
        if '»' in t or re.fullmatch(r'(\d{1,2}:\d{2}\s*)+', t) or re.fullmatch(r'(\d{1,2}\s*)+', t): continue
        cy = (v[0]['top'] + v[0]['bottom']) / 2
        r_ = any(r['top'] - 2 <= min(w['top'] for w in v) and r['bottom'] + 2 >= max(w['bottom'] for w in v) and r['x0'] - 2 <= v[0]['x0'] <= r['x1'] and r['width'] > 60 for r in ruz)
        out.append({'t': t, 'kurzíva': all('Italic' in w['fontname'] for w in v), 'ružová': r_})
    return out

def subor(path):
    path = pathlib.Path(path); out = []
    with pdfplumber.open(path) as pdf:
        for i, pg in enumerate(pdf.pages, 1):
            for b in strana(pg): b['zdroj'] = f'{path.name}#{i}'; out.append(b)
    return out

if __name__ == '__main__':
    json.dump(subor(sys.argv[1]), sys.stdout, ensure_ascii=False, indent=1)
