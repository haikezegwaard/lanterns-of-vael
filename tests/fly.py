# The dragon: take-off, flight speed, safety in the air, fire, landing, refusing to land on water; with pictures -> /tmp/fly.jpg
# usage: python3 tests/fly.py '<query>' [class]
import sys, base64, io, json
from PIL import Image
from playwright.sync_api import sync_playwright
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
q=sys.argv[1]; cls=sys.argv[2] if len(sys.argv)>2 else 'warrior'
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); pg=b.new_page(viewport={'width':1280,'height':720}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('console', lambda m: errs.append(m.text[:300]) if m.type=='error' and 'peer' not in m.text.lower() and 'ERR_' not in m.text and 'Failed to load resource' not in m.text else None)
    pg.goto('http://localhost:8765/?'+q); pg.wait_for_function('window.VAEL && VAEL.debug && VAEL.debug.bootMs', timeout=110000); pg.evaluate('window.VAEL.debug.skip=true')
    out=pg.evaluate("""(cls)=>{const G=window.VAEL,R=G.debug.R,GM=G.debug.GM; const c=R.newChar('Papa',cls,0xd0432a,'easy',{origin:'forge',auto:true}); c.lvl=8; document.getElementById('title').classList.add('hidden'); G.startGame(c,null);
      G.hour=13; GM.teleport(40,30); const me=G.me, I=G.input, step=n=>{for(let i=0;i<n;i++)GM.update(.03)}, o={}; step(30); G.debug.still(70,64,36);
      let foe=null,bd=1e9; for (const e of G.enemies.values()) { const d=Math.hypot(e.x-40,e.z-30); if(d<bd&&!e.d.boss&&!e.d.fly){bd=d;foe=e;} } for (const e of G.enemies.values()) if (e!==foe) { e.x+=900; e.hx=(e.hx||0)+900; }
      foe.x=me.x+2; foe.z=me.z+1; foe.hx=foe.x; foe.hz=foe.z; foe.sx=foe.x; foe.sz=foe.z; foe.hp=foe.mhp=5000; step(60); o.hpGroundLoss=Math.round(me.st.hp-me.hp); me.hp=me.st.hp;
      GM.toggleDragon(); o.mount=me.mount; G.cam.yaw=me.ry+Math.PI+.7; G.cam.snap=true; step(12); window.__s=[G.debug.still(1)]; step(110); o.alt=+me.alt.toFixed(1); o.y=+me.y.toFixed(1); const hp0=me.hp; step(100); o.hpAirLoss=Math.round(hp0-me.hp); o.foeTarget=foe.target||null;
      const x0=me.x,z0=me.z; I.x=0; I.y=1; step(100); o.speed=+(Math.hypot(me.x-x0,me.z-z0)/3).toFixed(1); I.sprint=true; const x1=me.x,z1=me.z; step(100); o.sprint=+(Math.hypot(me.x-x1,me.z-z1)/3).toFixed(1); I.sprint=false; window.__s.push(G.debug.still(1));
      G.cam.yaw+=1.9; G.cam.snap=true; I.x=.6; step(40); window.__s.push(G.debug.still(1)); I.x=0; I.y=0; step(60);
      foe.x=me.x+Math.sin(me.ry)*9; foe.z=me.z+Math.cos(me.ry)*9; foe.hx=foe.x; foe.hz=foe.z; foe.sx=foe.x; foe.sz=foe.z; foe.rooted=G.now+99; const fh=foe.hp; I.attack=true; step(8); I.attack=false; window.__s.push(G.debug.still(1)); step(20); window.__s.push(G.debug.still(1)); step(20); o.fireDamage=Math.round(fh-foe.hp); o.en=Math.round(me.en);
      GM.useSkill(0); GM.roll(); o.kindInAir=me.kind.split(/[#@]/)[0];
      const lake=[-60,0]; let wx=null; for(let a=0;a<400&&!wx;a++){ const x=me.x+Math.cos(a)*a*1.5, z=me.z+Math.sin(a)*a*1.5; if(G.debug.height(x,z)<-1.2) wx=[x,z]; } o.water=!!wx; if(wx){ me.x=wx[0]; me.z=wx[1]; step(30); GM.toggleDragon(); o.landOnWater=!me.mount; step(10); }
      GM.teleport(40,30); me.x=40; me.z=30; step(40); GM.toggleDragon(); o.landing=!me.mount; step(25); window.__s.push(G.debug.still(1)); step(120); o.altAfter=+me.alt.toFixed(2); o.dragonVisible=me.dragon.visible; o.yAfter=+(me.y-G.debug.height(me.x,me.z)).toFixed(2);
      I.y=1; const x2=me.x,z2=me.z; step(50); I.y=0; o.walkAfter=+(Math.hypot(me.x-x2,me.z-z2)/1.5).toFixed(1); return o; }""",cls)
    print(json.dumps(out))
    urls=pg.evaluate('window.__s'); sheet=Image.new('RGB',(3*640,2*360))
    for i,u in enumerate(urls[:6]):
        im=Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))); sheet.paste(im.resize((640,360)),((i%3)*640,(i//3)*360))
    sheet.save('/tmp/fly.jpg',quality=88); print('errors:',errs[:6]); b.close()
