import json
from playwright.sync_api import sync_playwright
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--autoplay-policy=no-user-gesture-required']
RUN="async (n)=>{const G=window.VAEL; for(let i=0;i<n;i++){ if(window.AUTO) window.AUTO(); G.debug.GM.update(.05); await new Promise(r=>setTimeout(r,4)); } }"
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); ctx=b.new_context(viewport={'width':1100,'height':620})
    A=ctx.new_page(); B=ctx.new_page(); logs=[]
    for nm,pg in (('A',A),('B',B)):
        pg.on('console', lambda m,nm=nm: logs.append(nm+' '+m.type+': '+m.text) if m.type=='error' else None)
        pg.on('pageerror', lambda e,nm=nm: logs.append(nm+' PAGEERROR: '+str(e)))
        pg.goto('http://localhost:8765/?net=bc&season=christmas'); pg.wait_for_function('window.VAEL && VAEL.debug && VAEL.debug.bootMs', timeout=90000); pg.evaluate('window.VAEL.debug.skip=true')
    code=A.evaluate("(()=>{const G=window.VAEL,R=G.debug.R; const c=R.newChar('Papa','warrior',0x2980b9,'easy',{origin:'forge',auto:true}); c.lvl=4; R.autoSpend(c); document.getElementById('title').classList.add('hidden'); G.startGame(c,null); return R.store.set.code})()")
    A.wait_for_timeout(500)
    B.evaluate("(code)=>{const G=window.VAEL,R=G.debug.R; R.store.set.code='ZZZZ'; const c=R.newChar('Thije','mage',0xe67e22,'easy',{origin:'book',auto:true}); c.lvl=3; R.autoSpend(c); document.getElementById('title').classList.add('hidden'); G.startGame(c,code); return 1}", code)
    for i in range(6): A.evaluate(RUN,10); B.evaluate(RUN,10)
    # chat
    A.evaluate("VAEL.debug.GM.chat('follow')"); B.evaluate("VAEL.debug.GM.chat(null,'Ik zie een ster bij de herberg!')")
    for i in range(2): A.evaluate(RUN,5); B.evaluate(RUN,5)
    print('chat A', A.evaluate("[...document.querySelectorAll('#chatlog .cl')].map(e=>e.textContent)"), 'B', B.evaluate("[...document.querySelectorAll('#chatlog .cl')].map(e=>e.textContent)"))
    # quest w1
    qs="(()=>{const G=window.VAEL,R=G.debug.R; return [R.qStatus('w1'), R.qStatus('w2')]})()"
    print('status', A.evaluate(qs))
    for pg in (A,B): pg.evaluate("(()=>{const G=window.VAEL,R=G.debug.R; R.accept('w1'); G.debug.GM.teleport(-82,-32)})()")
    for i in range(2): A.evaluate(RUN,5); B.evaluate(RUN,5)
    inter="(k)=>{const G=window.VAEL; const it=G.inter.find(i=>i.kind===k && (!i.ok||i.ok()) && Math.hypot(i.x-G.me.x,i.z-G.me.z)<i.r+1); if(!it) return 'none'; it.on(); return it.label()}"
    print('B takes fir', B.evaluate(inter,'fir'))
    for i in range(3): A.evaluate(RUN,5); B.evaluate(RUN,5)
    print('wolves A', A.evaluate("[...VAEL.enemies.values()].filter(e=>e.temp).map(e=>e.type+':'+e.target)"), 'B', B.evaluate("[...VAEL.enemies.values()].filter(e=>e.temp).length"), 'A sees carry', A.evaluate("[...VAEL.others.values()].map(o=>[o.carry,!!o.carryM])"), 'B obj', B.evaluate("JSON.stringify(VAEL.me.c.quests.w1)"))
    for pg in (A,B): pg.evaluate("window.AUTO=()=>{VAEL.debug.GM.attack()}")
    for i in range(25): A.evaluate(RUN,10); B.evaluate(RUN,10)
    print('wolves left', A.evaluate("[...VAEL.enemies.values()].filter(e=>e.temp&&!e.dead).length"), 'hp', A.evaluate("Math.round(VAEL.me.hp)"), B.evaluate("Math.round(VAEL.me.hp)"), B.evaluate("VAEL.me.down"))
    for pg in (A,B): pg.evaluate("window.AUTO=null; VAEL.debug.GM.teleport(4,-2)")
    for i in range(2): A.evaluate(RUN,5); B.evaluate(RUN,5)
    print('B stands', B.evaluate(inter,'stand'))
    for i in range(3): A.evaluate(RUN,10); B.evaluate(RUN,10)
    print('after tree', A.evaluate("(()=>{const G=window.VAEL,R=G.debug.R,S=G.debug.SE; return [S.tree(), R.isReady('w1'), JSON.stringify(G.me.c.quests.w1)]})()"), B.evaluate("(()=>{const G=window.VAEL,R=G.debug.R; return [R.isReady('w1'), [...G.others.values()].map(o=>o.carry)]})()"))
    for pg in (A,B): pg.evaluate("(()=>{const R=VAEL.debug.R; R.complete('w1'); R.accept('w2')})()")
    # decorations: A asks villagers through the dialog, B finds stars
    A.evaluate("VAEL.ui.dialog('bram')"); A.wait_for_timeout(200)
    print('bram opts', A.evaluate("[...document.querySelectorAll('#panel .opt')].map(e=>e.textContent)"))
    A.evaluate("[...document.querySelectorAll('#panel .opt')].find(e=>e.textContent.includes('🎄')).click()"); A.wait_for_timeout(200)
    print('say', A.evaluate("document.querySelector('#panel .say').textContent"))
    A.evaluate("VAEL.debug.UI.closePanel()")
    A.evaluate("(()=>{const S=VAEL.debug.SE; for(const n of ['mara','wil','joris','roos','tobias','hilde']) S.addOrn(n)})()")
    print('B stars', B.evaluate("(()=>{const G=window.VAEL,S=G.debug.SE; return S.starSpots().map(s=>[s.id, Math.round(s.x), Math.round(s.z), !!s.rm])})()"))
    for k in range(3):
        B.evaluate("(k)=>{const s=VAEL.debug.SE.starSpots()[k]; VAEL.debug.GM.teleport(s.x+1,s.z+1)}",k); B.evaluate(RUN,5); print(' star', B.evaluate(inter,'fstar'))
    for i in range(3): A.evaluate(RUN,10); B.evaluate(RUN,10)
    print('count', A.evaluate("VAEL.debug.SE.count()"), B.evaluate("VAEL.debug.SE.count()"), 'toasts A', A.evaluate("[...document.querySelectorAll('#toasts > *')].map(e=>e.textContent).slice(-3)"))
    json.dump({'code':code}, open('/tmp/ws.json','w'))
    # screenshots: A in the square, daytime
    for pg,nm in ((A,'a'),(B,'b')):
        pg.evaluate("(()=>{const G=window.VAEL; G.hour=13; G.debug.GM.teleport(1,4); G.me.ry=G.me.vry=2.6; G.cam.yaw=-.6; G.cam.snap=true})()")
    B.evaluate("VAEL.debug.GM.teleport(3,2)")
    for i in range(3): A.evaluate(RUN,10); B.evaluate(RUN,10)
    A.bring_to_front(); A.evaluate("VAEL.debug.GM.chat('look')"); A.evaluate(RUN,3); A.evaluate("VAEL.debug.skip=false"); A.wait_for_timeout(2500); A.screenshot(path='/tmp/ws1.png'); A.evaluate("VAEL.debug.skip=true")
    # the rest: stars indoors + light
    B.evaluate("(()=>{const S=VAEL.debug.SE; S.addOrn('s3'); S.addOrn('s4')})()")
    for i in range(3): A.evaluate(RUN,10); B.evaluate(RUN,10)
    print('count', A.evaluate("VAEL.debug.SE.count()"), 'A label', A.evaluate("(()=>{const G=VAEL; const it=G.inter.find(i=>i.kind==='tree'); return it.label()})()"))
    A.evaluate("VAEL.debug.GM.teleport(4,-2)"); A.evaluate(RUN,3); print('A lights', A.evaluate(inter,'tree'))
    for i in range(4): A.evaluate(RUN,10); B.evaluate(RUN,10)
    print('lit', A.evaluate("(()=>{const G=VAEL,R=G.debug.R,S=G.debug.SE; return [S.lit(), R.isReady('w2')]})()"), B.evaluate("(()=>{const G=VAEL,R=G.debug.R,S=G.debug.SE; return [S.lit(), R.isReady('w2')]})()"))
    print('gift', B.evaluate("(()=>{VAEL.debug.GM.teleport(4,-2); return VAEL.me.c.inv.length})()"), B.evaluate(inter,'tree'), B.evaluate("VAEL.me.c.inv.length"), B.evaluate(inter,'tree'), B.evaluate("VAEL.me.c.inv.length"))
    for pg in (A,B): pg.evaluate("VAEL.debug.R.complete('w2')")
    print('done', A.evaluate("(()=>{const c=VAEL.me.c; return [c.done.w1,c.done.w2,c.inv.map(i=>i.name||i.u).slice(-2)]})()"))
    A.evaluate("(()=>{const G=window.VAEL; G.hour=21.5; G.debug.GM.teleport(-2,6); G.cam.yaw=-.75; G.cam.snap=true})()")
    for i in range(3): A.evaluate(RUN,10); B.evaluate(RUN,10)
    A.bring_to_front(); A.evaluate("VAEL.debug.skip=false"); A.wait_for_timeout(2500); A.screenshot(path='/tmp/ws2.png'); A.evaluate("VAEL.debug.skip=true")
    # chat panel on B
    B.bring_to_front(); B.evaluate("VAEL.debug.UI.open('chat')"); B.wait_for_timeout(300); B.screenshot(path='/tmp/ws3.png')
    # audio: run the engine
    print('audio', A.evaluate("(async()=>{const a=VAEL.debug.AU; if(!a) return 'no AU'; try{ a.initAudio(); a.step('grass'); a.step('stone'); a.step('wood'); a.speak('bram',4); a.sfx('door'); a.setScene({place:'village',festive:true}); await new Promise(r=>setTimeout(r,1500)); a.setScene({place:'wild',night:true,combat:true}); await new Promise(r=>setTimeout(r,1200)); return 'ok' }catch(e){return 'ERR '+e.message+e.stack} })()"))
    for l in logs[:20]: print(l[:400])
    b.close()
