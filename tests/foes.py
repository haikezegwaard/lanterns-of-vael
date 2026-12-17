# Enemy models side by side, standing / running / striking -> /tmp/foes.jpg
# usage: python3 tests/foes.py '<query>' 'gloomling,mireling,ashling' [camera distance] [spacing] [metres further from the camera]   (query with 'one': standing only)
import sys, base64, io
from PIL import Image
from playwright.sync_api import sync_playwright
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
q=sys.argv[1]; types=sys.argv[2].split(','); cd=float(sys.argv[3]) if len(sys.argv)>3 else 6; sp=float(sys.argv[4]) if len(sys.argv)>4 else 1.8; ahead=float(sys.argv[5]) if len(sys.argv)>5 else 0
sheet=Image.new('RGB',(1280,3*520))
rows=['idle','run','attack'] if 'one' not in q else ['idle']
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); pg=b.new_page(viewport={'width':1280,'height':720}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('console', lambda m: errs.append(m.text[:300]) if m.type=='error' and 'peer' not in m.text.lower() and 'ERR_' not in m.text and 'Failed to load resource' not in m.text else None)
    pg.goto('http://localhost:8765/?'+q); pg.wait_for_function('window.VAEL && VAEL.debug && VAEL.debug.bootMs', timeout=110000); pg.evaluate('window.VAEL.debug.skip=true')
    pg.evaluate("""([types,cd,sp,ahead])=>{const G=window.VAEL,R=G.debug.R,GM=G.debug.GM; const c=R.newChar('Papa','warrior',0x2980b9,'easy',{origin:'forge',auto:true}); document.getElementById('title').classList.add('hidden'); G.startGame(c,null);
      G.hour=13; if (cd>8) GM.teleport(40,30); else GM.teleport(3,9); const me=G.me; const defs={}; for (const e of G.enemies.values()) if(!defs[e.type]) defs[e.type]=e.d; for (const e of G.enemies.values()) { e.x+=900; e.hx=(e.hx||0)+900; }
      for(let i=0;i<30;i++) GM.update(.03); G.debug.still(70,64,36); me.model.visible=false; G.cam.yaw=2.4; G.cam.pitch=.12; G.cam.dist=cd; G.cam.snap=true;
      const yaw=2.4, fx=Math.sin(yaw), fz=Math.cos(yaw), rx=Math.cos(yaw), rz=-Math.sin(yaw); window.__foes=types.map((t,i)=>{ const d=defs[t]; if(!d) throw new Error('no enemy '+t+' in '+Object.keys(defs)); const m=G.debug.MD.makeEnemyModel(d); const o=(i-(types.length-1)/2)*sp*(d.scale||1>1?1:1); const X=me.x+rx*o+fx*ahead, Z=me.z+rz*o+fz*ahead; m.position.set(X, G.debug.height(X,Z), Z); m.rotation.y=yaw+Math.PI+(i-(types.length-1)/2)*.12; G.scene.add(m); return m; }); me.model.position.y=-50; }""",[types,cd,sp,ahead])
    for row,mode in enumerate(rows):
        url=pg.evaluate("""(mode)=>{const G=window.VAEL; for(const m of window.__foes){ const u=m.userData; if(mode==='attack') u.attack(); for(let i=0;i<(mode==='attack'?7:14);i++){ u.acc=0; u.fr=0; u.anim(.03,{moving:mode==='run',dead:false}); } m.updateMatrixWorld(true);} G.me.model.visible=false; const url=G.debug.still(0,1280,720); return url; }""",mode)
        im=Image.open(io.BytesIO(base64.b64decode(url.split(',')[1]))); sheet.paste(im.crop((0,100,1280,620)) if cd>8 else im.crop((320,230,960,490)).resize((1280,520)),(0,row*520))
    sheet.crop((0,0,1280,len(rows)*520)).save('/tmp/foes.jpg',quality=88); print('errors:',errs[:5]); b.close()
