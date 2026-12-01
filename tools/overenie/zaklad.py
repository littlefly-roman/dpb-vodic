"""Uloží vzhľad appky (screenshoty + vypočítané štýly všetkých prvkov) do priečinka. Použitie: python3 zaklad.py <priečinok>"""
import sys, os, json, gzip, datetime
from playwright.sync_api import sync_playwright
out = sys.argv[1]; PORT = sys.argv[2] if len(sys.argv) > 2 else '8765'; os.makedirs(out, exist_ok=True)
CSV = "/mnt/user-data/uploads/D_VYPR_POL_1.csv"
STAB = "#toast,.toast{display:none!important}#pwaLista{display:none!important}*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}"
DUMP = """() => {
  const res = {};
  const els = [...document.querySelectorAll('body *')].filter(e => e.tagName !== 'SCRIPT');
  const cnt = {};
  for (const e of els) {
    const cs = getComputedStyle(e);
    if (cs.display === 'none') { }
    let p = [], n = e;
    while (n && n !== document.body) { const i = [...n.parentNode.children].filter(x => x.tagName !== 'SCRIPT').indexOf(n); p.unshift(n.tagName.toLowerCase() + i); n = n.parentNode; }
    const key = p.join('>');
    let s = '';
    const ks=[]; for (let i = 0; i < cs.length; i++) ks.push(cs[i]); ks.sort(); for (const k of ks) s += k + ':' + cs.getPropertyValue(k) + ';';
    res[key] = s;
  }
  return res;
}"""
with sync_playwright() as p:
    b = p.chromium.launch()
    for tema in ("light", "dark"):
        ctx = b.new_context(viewport={"width": 390, "height": 780}, device_scale_factor=1, locale="sk-SK")
        pg = ctx.new_page()
        pg.clock.install(time=datetime.datetime(2026, 12, 3, 3, 30, 0))
        pg.goto(f"http://localhost:{PORT}/dpb_app_v11.html"); pg.wait_for_timeout(800)
        pg.add_style_tag(content=STAB)
        pg.set_input_files("#importCsvInput", CSV); pg.wait_for_timeout(9000)
        pg.select_option("#loginScreen select", "8803"); pg.click("#loginBtn"); pg.clock.run_for(3000); pg.wait_for_timeout(1500)
        pg.evaluate("document.querySelector('#pomocOv .pm-skip')&&document.querySelector('#pomocOv .pm-skip').click()")
        pg.evaluate("document.getElementById('uvodOv') && (document.getElementById('uvodOv').style.display='none')")
        if tema == "dark": pg.evaluate("document.getElementById('themeBtn').click()")
        pg.clock.run_for(1500); pg.wait_for_timeout(600)
        shots = {}
        def snap(name):
            pg.clock.run_for(3000); pg.wait_for_timeout(500)
            pg.screenshot(path=f"{out}/{tema}_{name}.png")
            d = pg.evaluate(DUMP)
            with gzip.open(f"{out}/{tema}_{name}.json.gz", "wt") as f: json.dump(d, f)
            print(tema, name, len(d))
        snap("dnes")
        # zoznam (mesačný pohľad)
        try:
            pg.evaluate("document.querySelector('[aria-label*=\"oznam\"],#listViewBtn,.view-toggle,.list-btn')?.click()")
            snap("zoznam")
        except Exception as e: print('zoznam', e)
        for nav in pg.evaluate("[...document.querySelectorAll('.bottom-nav [data-nav]')].filter(b=>b.offsetParent).map(b=>b.dataset.nav)"):
            pg.evaluate("(n)=>document.querySelector('.bottom-nav [data-nav=\"'+n+'\"]').click()", nav)
            snap("nav_" + nav)
        for sel, name in (("#notifBtn", "notif"), ("#spravyBtn", "spravy")):
            try:
                pg.evaluate("(s)=>{const e=document.querySelector(s); e&&e.offsetParent!==null&&e.click()}", sel); snap(name)
            except Exception as e: print(name, e)
        ctx.close()
    b.close()
