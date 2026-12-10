from playwright.sync_api import sync_playwright
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); ctx=b.new_context(viewport={'width':900,'height':500}); A=ctx.new_page(); B=ctx.new_page(); errs=[]
    for pg in (A,B):
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto('http://localhost:8765/?net=bc&festival=off'); pg.wait_for_function('window.VAEL && VAEL.debug && VAEL.debug.bootMs', timeout=90000); pg.evaluate('window.VAEL.debug.skip=true')
    code=A.evaluate("(()=>{const G=window.VAEL,R=G.debug.R; const c=R.newChar('Papa','warrior',0x2980b9,'easy',{origin:'forge',auto:true}); document.getElementById('title').classList.add('hidden'); G.startGame(c,null); return R.store.set.code})()")
    A.wait_for_timeout(400)
    B.evaluate("(code)=>{const G=window.VAEL,R=G.debug.R; R.store.set.code='ZZZZ'; const c=R.newChar('Thije','mage',0xe67e22,'easy',{origin:'book',auto:true}); document.getElementById('title').classList.add('hidden'); G.startGame(c,code)}", code)
    RUN="async (n)=>{const G=window.VAEL; for(let i=0;i<n;i++){ G.debug.GM.update(.05); await new Promise(r=>setTimeout(r,4)); } }"
    st="(()=>{const G=window.VAEL,SN=G.debug.SN; return [G.day, SN.season(), G.world.dyn.filter(g=>g.on).map(g=>g.name).join('+'), document.getElementById('season').textContent, G.world.lookT.snow, G.folk.filter(o=>o.when&&o.model.visible).length]})()"
    for i in range(4): A.evaluate(RUN,10); B.evaluate(RUN,10)
    print('start', A.evaluate(st), B.evaluate(st))
    for d in range(4):
        A.evaluate("(()=>{const G=window.VAEL; G.day+=2; G.hour=23.99})()")
        for i in range(5): A.evaluate(RUN,10); B.evaluate(RUN,10)
        print('host', A.evaluate(st), 'guest', B.evaluate(st), A.evaluate("document.querySelector('#banner')&&document.querySelector('#banner').textContent"))
    print('saved day', A.evaluate("(()=>{VAEL.debug.R.saveStore(); return VAEL.me.c.day})()"), errs[:4]); b.close()
