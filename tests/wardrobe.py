# Ilse's wardrobe: trying on, buying, what the other player sees, screenshots of the fitting room (/tmp/wd_*.png)
from playwright.sync_api import sync_playwright
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']
RUN="async (n)=>{const G=window.VAEL; for(let i=0;i<n;i++){ G.debug.GM.update(.05); await new Promise(r=>setTimeout(r,4)); } }"
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); ctx=b.new_context(viewport={'width':1100,'height':620}); A=ctx.new_page(); B=ctx.new_page(); logs=[]
    for nm,pg in (('A',A),('B',B)):
        pg.on('pageerror', lambda e,nm=nm: logs.append(nm+' PAGEERROR: '+str(e)))
        pg.goto('http://localhost:8765/?net=bc&festival=off&season=summer'); pg.wait_for_function('window.VAEL && VAEL.debug && VAEL.debug.bootMs', timeout=90000); pg.evaluate('window.VAEL.debug.skip=true')
    code=A.evaluate("(()=>{const G=window.VAEL,R=G.debug.R; const c=R.newChar('Papa','warrior',0x2980b9,'easy',{origin:'forge',auto:true}); document.getElementById('title').classList.add('hidden'); G.startGame(c,null); return R.store.set.code})()")
    A.wait_for_timeout(400)
    B.evaluate("(code)=>{const G=window.VAEL,R=G.debug.R; R.store.set.code='ZZZZ'; const c=R.newChar('Kleine','mage',0xe67e22,'easy',{origin:'book',auto:true}); c.gold=30; document.getElementById('title').classList.add('hidden'); G.startGame(c,code)}", code)
    for i in range(5): A.evaluate(RUN,10); B.evaluate(RUN,10)
    for pg,(x,z) in ((A,(-10.5,-4.5)),(B,(-11.6,-5.6))): pg.evaluate("([x,z])=>{const G=VAEL; G.hour=13; G.debug.GM.teleport(x,z); G.me.ry=G.me.vry=2.2}",[x,z])
    for i in range(3): A.evaluate(RUN,8); B.evaluate(RUN,8)
    B.evaluate("VAEL.ui.dialog('ilse')"); B.wait_for_timeout(200); print('ilse opts', B.evaluate("[...document.querySelectorAll('#panel .opt')].map(e=>e.textContent)"), B.evaluate("document.querySelector('#panel .say').textContent")[:70])
    B.evaluate("[...document.querySelectorAll('#panel .opt')][0].click()"); B.wait_for_timeout(200)
    click="(txt)=>{const e=[...document.querySelectorAll('#panel button')].find(e=>e.textContent.startsWith(txt)); if(!e) return 'no '+txt; e.click(); return e.textContent}"
    shots=[('Wizard hat','Royal purple',"Knight's plate",'a'),('Cat ears','Red','Blue dress','b'),('Horned helm','Green','Guard armour','c'),('Crown','Travel cloak',"Archer's leathers",'d')]
    for hat,cape,outfit,nm in shots:
        print(' try', [B.evaluate(click,x) for x in (hat,cape,outfit)], '| buy button:', B.evaluate("[...document.querySelectorAll('#panel .row button')].pop().textContent"))
        B.evaluate(RUN,6); B.bring_to_front(); B.evaluate("VAEL.debug.skip=false"); B.wait_for_timeout(2600); B.screenshot(path=f'/tmp/wd_{nm}.png'); B.evaluate("VAEL.debug.skip=true")
    print('other player sees while trying:', A.evaluate("[...VAEL.others.values()].map(o=>o.lk)"))
    # too expensive -> pick cheap things and buy
    print(' poor', B.evaluate(click,'Buy and wear'), B.evaluate("[VAEL.me.c.gold, JSON.stringify(VAEL.me.c.look||null)]"))
    print(' cheap', [B.evaluate(click,x) for x in ('Cat ears','Blue','Blue dress')], B.evaluate("[...document.querySelectorAll('#panel .sw')][8].click()"), B.evaluate("[...document.querySelectorAll('#panel .row button')].pop().textContent"))
    B.evaluate(click,'Buy and wear'); 
    for i in range(4): A.evaluate(RUN,8); B.evaluate(RUN,8)
    print('bought', B.evaluate("[VAEL.me.c.gold, JSON.stringify(VAEL.me.c.look), VAEL.me.c.ward, VAEL.me.c.color.toString(16), !!VAEL.me.try]"), '| A sees', A.evaluate("[...VAEL.others.values()].map(o=>[o.lk, o.color.toString(16), !!o.model.userData.wornHat, !!o.model.userData.cape])"))
    # reopen: owned things are free now; undo reverts a try-on
    B.evaluate("VAEL.debug.UI.open('wardrobe')"); B.wait_for_timeout(200); print(' reopen', B.evaluate(click,'Crown'), B.evaluate("[...document.querySelectorAll('#panel .row button')].pop().textContent")); B.evaluate(click,'Never mind'); print(' after undo', B.evaluate("[JSON.stringify(VAEL.debug.GM.lookOf(VAEL.me.c)), !!VAEL.me.model.userData.wornHat]"))
    for i in range(3): A.evaluate(RUN,8); B.evaluate(RUN,8)
    A.evaluate("(()=>{const G=VAEL; G.cam.yaw=2.2+.3; G.cam.pitch=.2; G.cam.dist=6; G.cam.snap=true; for(let i=0;i<10;i++)G.debug.GM.update(.05)})()"); A.bring_to_front(); A.evaluate("VAEL.debug.skip=false"); A.wait_for_timeout(2600); A.screenshot(path='/tmp/wd_other.png')
    for l in logs[:10]: print(l[:300])
    b.close()
