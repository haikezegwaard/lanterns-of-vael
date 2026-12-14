# Swimming: walk into the lake, swim across, no fighting in the water, enemies stay on the shore; in winter you walk on the ice. Screenshot /tmp/swim.png
from playwright.sync_api import sync_playwright
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
def run(season):
    pg=b.new_page(viewport={'width':1100,'height':620}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://localhost:8765/?festival=off&season='+season); pg.wait_for_function('window.VAEL && VAEL.debug && VAEL.debug.bootMs', timeout=90000); pg.evaluate('window.VAEL.debug.skip=true')
    pg.evaluate("(()=>{const G=window.VAEL,R=G.debug.R; const c=R.newChar('Papa','warrior',0x2980b9,'easy',{origin:'forge',auto:true}); c.lvl=8; document.getElementById('title').classList.add('hidden'); G.startGame(c,null); for(let i=0;i<20;i++)G.debug.GM.update(.05)})()")
    r=pg.evaluate("""(()=>{try{const G=window.VAEL,GM=G.debug.GM,D=VAEL.debug, lake=[62,-46]; let sx=lake[0]+30, sz=lake[1]; GM.teleport(sx,sz); const e=GM.spawnTemp('wolf',2,sx+4,sz,G.me.id); const log=[];
      G.cam.yaw=Math.PI/2; let swam=0, minH=9; for(let i=0;i<520;i++){ G.input.x=0; G.input.y=1; G.me.hp=G.me.st.hp; GM.update(.05); if(G.me.swim) swam++; minH=Math.min(minH, G.world.constructor ? 0 : 0); if(i===200) log.push(['mid', +G.me.x.toFixed(1), G.me.swim, +G.me.y.toFixed(2), +G.me.model.rotation.x.toFixed(2)]); }
      const cd=G.me.atkCd; GM.attack(); log.push(['attack blocked while swimming', G.me.swim ? G.me.atkCd===cd : 'n/a']);
      return {start:[sx,sz], end:[+G.me.x.toFixed(1),+G.me.z.toFixed(1)], swamFrames:swam, swimNow:G.me.swim, y:+G.me.y.toFixed(2), wolfDist:+Math.hypot(e.x-G.me.x,e.z-G.me.z).toFixed(1), wolfInWater: D.GM.swimAt(e.x,e.z), log}}catch(err){return err.stack.split('\\n').slice(0,4).join(' | ')}})()""")
    print(season, r, errs[:3])
    if season=='summer':
        pg.evaluate("(()=>{const G=VAEL; G.debug.GM.teleport(62,-46); G.input.x=0; G.input.y=1; for(let i=0;i<30;i++)G.debug.GM.update(.05); G.cam.yaw=G.me.ry+2.3; G.cam.pitch=.3; G.cam.dist=8; G.cam.snap=true; G.hour=13; for(let i=0;i<6;i++)G.debug.GM.update(.05)})()")
        pg.evaluate("VAEL.debug.skip=false"); pg.wait_for_timeout(2600); pg.screenshot(path='/tmp/swim.png')
    pg.close()
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); run('summer'); run('winter'); b.close()
