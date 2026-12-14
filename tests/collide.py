# Walk straight at things and report how close the hero gets to their middle (metres). Small numbers = you can walk through.
import sys, json
from playwright.sync_api import sync_playwright
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
T={'new house Brindel':(27,27,'box'),'old house':(15,13,'box'),'Harrowmere house':(289,9,'box'),'hamlet house':(85,-16,'box'),'windmill':(-38,19,'col'),'stall':(3.6,-12.4,'box'),'star-post':(274,18,'col'),'lamp post':(22,7,'col'),'well':(92,-22,'col'),'dummy':(34,-12.6,'col'),'boat':(248.6,37.6,'box'),'fence':(31.5,-11.5,'box'),'pier post':(244,34,'-'),'wardrobe stall':(-14.9,-7.7,'box'),'bench':(-6.6,-4.2,'box')}
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); pg=b.new_page(viewport={'width':900,'height':500}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://localhost:8765/?'+(sys.argv[1] if len(sys.argv)>1 else 'festival=off&season=summer')); pg.wait_for_function('window.VAEL && VAEL.debug && VAEL.debug.bootMs', timeout=110000); pg.evaluate('window.VAEL.debug.skip=true')
    pg.evaluate("(()=>{const G=window.VAEL,R=G.debug.R; const c=R.newChar('Papa','warrior',0x2980b9,'easy',{origin:'forge',auto:true}); c.lvl=12; document.getElementById('title').classList.add('hidden'); G.startGame(c,null); for(let i=0;i<10;i++)G.debug.GM.update(.05)})()")
    r=pg.evaluate("""(T)=>{const G=VAEL,GM=G.debug.GM, out={}; const go=(tx,tz,a)=>{ GM.teleport(tx+Math.sin(a)*7, tz+Math.cos(a)*7); let m=99; for(let i=0;i<70;i++){ const d=Math.atan2(tx-G.me.x,tz-G.me.z); G.cam.yaw=d+Math.PI; G.input.x=0; G.input.y=1; G.me.hp=G.me.st.hp; GM.update(.05); m=Math.min(m,Math.hypot(G.me.x-tx,G.me.z-tz)); } G.input.y=0; return +m.toFixed(2)};
      for(const k in T){ const [x,z]=T[k]; out[k]=[go(x,z,0),go(x,z,1.57),go(x,z,3.14),go(x,z,4.71)]; }
      // people: a named villager, a passer-by, a tree on the island and one on the mainland
      const n=G.npcs.bram; out['npc Bram']=[go(n.x,n.z,0),go(n.x,n.z,2)]; const f=G.folk.find(o=>o.model.visible&&!o.guard)||G.folk[0]; out['folk']=[go(f.x,f.z,1)];
      const tree=(x0,z0)=>{ let best=null,bd=1e9; for(const a of G.world.cols.values()) for(let k=0;k<a.length;k+=3){ const d=Math.hypot(a[k]-x0,a[k+1]-z0); if(d<bd&&a[k+2]>.3){bd=d;best=[a[k],a[k+1]];} } return best; };
      const t1=tree(-80,-30), t2=tree(320,-60); out['tree island']=[go(t1[0],t1[1],0),go(t1[0],t1[1],2)]; out['tree mainland']=[go(t2[0],t2[1],0),go(t2[0],t2[1],2)];
      return out}""", T)
    for k,v in r.items(): print(f'{k:20s}', v)
    print(errs[:3]); b.close()
