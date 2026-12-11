#!/usr/bin/env python3
"""Koľaje pri príjazde na terminál: pre každý odchod z dispečerského PDF určí, na akú koľaj sa vozidlo radí v cieli.
Poradie dôkazov: 1. značka pri odchode (A/B/C/+ ...) → 2. pravidlo z legendy pre cieľ.
Nič sa nehádže: odchod bez jednoznačnej koľaje, neznáma veta či značka bez legendy skončí v 'chyby'."""
import sys, re, json, pathlib, unicodedata
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import dispecerske as D

def norm(s): return re.sub(r'\s+', ' ', ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if unicodedata.category(c) != 'Mn')).strip(' .')
def tvar(s):   # skloňovanie: "Južného mesta" ~ "Južné mesto": porovnanie podľa prvých 4 znakov každého slova
    return [w[:4] for w in norm(s).replace('depa ', 'depo ').split()]
def rovnake(a, b): return tvar(a) == tvar(b)

KOL = r'(?:na (?P<typ>vnútornú|vonkajšiu) koľaj|na koľaj (?:číslo|č\.)\s*(?P<cis>\d+))'
def kol(m): return {'vnútornú': 'vnútorná koľaj', 'vonkajšiu': 'vonkajšia koľaj'}[m.group('typ')] if m.group('typ') else f'koľaj č.{m.group("cis")}'
def zoznam(s):
    out = []
    for x in re.split(r',\s*|\s+a\s+', s.strip()):
        x = x.strip()
        if not x: continue
        r = re.fullmatch(r'(\d+)\s*-\s*(\d+)', x)
        out += list(range(int(r.group(1)), int(r.group(2)) + 1)) if r else [int(x)]
    return out

INFO_START = re.compile(r'^(jazdu |zo zast\.|odchod zo zast|na zast\. .+ (vozidlo preberá|vodič )|poradia .* začínajú)')
RULE_START = re.compile(r'^(na zast\. .+? sa |(nepárne|párne|všetky) poradia prichádzajúce)')

def vyznam_stylov(leg):
    """ružová / kurzíva → 'striedač' | 'smer2' (podľa riadku legendy písaného daným štýlom)"""
    out, chyby = {}, []
    for e in leg:
        for st in ('ružová', 'kurzíva'):
            if not e[st]: continue
            t = e['t']
            if RULE_START.match(t): continue   # veta s pravidlom koľají, nie vysvetlivka štýlu
            if 'striedač' in t: v = 'striedač'
            elif re.match(r'^(zo zast\. .+ pokračuje po zast\. |odchod zo zast\. )', t): v = 'smer2'
            else: chyby.append(f'{st}: neznámy význam {t!r}'); continue
            if st in out and out[st] != v: chyby.append(f'{st}: dva rôzne významy')
            out[st] = v
    return out, chyby

def legenda_cleny(leg):
    znacky, vety, info, kurziva = {}, [], [], []
    cur = None
    for e in leg:
        t = e['t']
        m = re.match(r'^(\S)\s+(.+)$', t)
        if e['kurzíva']: kurziva.append(t); cur = None; continue
        if m and not m.group(1).islower() and not m.group(1).isdigit():
            znacky[m.group(1)] = m.group(2); cur = ('z', m.group(1))
        elif INFO_START.match(t): info.append(t); cur = None
        elif RULE_START.match(t): vety.append(t); cur = ('v', None)
        elif cur and cur[0] == 'v': vety[-1] += ' ' + t
        elif cur and cur[0] == 'z': znacky[cur[1]] += ' ' + t
        else: info.append(t)
    return znacky, vety, info, kurziva

