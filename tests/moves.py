# Stills of fighting moves -> /tmp/moves_<class>.jpg and a list of page errors.
# usage: python3 tests/moves.py '<query>' <class> 'a,a,a,s0,s1,s2' [frames after the trigger, default 8] [camera yaw offset] [camera distance]
#   a = basic attack (three in a row walk through the chain), s0..s2 = skill 1..3. An enemy dummy stands 2.2 m in front unless the query has nofoe.
import sys, base64, io
from PIL import Image
from playwright.sync_api import sync_playwright
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
q=sys.argv[1]; cls=sys.argv[2]; acts=sys.argv[3].split(','); fr=[int(v) for v in (sys.argv[4] if len(sys.argv)>4 else '8').split('/')]; yo=float(sys.argv[5]) if len(sys.argv)>5 else .9; cd=float(sys.argv[6]) if len(sys.argv)>6 else 5.2
W=int(sys.argv[7]) if len(sys.argv)>7 else 420; FULL=W>=600; CH=360 if FULL else 560; sheet=Image.new('RGB',(len(fr)*W,len(acts)*CH))
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); pg=b.new_page(viewport={'width':1280,'height':720}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' and 'peer' not in m.text.lower() and 'ERR_' not in m.text and 'Failed to load resource' not in m.text else None)
    pg.goto('http://localhost:8765/?'+q); pg.wait_for_function('window.VAEL && VAEL.debug && VAEL.debug.bootMs', timeout=110000); pg.evaluate('window.VAEL.debug.skip=true')
    pg.evaluate("""([cls,yo,cd])=>{const G=window.VAEL,R=G.debug.R,GM=G.debug.GM; const c=R.newChar('Papa',cls,0x2980b9,'easy',{origin:'forge',auto:true}); c.lvl=12; document.getElementById('title').classList.add('hidden'); G.startGame(c,null);
      G.hour=13; GM.teleport(40,30); G.me.ry=2.4; G.cam.yaw=2.4+yo; G.cam.pitch=.22; G.cam.dist=cd; G.cam.snap=true; for(let i=0;i<40;i++){GM.update(.03);} window.__foe=null; let best=null,bd=1e9; for (const e of G.enemies.values()) { const d=Math.hypot(e.x-40,e.z-30); if(d<bd&&!e.d.boss&&!e.d.fly){bd=d;best=e;} }
      for (const e of G.enemies.values()) if (e!==best) { e.x+=900; e.hx=(e.hx||0)+900; } if (best && !location.search.includes('nofoe')) { window.__foe=best; } for(let i=0;i<20;i++) GM.update(.03); G.debug.still(70,64,36); }""",[cls,yo,cd])
    n=0
    for a in acts:
        for k,f in enumerate(fr):
            url=pg.evaluate("""([a,f,first])=>{const G=window.VAEL,GM=G.debug.GM,me=G.me; if(first){ me.en=me.st.en; me.hp=me.st.hp; me.atkCd=0; for (const k in me.cds) me.cds[k]=0; me.ry=2.4; const e=window.__foe; if(e){ const far=location.search.includes('far')?7:2.3; e.x=me.x+Math.sin(2.4)*far; e.z=me.z+Math.cos(2.4)*far; e.hx=e.x; e.hz=e.z; e.hp=e.mhp=99999; e.dead=false; e.rooted=G.now+99; e.atkT=G.now+99; }
              if(a==='a') GM.attack(); else GM.useSkill(+a[1]); } return G.debug.still(f, 1280, 720); }""",[a,f if k==0 else f-fr[k-1],k==0])
            im=Image.open(io.BytesIO(base64.b64decode(url.split(',')[1]))); sheet.paste(im.resize((640,360)) if FULL else im.crop((640-W//2+30,110,640+W//2+30,670)),((n%len(fr))*W,(n//len(fr))*CH)); n+=1
        pg.evaluate("()=>{const G=window.VAEL; for(let i=0;i<(location.search.includes('gap')?45:8);i++) G.debug.GM.update(.03);}")
    sheet.save('/tmp/moves_%s.jpg'%cls,quality=88); print('errors:',errs[:6]); b.close()
