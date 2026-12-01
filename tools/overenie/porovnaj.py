import sys, glob, os, json, gzip, hashlib
a, b = sys.argv[1], sys.argv[2]
bad = 0
for f in sorted(glob.glob(a + "/*.png")):
    n = os.path.basename(f); g = b + "/" + n
    from PIL import Image, ImageChops
    im1=Image.open(f).convert('RGB'); im2=Image.open(g).convert('RGB')
    dd=ImageChops.difference(im1,im2).getbbox()
    same = dd is None or (sum(1 for px in ImageChops.difference(im1,im2).convert('L').getdata() if px>24) < 0.002*im1.size[0]*im1.size[1])
    j1 = json.load(gzip.open(f[:-4] + ".json.gz", "rt")); j2 = json.load(gzip.open(g[:-4] + ".json.gz", "rt"))
    keys = set(j1) | set(j2); diff = [k for k in keys if j1.get(k) != j2.get(k)]
    if not same or diff:
        bad += 1; print("ROZDIEL", n, "pixely" if not same else "", len(diff), "prvkov")
        for k in diff[:3]:
            s1 = dict(x.split(':',1) for x in (j1.get(k) or '').split(';') if ':' in x); s2 = dict(x.split(':',1) for x in (j2.get(k) or '').split(';') if ':' in x)
            print("   ", k[-60:], {p:(s1.get(p), s2.get(p)) for p in set(s1)|set(s2) if s1.get(p)!=s2.get(p)} if s1 and s2 else "chýba")
print("OK – rovnaké" if not bad else f"{bad} obrazoviek sa líši")