def pravidla(veta):
    """veta → (cieľ|None, [pravidlo]) ; pravidlo = {kolaj, vyber, z?}"""
    m = re.match(r'^na zast\. (.+?) sa (?:radia\s+|radí\s+)?(.+)$', veta)
    ciel, zv = (m.group(1).strip(), m.group(2)) if m else (None, veta)
    out, chyby = [], []
    for k in re.split(r';\s*|\s+a\s+(?=(?:ne)?párne poradia)|(?<=č\. \d); ', zv):
        k = re.sub(r'^radia\s+', '', k.strip().rstrip('.'))
        if not k: continue
        mk = re.search(KOL + r'$', k)
        if not mk: chyby.append(k); continue
        sel = re.sub(r'\s+radia$', '', k[:mk.start()].strip())
        d = {'kolaj': kol(mk)}
        z = None
        mz = re.match(r'^(.*?)\s*(?:prichádzajúce )?zo zast\. (.+)$', sel) or re.match(r'^(.*?)\s+z (.+)$', sel)
        if mz: sel, z = mz.group(1).strip(), [x.strip() for x in mz.group(2).split('/')]
        if re.fullmatch(r'(všetky|všeky) (spoje|poradia)', sel): d['vyber'] = 'všetky'
        elif sel == 'nepárne poradia': d['vyber'] = 'nepárne'
        elif sel == 'párne poradia': d['vyber'] = 'párne'
        elif re.fullmatch(r'poradia [\d,\s\-a]+', sel): d['vyber'] = zoznam(sel[8:])
        elif (mm := re.fullmatch(r'výjazdové spoje', sel)): d['vyber'] = 'všetky'; d['len_výjazd'] = True
        else: chyby.append(k); continue
        if z: d['z'] = z
        out.append(d)
    return ciel, out, chyby

def zaciatok_sluzby(info):
    """'poradia 1 - 5 začínajú službu s vozidlom na vnútornej koľaji, poradia 6 - 9 a 21 na vonkajšej koľaji' → {poradie: koľaj}"""
    out, chyby = {}, []
    for t in info:
        m = re.match(r'^poradia (.+?) začínajú službu s vozidlom na (vnútornej|vonkajšej) koľaji, poradia (.+?) na (vnútornej|vonkajšej) koľaji$', t)
        if not m:
            if 'začínajú službu' in t: chyby.append(f'veta o začiatku služby sa nedá prečítať: {t!r}')
            continue
        for lst, typ in ((m.group(1), m.group(2)), (m.group(3), m.group(4))):
            for p in zoznam(lst):
                if p in out: chyby.append(f'poradie {p} je v začiatku služby dvakrát')
                out[p] = 'vnútorná koľaj' if typ == 'vnútornej' else 'vonkajšia koľaj'
    return out, chyby

def odkial(text):
    m = re.search(r'odchod zo zast\.? (.+?)(?:,| smer|$)', text)
    return m.group(1).strip() if m else None

def znacka_kolaj(text):
    for pat in (r'po príchode na zast\. (.+?) sa radí ' + KOL, r'na zast\. (.+?) sa radí ' + KOL, r'na zast\. (.+?) vodič odstaví vozidlo ' + KOL):
        m = re.search(pat, text)
        if m: return m.group(1), kol(m)
    return None

def sedi(pr, p, origin, odchod_z_depa):
    v = pr['vyber']
    if pr.get('len_výjazd') and not odchod_z_depa: return False
    if pr.get('z') and not any(rovnake(origin, z) for z in pr['z']): return False
    return v == 'všetky' or (v == 'nepárne' and p % 2 == 1) or (v == 'párne' and p % 2 == 0) or (isinstance(v, list) and p in v)

