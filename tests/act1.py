# Step 1 of the story plan: Fenna's guide, the sparks job, trust-gated villager threads and what they leave behind, a Lantern that flickers (two players).
from playwright.sync_api import sync_playwright
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']
RUN="async (n)=>{const G=window.VAEL; for(let i=0;i<n;i++){ if(window.AUTO) window.AUTO(); G.debug.GM.update(.05); await new Promise(r=>setTimeout(r,4)); } }"
INTER="(k)=>{const G=window.VAEL; const it=G.inter.filter(i=>i.kind===k && (!i.ok||i.ok())).sort((a,b)=>Math.hypot(a.x-G.me.x,a.z-G.me.z)-Math.hypot(b.x-G.me.x,b.z-G.me.z))[0]; if(!it||Math.hypot(it.x-G.me.x,it.z-G.me.z)>it.r+1.5) return 'none'; const l=it.label(); it.on(); return l}"
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); ctx=b.new_context(viewport={'width':1100,'height':620}); A=ctx.new_page(); B=ctx.new_page(); logs=[]
    for nm,pg in (('A',A),('B',B)):
        pg.on('pageerror', lambda e,nm=nm: logs.append(nm+' PAGEERROR: '+str(e)))
        pg.goto('http://localhost:8765/?net=bc&festival=off&season=summer'); pg.wait_for_function('window.VAEL && VAEL.debug && VAEL.debug.bootMs', timeout=90000); pg.evaluate('window.VAEL.debug.skip=true')
    code=A.evaluate("(()=>{const G=window.VAEL,R=G.debug.R; const c=R.newChar('Papa','warrior',0x2980b9,'easy',{origin:'forge',auto:true}); c.lvl=11; R.autoSpend(c); document.getElementById('title').classList.add('hidden'); G.startGame(c,null); return R.store.set.code})()")
    A.wait_for_timeout(400)
    B.evaluate("(code)=>{const G=window.VAEL,R=G.debug.R; R.store.set.code='ZZZZ'; const c=R.newChar('Kleine','ranger',0xe67e22,'easy',{origin:'hunt',auto:true}); c.lvl=6; R.autoSpend(c); document.getElementById('title').classList.add('hidden'); G.startGame(c,code)}", code)
    for i in range(5): A.evaluate(RUN,10); B.evaluate(RUN,10)
    g="VAEL.debug.ST.guide()"
    print('guide idle  :', B.evaluate(g))
    B.evaluate("VAEL.debug.R.accept('m1')"); print('guide m1.0  :', B.evaluate(g))
    B.evaluate("VAEL.debug.R.credit('talk','bram')"); print('guide m1.1  :', B.evaluate(g))
    # the sparks job (B)
    print('f1 status', B.evaluate("VAEL.debug.R.qStatus('f1')")); B.evaluate("(()=>{const R=VAEL.debug.R; R.accept('f1'); VAEL.me.c.track='f1'})()"); print('guide f1    :', B.evaluate(g))
    spots=B.evaluate("VAEL.debug.A1.sparkSpots().map(p=>[p.x,p.z])"); print('spots', [[round(x),round(z)] for x,z in spots])
    for k in range(3):
        B.evaluate("([x,z])=>VAEL.debug.GM.teleport(x+1,z+1)", spots[k]); B.evaluate(RUN,4); print(' call', B.evaluate(INTER,'spark'))
    for i in range(3): A.evaluate(RUN,8); B.evaluate(RUN,8)
    print('carried', B.evaluate("[VAEL.me.sparks, VAEL.me.sparkM&&VAEL.me.sparkM.children.length]"), 'A sees', A.evaluate("[...VAEL.others.values()].map(o=>[o.sparks, o.sparkM&&o.sparkM.children.length])"), 'gloomlings after B', A.evaluate("[...VAEL.enemies.values()].filter(e=>e.temp).length"))
    B.evaluate("VAEL.debug.GM.teleport(2,3)"); B.evaluate(RUN,4); print('home', B.evaluate(INTER,'sparkhome'), B.evaluate("[VAEL.debug.R.isReady('f1'), VAEL.me.sparks]"))
    # trust gate + thread + world effect (A): Bram's thread
    print('t2 before', A.evaluate("VAEL.debug.R.qStatus('t2')"), A.evaluate("(()=>{const G=VAEL,R=G.debug.R,c=G.me.c; for(const q of ['m1','m2','m3','m4','m5']) c.done[q]=1; c.trust.bram=6; c.trust.mara=6; return [R.qStatus('t2'), R.qStatus('t1'), R.npcQuests('bram').map(q=>q.id+':'+q.st)]})()"))
    A.evaluate("(()=>{const G=VAEL,R=G.debug.R,c=G.me.c; R.accept('t2'); c.mats.ore=6; c.track='t2'; G.debug.GM.teleport(-15,104)})()"); A.evaluate(RUN,4); print('guide t2    :', A.evaluate(g)); print('forge', A.evaluate(INTER,'oldforge'), A.evaluate("VAEL.debug.R.isReady('t2')"))
    A.evaluate("VAEL.debug.R.complete('t2')")
    for i in range(3): A.evaluate(RUN,8); B.evaluate(RUN,8)
    grp="VAEL.world.dyn.filter(g=>g.on).map(g=>g.name).join('+')"
    print('world A', A.evaluate(grp), '| B', B.evaluate(grp))
    A.evaluate("(()=>{const G=VAEL,R=G.debug.R,c=G.me.c; R.accept('t1'); c.mats.moonpetal=3; G.debug.GM.teleport(31,-103)})()"); A.evaluate(RUN,4); print('cairn', A.evaluate(INTER,'cairn')); A.evaluate("VAEL.debug.R.complete('t1')")
    # a Lantern flickers: host lights the wood lantern in the chronicle, dusk comes
    A.evaluate("(()=>{const G=VAEL; G.debug.CO.deed({k:'lit',l:'wood'}); G.hour=18.9; Math.random=()=>.3})()")
    for i in range(4): A.evaluate(RUN,8); B.evaluate(RUN,8)
    print('dim A', A.evaluate("JSON.stringify(VAEL.dim)"), 'B', B.evaluate("JSON.stringify(VAEL.dim)"), '| gloom at lantern', A.evaluate("VAEL.debug.GM.gloomAt(-104,-40).toFixed(2)"))
    print('guide dim   :', B.evaluate(g))
    for pg in (A,B): pg.evaluate("(()=>{VAEL.debug.GM.teleport(-102,-38); window.AUTO=()=>VAEL.debug.GM.attack()})()")
    for i in range(60):
        A.evaluate(RUN,10); B.evaluate(RUN,10)
        if i%19==18: print('  tend', A.evaluate("VAEL.dim&&VAEL.dim.p.toFixed(2)"), B.evaluate("VAEL.dim&&VAEL.dim.p.toFixed(2)"), 'label', B.evaluate("VAEL.inter.find(i=>i.kind==='lantern'&&i.id==='wood').label()"), 'foes', A.evaluate("[...VAEL.enemies.values()].filter(e=>e.temp&&!e.dead).length"), 'hp', A.evaluate("Math.round(VAEL.me.hp)"), B.evaluate("Math.round(VAEL.me.hp)"))
    print('after', A.evaluate("[JSON.stringify(VAEL.dim), VAEL.me.c.tended]"), B.evaluate("[JSON.stringify(VAEL.dim), VAEL.me.c.tended]"))
    # motive after the verdict
    print('verdict', A.evaluate("(()=>{const G=VAEL,ST=G.debug.ST,CO=G.debug.CO; CO.deed({k:'lit',l:'crest'}); return ST.judge(CO.culprit(),'kind')})()")[:330])
    # screenshots: Bram's lantern at night, the cairn
    for nm,(x,z,yaw,h) in {'bram':(-8,13,.6,21.5),'cairn':(33,-101,.5,20.5)}.items():
        A.evaluate("([x,z,yaw,h])=>{const G=VAEL; window.AUTO=null; G.hour=h; G.debug.GM.teleport(x,z); G.cam.yaw=yaw; G.cam.pitch=.3; G.cam.dist=9; G.cam.snap=true; for(let i=0;i<20;i++)G.debug.GM.update(.05)}",[x,z,yaw,h])
        A.bring_to_front(); A.evaluate("VAEL.debug.skip=false"); A.wait_for_timeout(2500); A.screenshot(path=f'/tmp/a1_{nm}.png'); A.evaluate("VAEL.debug.skip=true")
    A.evaluate("VAEL.debug.UI.open('quests')"); A.wait_for_timeout(300); A.screenshot(path='/tmp/a1_guide.png')
    for l in logs[:12]: print(l[:300])
    b.close()
