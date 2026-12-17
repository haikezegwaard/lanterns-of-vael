# The dragon model on the ground and in the air, from four sides -> /tmp/dragon.jpg     usage: python3 tests/dragon.py '<query>' [colour as hex]
import sys, base64, io
from PIL import Image
from playwright.sync_api import sync_playwright
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
q=sys.argv[1]; col=int(sys.argv[2],16) if len(sys.argv)>2 else 0xd0432a
views=[('ground',0,.9,0),('ground',0,-2.3,0),('air',3,.9,7),('air',3,3.14,3),('air',3,-1.9,13),('air',3,0,10)]
sheet=Image.new('RGB',(3*640,2*400))
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); pg=b.new_page(viewport={'width':1280,'height':720}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('console', lambda m: errs.append(m.text[:300]) if m.type=='error' and 'peer' not in m.text.lower() and 'ERR_' not in m.text and 'Failed to load resource' not in m.text else None)
    pg.goto('http://localhost:8765/?'+q); pg.wait_for_function('window.VAEL && VAEL.debug && VAEL.debug.bootMs', timeout=110000); pg.evaluate('window.VAEL.debug.skip=true')
    pg.evaluate("""(col)=>{const G=window.VAEL,R=G.debug.R,GM=G.debug.GM; const c=R.newChar('Papa','warrior',0x2980b9,'easy',{origin:'forge',auto:true}); document.getElementById('title').classList.add('hidden'); G.startGame(c,null);
      G.hour=13; GM.teleport(48,36); for (const e of G.enemies.values()) { e.x+=900; e.hx=(e.hx||0)+900; } for(let i=0;i<30;i++) GM.update(.03); G.debug.still(70,64,36);
      const d=G.debug.MD.makeDragon(col); window.__d=d; G.scene.add(d); }""",col)
    for i,(mode,up,yaw,steps) in enumerate(views):
        url=pg.evaluate("""([mode,up,yaw,steps])=>{const G=window.VAEL,me=G.me,d=window.__d; const fx=Math.sin(2.4), fz=Math.cos(2.4); const X=me.x, Z=me.z; me.model.visible=false; d.position.set(X, G.debug.height(X,Z)+up, Z); d.rotation.y=2.4+yaw;
          for(let k=0;k<60+steps;k++) d.userData.anim(.03,{fly:mode==='air'?1:0,speed:.4,fire:mode==='air'&&steps===3?1:0}); d.updateMatrixWorld(true); me.ry=2.4+Math.PI; G.cam.yaw=2.4; G.cam.pitch=.2; G.cam.dist=6.5; G.cam.snap=true; return G.debug.still(2,1280,720); }""",[mode,up,yaw,steps])
        im=Image.open(io.BytesIO(base64.b64decode(url.split(',')[1]))); sheet.paste(im.crop((0,0,1280,720)).resize((640,360)).crop((0,0,640,400)),((i%3)*640,(i//3)*400))
    sheet.save('/tmp/dragon.jpg',quality=88); print('errors:',errs[:5]); b.close()
