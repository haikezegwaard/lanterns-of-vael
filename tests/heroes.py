# Close-ups of the five hero classes side by side -> /tmp/heroes.jpg.  usage: python3 tests/heroes.py '<query>' [hour] [flip]
import sys, base64, io
from PIL import Image
from playwright.sync_api import sync_playwright
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
hour=float(sys.argv[2]) if len(sys.argv)>2 else 14; flip=False; CLS=sys.argv[3].split(',') if len(sys.argv)>3 else ['warrior','ranger','mage','druid','rogue']
sheet=Image.new('RGB',(5*400,700))
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); pg=b.new_page(viewport={'width':1280,'height':720}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    for i,cls in enumerate(CLS):
        run = '>' in cls; flip = '!' in cls; cls = cls.rstrip('!>')
        pg.goto('http://localhost:8765/?'+sys.argv[1]); pg.wait_for_function('window.VAEL && VAEL.debug && VAEL.debug.bootMs', timeout=110000); pg.evaluate('window.VAEL.debug.skip=true')
        url=pg.evaluate("""([cls,hour,flip,run])=>{const G=window.VAEL,R=G.debug.R,GM=G.debug.GM; const c=R.newChar('Papa',cls,0x2980b9,'easy',{origin:'forge',auto:true}); c.lvl=6; document.getElementById('title').classList.add('hidden'); G.startGame(c,null);
          G.hour=hour; GM.teleport(40,30); G.cam.yaw=2.4; G.cam.pitch=.06; G.cam.dist=3.1; G.cam.snap=true; G.me.ry=2.4+(flip?Math.PI:0); for(let i=0;i<50;i++){GM.update(.03); G.debug.FX&&0; G.me.ry=2.4+(flip?Math.PI:0);} for (const e of G.enemies) e.x+=500; G.debug.still(30); if(run){ for(let i=0;i<run;i++) G.me.model.userData.anim(.05,{moving:true}); G.me.model.updateMatrixWorld(true); } return G.debug.still(0)}""",[cls,hour,flip,(9 if run else 0)])
        im=Image.open(io.BytesIO(base64.b64decode(url.split(',')[1]))); sheet.paste(im.crop((440,10,840,710)),(i*400,0))
    sheet.save('/tmp/heroes.jpg',quality=90); print(errs[:3]); b.close()
