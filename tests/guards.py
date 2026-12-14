# Enemies walk around trees and stay out of deep water; guards fight enemies that come near their post.
from playwright.sync_api import sync_playwright
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); pg=b.new_page(viewport={'width':1100,'height':620}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://localhost:8765/?festival=off&season=summer'); pg.wait_for_function('window.VAEL && VAEL.debug && VAEL.debug.bootMs', timeout=90000); pg.evaluate('window.VAEL.debug.skip=true')
    pg.evaluate("(()=>{const G=window.VAEL,R=G.debug.R; const c=R.newChar('Papa','warrior',0x2980b9,'easy',{origin:'forge',auto:true}); c.lvl=8; R.autoSpend(c); document.getElementById('title').classList.add('hidden'); G.startGame(c,null); for(let i=0;i<20;i++)G.debug.GM.update(.05)})()")
    # 1) an enemy chasing through the wood never ends up inside a tree trunk
    print('trees', pg.evaluate("""(()=>{const G=window.VAEL,GM=G.debug.GM,W=G.world; GM.teleport(-70,-30); const e=GM.spawnTemp('wolf',3,-100,-52,G.me.id); let inside=0, steps=0, moved=0, x0=e.x, z0=e.z;
      const hit=(x,z)=>{for(const a of W.cols.values()) for(let k=0;k<a.length;k+=3){ if(a[k+2]>.25 && Math.hypot(x-a[k],z-a[k+1])<a[k+2]*.6) return true;} return false};
      for(let i=0;i<260;i++){ G.me.hp=G.me.st.hp; GM.update(.05); if(!e.dead){steps++; if(hit(e.x,e.z)) inside++;} } moved=Math.hypot(e.x-x0,e.z-z0); return {steps, inside, moved:+moved.toFixed(1), near:+Math.hypot(e.x-G.me.x,e.z-G.me.z).toFixed(1)}})()"""))
    # 2) guards: enemies at the east gate get attacked by Roos and the gate guard without the hero doing anything
    print('guards', pg.evaluate("""(()=>{const G=window.VAEL,GM=G.debug.GM; for(const e of [...G.enemies.values()]) if(e.temp) e.hp=0; GM.teleport(8,0); const es=[GM.spawnTemp('gloomling',2,31,1,null), GM.spawnTemp('gloomling',2,30,-6,null)]; const hp0=es.map(e=>e.hp); let fought=0;
      for(let i=0;i<400;i++){ G.me.hp=G.me.st.hp; GM.update(.05); if(G.npcs.roos.fight) fought++; }
      return {hp0, hp:es.map(e=>Math.max(0,Math.round(e.hp))), dead:es.map(e=>!!e.dead), roosFoughtFrames:fought, roosBackAtPost:+Math.hypot(G.npcs.roos.x-25,G.npcs.roos.z-2).toFixed(1), guards:G.folk.filter(o=>o.guard).length}})()"""))
    print(errs[:4]); b.close()
