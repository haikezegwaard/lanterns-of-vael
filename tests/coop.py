import json
from playwright.sync_api import sync_playwright
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']
RUN="async (n)=>{const G=window.VAEL; for(let i=0;i<n;i++){ if(window.AUTO) window.AUTO(); G.debug.GM.update(.05); await new Promise(r=>setTimeout(r,4)); } }"
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); ctx=b.new_context(viewport={'width':1100,'height':620})
    A=ctx.new_page(); B=ctx.new_page(); logs=[]
    for nm,pg in (('A',A),('B',B)):
        pg.on('console', lambda m,nm=nm: logs.append(nm+' '+m.type+': '+m.text) if m.type=='error' else None)
        pg.on('pageerror', lambda e,nm=nm: logs.append(nm+' PAGEERROR: '+str(e)))
        pg.goto('http://localhost:8765/?net=bc'); pg.wait_for_function('window.VAEL && VAEL.debug && VAEL.debug.bootMs', timeout=90000); pg.evaluate('window.VAEL.debug.skip=true')
    code=A.evaluate("(()=>{const G=window.VAEL,R=G.debug.R; const c=R.newChar('Papa','warrior',0x2980b9,'normal'); c.lvl=3; document.getElementById('title').classList.add('hidden'); G.startGame(c,null); R.accept('m1'); R.credit('talk','bram'); return R.store.set.code})()")
    print('host code',code)
    A.wait_for_timeout(500)
    B.evaluate("(code)=>{const G=window.VAEL,R=G.debug.R; R.store.set.code='ZZZZ'; const c=R.newChar('Thije','mage',0xe67e22,'easy'); c.lvl=2; document.getElementById('title').classList.add('hidden'); G.startGame(c,code); R.accept('m1'); R.credit('talk','bram'); return 1}", code)
    for i in range(6):
        A.evaluate(RUN,10); B.evaluate(RUN,10)
    st=lambda pg: pg.evaluate("(()=>{const G=window.VAEL,n=G.debug.net; return {isHost:n.isHost, online:n.online, conns:n.conns.size, others:[...G.others.values()].map(o=>[o.name,o.lvl,Math.round(o.x),Math.round(o.z)]), enemies:G.enemies.size, alive:[...G.enemies.values()].filter(e=>!e.dead).length, hour:G.hour.toFixed(2)}})()")
    print('A',st(A)); print('B',st(B))
    # both go fight gloomlings; B attacks
    A.evaluate("(()=>{const G=window.VAEL; G.debug.GM.teleport(36,-14); window.AUTO=()=>{G.debug.GM.attack()}})()")
    B.evaluate("(()=>{const G=window.VAEL; G.debug.GM.teleport(40,-20); window.AUTO=()=>{G.debug.GM.attack(); if(Math.random()<.05)G.debug.GM.useSkill(0)}})()")
    for i in range(30):
        A.evaluate(RUN,10); B.evaluate(RUN,10)
    q=lambda pg: pg.evaluate("(()=>{const G=window.VAEL,me=G.me; return {hp:Math.round(me.hp), xp:me.c.xp, lvl:me.c.lvl, q:JSON.stringify(me.c.quests.m1), near:[...G.enemies.values()].filter(e=>Math.hypot(e.x-me.x,e.z-me.z)<25).map(e=>e.type+(e.dead?'†':':'+Math.round(e.hp))), others:[...G.others.values()].map(o=>[o.name,Math.round(o.x),Math.round(o.z),o.hp,o.mhp])}})()")
    print('A',q(A)); print('B',q(B))
    # co-op event started by the client
    A.evaluate("(()=>{const G=window.VAEL; G.debug.R.accept('c1'); G.debug.GM.teleport(31,4);})()")
    B.evaluate("(()=>{const G=window.VAEL; G.debug.R.accept('c1'); G.debug.GM.teleport(33,6); G.debug.GM.startDefend();})()")
    for i in range(140):
        A.evaluate(RUN,10); B.evaluate(RUN,10)
        if i%35==34: print('ev', A.evaluate("JSON.stringify(window.VAEL.ev)"), B.evaluate("JSON.stringify(window.VAEL.ev)"), A.evaluate("window.VAEL.me.down"), B.evaluate("window.VAEL.me.down"))
    print('A c1', A.evaluate("JSON.stringify([window.VAEL.me.c.quests.c1, window.VAEL.me.c.lvl])"), 'B c1', B.evaluate("JSON.stringify([window.VAEL.me.c.quests.c1, window.VAEL.me.c.lvl])"))
    A.bring_to_front(); A.wait_for_timeout(100); None
    B.bring_to_front(); B.wait_for_timeout(100); None
    # host leaves -> client falls back to own world
    A.evaluate("window.VAEL.exitToTitle()"); B.wait_for_timeout(600); B.evaluate(RUN,5)
    print('B after host left',st(B))
    for l in logs[:20]: print(l[:400])
    b.close()
