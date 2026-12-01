"""Prechádza appku, kliká na tlačidlá a zbiera chyby. Použitie: python3 klikaj.py <port>"""
import sys, datetime, json
from playwright.sync_api import sync_playwright
port = sys.argv[1]
CSV = "/mnt/user-data/uploads/D_VYPR_POL_1.csv"
errs = []
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 390, "height": 780}); pg = ctx.new_page()
    pg.on("pageerror", lambda e: errs.append("PAGEERROR " + str(e)[:150]))
    pg.on("console", lambda m: m.type == "error" and "Failed to load resource" not in m.text and errs.append("CONSOLE " + m.text[:150]))
    pg.add_init_script("window.alert=()=>{};window.confirm=()=>true;window.prompt=()=>null;")
    pg.clock.install(time=datetime.datetime(2026, 12, 3, 3, 30, 0)); pg.goto(f"http://localhost:{port}/dpb_app_v11.html"); pg.wait_for_timeout(800)
    pg.set_input_files("#importCsvInput", CSV); pg.wait_for_timeout(9000)
    pg.select_option("#loginScreen select", "8803"); pg.click("#loginBtn"); pg.clock.run_for(3000); pg.wait_for_timeout(1500)
    pg.evaluate("document.querySelector('#pomocOv .pm-skip')&&document.querySelector('#pomocOv .pm-skip').click()")
    navs = pg.evaluate("[...document.querySelectorAll('.bottom-nav [data-nav]')].filter(b=>b.offsetParent).map(b=>b.dataset.nav)")
    clicked = 0
    for nav in navs:
        pg.evaluate("(n)=>document.querySelector('.bottom-nav [data-nav=\"'+n+'\"]').click()", nav); pg.clock.run_for(1200); pg.wait_for_timeout(300)
        for rnd in range(3):
            n = pg.evaluate("""()=>{
              const bs=[...document.querySelectorAll('button,[role=button],.card,.service-card,.list-row,[data-action],summary')].filter(e=>e.offsetParent&&!e.closest('.bottom-nav')&&!e.disabled);
              return bs.length}""")
            for i in range(min(n, 40)):
                try:
                    pg.evaluate("""(i)=>{const bs=[...document.querySelectorAll('button,[role=button],.card,.service-card,.list-row,[data-action],summary')].filter(e=>e.offsetParent&&!e.closest('.bottom-nav')&&!e.disabled);
                      const e=bs[i]; if(e) e.click();}""", i)
                    pg.clock.run_for(500)
                    clicked += 1
                    # zavri okná
                    pg.evaluate("""()=>{document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));
                      document.querySelectorAll('.modal-overlay.open,.okno-ov,.dpb-ov,[class*=overlay].show,[class*=-ov].open').forEach(o=>{o.classList.remove('open','show')});
                      const x=[...document.querySelectorAll('[aria-label=Zavrieť],.okno-zavri,.modal-close,.odp-okno-zavri,.zatvor')].find(e=>e.offsetParent); if(x) x.click();}""")
                except Exception as e:
                    errs.append("SKRIPT " + str(e)[:100])
    print("kliknutí", clicked)
    b.close()
from collections import Counter
for k, v in sorted(Counter(errs).items()): print(v, k)
print("chýb spolu:", len(errs))
