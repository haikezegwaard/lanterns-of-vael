# The stroll and the run of a hero seen from the front, four moments each -> /tmp/gait_<class>.jpg
# usage: python3 tests/gaitlook.py '<query>' <class> [yaw offset of the hero, default 3.14 = facing the camera]
import sys, base64, io
from PIL import Image
from playwright.sync_api import sync_playwright
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
q=sys.argv[1]; cls=sys.argv[2]; yo=float(sys.argv[3]) if len(sys.argv)>3 else 0
W=300; sheet=Image.new('RGB',(8*W,560))
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); pg=b.new_page(viewport={'width':1280,'height':720}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://localhost:8765/?'+q); pg.wait_for_function('window.VAEL && VAEL.debug && VAEL.debug.bootMs', timeout=110000); pg.evaluate('window.VAEL.debug.skip=true')
    pg.evaluate("""([cls,yo])=>{const G=window.VAEL,R=G.debug.R,GM=G.debug.GM; const c=R.newChar('Papa',cls,0x2980b9,'easy',{origin:'forge',auto:true}); c.lvl=6; document.getElementById('title').classList.add('hidden'); G.startGame(c,null);
      G.hour=13; GM.teleport(3,9); G.cam.yaw=2.4; G.cam.pitch=.1; G.cam.dist=4.2; G.cam.snap=true; for (const e of G.enemies.values()) { e.x+=900; e.hx=(e.hx||0)+900; } for(let i=0;i<40;i++){GM.update(.03);} G.debug.still(70,64,36); G.me.ry=2.4+yo; G.me.model.rotation.y=2.4+yo; window.__yo=yo; }""",[cls,yo])
    n=0
    for walk in (True, False):
        for k in range(4):
            url=pg.evaluate("""([walk,k])=>{const G=window.VAEL,me=G.me,u=me.model.userData; const dur=walk?1.0:.7083; const st=dur/4/6; for(let i=0;i<(k===0?40:6);i++){ u.acc=0; u.fr=0; u.anim(k===0&&i<34?.05:st/ (walk?1:1.2*1), {moving:true, walk, walkRate:1, runRate:1.2}); } me.model.updateMatrixWorld(true);
              const rd=G.debug.renderer; return G.debug.still(0,1280,720); }""",[walk,k])
            im=Image.open(io.BytesIO(base64.b64decode(url.split(',')[1]))); sheet.paste(im.crop((640-W//2,150,640+W//2,710)),(n*W,0)); n+=1
    sheet.save('/tmp/gait_%s.jpg'%cls,quality=88); print('errors:',errs[:4]); b.close()
