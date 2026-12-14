# Still frames without the HUD, drawn one at a time with the draw loop stopped (fast enough for software rendering).
# usage: python3 tests/stills.py '<query>' name:x,z,yaw,pitch,dist,hour ...   -> /tmp/st_<name>.jpg   (1280x720)
import sys, base64
from playwright.sync_api import sync_playwright
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); pg=b.new_page(viewport={'width':1280,'height':720}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type=='error' and 'peerjs' not in m.text and 'ERR_' not in m.text else None)
    pg.goto('http://localhost:8765/?'+sys.argv[1]); pg.wait_for_function('window.VAEL && VAEL.debug && VAEL.debug.bootMs', timeout=110000); pg.evaluate('window.VAEL.debug.skip=true')
    print('boot ms', pg.evaluate("VAEL.debug.bootMs"))
    pg.evaluate("(()=>{const G=window.VAEL,R=G.debug.R; const c=R.newChar('Papa','warrior',0x2980b9,'easy',{origin:'forge',auto:true}); c.lvl=12; document.getElementById('title').classList.add('hidden'); G.startGame(c,null); for(let i=0;i<20;i++)G.debug.GM.update(.05)})()")
    for spec in sys.argv[2:]:
        nm,rest=spec.split(':'); x,z,yaw,pitch,dist,hour=[float(v) for v in rest.split(',')]
        url=pg.evaluate("([x,z,yaw,p,d,h])=>{const G=VAEL; G.hour=h; G.debug.GM.teleport(x,z); G.cam.yaw=yaw; G.cam.pitch=p; G.cam.dist=d; G.cam.snap=true; for(let i=0;i<12;i++)G.debug.GM.update(.05); const t=performance.now(); const u=G.debug.still(4); G.debug.stillMs=Math.round(performance.now()-t); return u}",[x,z,yaw,pitch,dist,hour])
        open(f'/tmp/st_{nm}.jpg','wb').write(base64.b64decode(url.split(',')[1])); print(nm, 'frame ms', pg.evaluate('VAEL.debug.stillMs'), pg.evaluate('VAEL.debug.stillInfo'))
    print(errs[:5]); b.close()