def vyhodnot(b):
    znacky, vety, info, kurz = legenda_cleny(b['legenda'])
    base, chyby = {}, []
    for v in vety:
        ciel, rs, ch = pravidla(v)
        chyby += [f'veta: {c!r}' for c in ch]
        if ciel is None:   # veta bez "na zast. T": cieľ = jediný cieľ pätičiek bloku
            ciele = {x['do'] for x in b['pätičky']}
            if len(ciele) != 1: chyby.append(f'veta bez cieľa a blok má viac cieľov: {v!r}'); continue
            ciel = ciele.pop()
        base.setdefault(norm(ciel), []).extend(rs)
    vyz, ch2 = vyznam_stylov(b['legenda'])
    chyby += ch2
    zn = {c: {'text': t, 'koľaj': znacka_kolaj(t), 'odkiaľ': odkial(t)} for c, t in znacky.items()}
    odchody = []
    for p, l in b['poradia'].items():
        for o in l:
            stri = False; sm = 0
            for st, flag in (('ružová', o['ružová']), ('kurzíva', o['kurzíva'])):
                if not flag: continue
                if st not in vyz: chyby.append(f'poradie {p} {o["čas"]}: {st} bez významu v legende'); continue
                if vyz[st] == 'striedač': stri = True
                else: sm = 1
            smer = b['pätičky'][sm] if sm < len(b['pätičky']) else None
            if not smer: chyby.append(f'poradie {p} {o["čas"]}: druhý smer, ale pätička je len jedna'); continue
            ciel, origin, kl, zdroj, depo = smer['do'], smer['z'], None, None, False
            for ch in (o['značka'] or ''):
                if ch not in zn: chyby.append(f'poradie {p} {o["čas"]}: značka {ch!r} nie je v legende'); continue
                if zn[ch]['odkiaľ']: origin, depo = zn[ch]['odkiaľ'], 'depo' in norm(zn[ch]['odkiaľ'])
                kk = zn[ch]['koľaj']
                if kk and rovnake(kk[0], ciel):
                    if kl and kl != kk[1]: chyby.append(f'poradie {p} {o["čas"]}: dve rôzne koľaje zo značiek')
                    kl, zdroj = kk[1], f'značka {ch}'
            if any(('vozovn' in zn.get(c, {}).get('text', '') or re.search(r'pokračuje po zast\. Depo', zn.get(c, {}).get('text', ''))) for c in (o['značka'] or '')):
                kl, zdroj = None, 'do vozovne (bez koľaje v cieli)'
            elif kl is None:
                pr = [r for r in base.get(norm(ciel), []) if sedi(r, int(p), origin, depo)]
                if len({r['kolaj'] for r in pr}) == 1: kl, zdroj = pr[0]['kolaj'], 'pravidlo'
                elif len({r['kolaj'] for r in pr}) > 1:
                    # zoznam poradí má prednosť pred paritou
                    ex = [r for r in pr if isinstance(r['vyber'], list)]
                    if len({r['kolaj'] for r in ex}) == 1: kl, zdroj = ex[0]['kolaj'], 'pravidlo (zoznam)'
                    else: chyby.append(f'poradie {p} {o["čas"]}: viac pravidiel s rôznou koľajou {[r["kolaj"] for r in pr]}')
                elif not base.get(norm(ciel)):
                    zdroj = 'bez koľaje (legenda pre cieľ nič neuvádza)'
                else:
                    chyby.append(f'poradie {p} {o["čas"]} → {ciel}: legenda má pravidlá pre cieľ, ale nepokrývajú toto poradie')
            odchody.append({'poradie': int(p), 'čas': o['čas'], 'z': origin, 'do': ciel, 'koľaj': kl, 'zdroj': zdroj, 'striedač': stri, 'smer': sm, 'značka': o['značka']})
    zs, ch = zaciatok_sluzby(info)
    chyby += ch
    return {'zdroj': b['zdroj'], 'blok': b['nadpis'], 'začiatok_služby': {str(k): v for k, v in sorted(zs.items())}, 'smery': [(x['z'], x['do']) for x in b['pätičky']], 'pravidlá': base,
            'významy_štýlov': vyz, 'značky': zn, 'odchody': odchody, 'info': info, 'kurzíva_legenda': kurz, 'chyby': chyby}

if __name__ == '__main__':
    json.dump([vyhodnot(b) for b in D.subor(sys.argv[1])], sys.stdout, ensure_ascii=False, indent=1)
