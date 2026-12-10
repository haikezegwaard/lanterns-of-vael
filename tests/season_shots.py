import sys
from playwright.sync_api import sync_playwright
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
seasons=sys.argv[1].split(','); views={'sq':(12,4,10,.9,.5,16),'mk':(10,-1,13,-1.5,.33,11),'n':(12,4,21.5,.9,.5,16),'farm':(-20,-4,13,2.3,.4,15),'lake':(52,-30,13,4.2,.35,14),'wood':(-60,-40,13,3.6,.4,12),'gr':(-1,19,13,.2,.4,12)}
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    for sn in seasons:
        pg=b.new_page(viewport={'width':1100,'height':620}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' and 'peerjs' not in m.text and 'ERR_' not in m.text else None)
        pg.goto('http://localhost:8765/?season='+sn); pg.wait_for_function('window.VAEL && VAEL.debug && VAEL.debug.bootMs', timeout=90000); pg.evaluate('window.VAEL.debug.skip=true')
        pg.evaluate("(()=>{const G=window.VAEL,R=G.debug.R; const c=R.newChar('Papa','warrior',0x2980b9,'easy',{origin:'forge',auto:true}); document.getElementById('title').classList.add('hidden'); G.startGame(c,null); for(let i=0;i<30;i++)G.debug.GM.update(.05)})()")
        for v in sys.argv[2].split(','):
            x,z,h,yaw,pi,d=views[v]
            pg.evaluate("([x,z,h,yaw,p,d])=>{const G=window.VAEL; G.hour=h; G.debug.GM.teleport(x,z); G.cam.yaw=yaw; G.cam.pitch=p; G.cam.dist=d; G.cam.snap=true; for(let i=0;i<20;i++)G.debug.GM.update(.05)}",[x,z,h,yaw,pi,d])
            pg.evaluate("VAEL.debug.skip=false"); pg.wait_for_timeout(2600); pg.screenshot(path=f'/tmp/sn_{sn}_{v}.png'); pg.evaluate("VAEL.debug.skip=true")
        print(sn, pg.evaluate("[VAEL.debug.SN.season(), VAEL.debug.SN.FESTIVAL, VAEL.world.dyn.filter(g=>g.on).map(g=>g.name), document.getElementById('season').textContent]"), errs[:4]); pg.close()
    b.close()
