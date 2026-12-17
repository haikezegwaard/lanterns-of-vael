# walk / run / sprint: distance covered in one second of each
from playwright.sync_api import sync_playwright
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); pg=b.new_page(viewport={'width':900,'height':500}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://localhost:8765/?season=summer&festival=off&q=low'); pg.wait_for_function('window.VAEL && VAEL.debug && VAEL.debug.bootMs', timeout=110000); pg.evaluate('window.VAEL.debug.skip=true')
    pg.evaluate("(()=>{const G=window.VAEL,R=G.debug.R; const c=R.newChar('Papa','warrior',0x2980b9,'easy',{origin:'forge',auto:true}); document.getElementById('title').classList.add('hidden'); G.startGame(c,null); for(let i=0;i<10;i++)G.debug.GM.update(.05)})()")
    print(pg.evaluate("""(()=>{const G=VAEL, GM=G.debug.GM, I=G.input, out={}; const go=(name,set)=>{ GM.teleport(60,40); for(let i=0;i<10;i++)GM.update(.05); Object.assign(I,{x:0,y:1,jx:0,jy:0,stick:false,sprint:false,walk:false},set); for(let i=0;i<10;i++)GM.update(.05); const x0=G.me.x,z0=G.me.z; for(let i=0;i<20;i++)GM.update(.05); out[name]=[+Math.hypot(G.me.x-x0,G.me.z-z0).toFixed(1), G.me.gait]; I.x=I.y=0; };
      go('run',{}); go('sprint',{sprint:true}); go('walk key',{walk:true}); go('stick light',{stick:true,y:.4}); go('stick full held',{stick:true,y:1}); return JSON.stringify(out)})()"""), errs[:3])
    b.close()
