# General screenshot helper. usage: python3 tests/shots.py '<query>' name:x,z,yaw,pitch,dist,hour ...   -> /tmp/sh_<name>.png ; "map" as a name opens the big map
import sys
from playwright.sync_api import sync_playwright
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); pg=b.new_page(viewport={'width':1100,'height':620}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://localhost:8765/?'+sys.argv[1]); pg.wait_for_function('window.VAEL && VAEL.debug && VAEL.debug.bootMs', timeout=110000); pg.evaluate('window.VAEL.debug.skip=true; window.VAEL.debug.lockRes=true')
    print('boot ms', pg.evaluate("VAEL.debug.bootMs"))
    pg.evaluate("(()=>{const G=window.VAEL,R=G.debug.R; const c=R.newChar('Papa','warrior',0x2980b9,'easy',{origin:'forge',auto:true}); c.lvl=12; document.getElementById('title').classList.add('hidden'); G.startGame(c,null); for(let i=0;i<20;i++)G.debug.GM.update(.05)})()")
    for spec in sys.argv[2:]:
        nm,rest=spec.split(':') if ':' in spec else (spec,'')
        if nm=='map': pg.evaluate("VAEL.debug.UI.open('map')"); pg.wait_for_timeout(400); pg.screenshot(path='/tmp/sh_map.png'); pg.evaluate("VAEL.debug.UI.closePanel()"); continue
        x,z,yaw,pitch,dist,hour=[float(v) for v in rest.split(',')]
        print(nm, pg.evaluate("([x,z,yaw,p,d,h])=>{const G=VAEL; G.hour=h; G.debug.GM.teleport(x,z); G.cam.yaw=yaw; G.cam.pitch=p; G.cam.dist=d; G.cam.snap=true; for(let i=0;i<25;i++)G.debug.GM.update(.05); return [+G.me.x.toFixed(1), +G.me.z.toFixed(1), +G.me.y.toFixed(1), G.debug.R.regionAt ? G.debug.R.regionAt(G.me.x,G.me.z) : '']}",[x,z,yaw,pitch,dist,hour]))
        pg.evaluate("VAEL.debug.skip=false"); pg.wait_for_timeout(4500); pg.screenshot(path=f'/tmp/sh_{nm}.png'); pg.evaluate("VAEL.debug.skip=true")
    print(errs[:4]); b.close()
