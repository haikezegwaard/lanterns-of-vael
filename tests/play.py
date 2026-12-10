import sys, json, os
from playwright.sync_api import sync_playwright
# usage: play.py steps.json   steps: [{"js":..., "wait":s, "shot":path, "w":..,"h":..}]
steps=json.load(open(sys.argv[1])); touch=os.environ.get('TOUCH')=='1'
w=int(os.environ.get('W',1280)); h=int(os.environ.get('H',720))
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    ctx=b.new_context(viewport={'width':w,'height':h}, has_touch=touch, is_mobile=touch)
    pg=ctx.new_page(); logs=[]
    pg.on('console', lambda m: logs.append(m.type+': '+m.text) if m.type=='error' or (m.type=='warning' and 'GL Driver' not in m.text) else None)
    pg.on('pageerror', lambda e: logs.append('PAGEERROR: '+str(e)))
    pg.goto('http://localhost:8765/'+os.environ.get('Q','?net=bc')); pg.wait_for_function('window.VAEL && VAEL.debug && VAEL.debug.bootMs', timeout=60000); pg.wait_for_timeout(800)
    for s in steps:
        if 'js' in s:
            try:
                r=pg.evaluate(s['js'])
                if r is not None: print('eval:',json.dumps(r)[:2000])
            except Exception as e: print('EVALERR',str(e)[:600])
        pg.wait_for_timeout(int(s.get('wait',1)*1000))
        if 'shot' in s: pg.screenshot(path=s['shot'])
    for l in logs[:30]: print(l[:500])
    b.close()
