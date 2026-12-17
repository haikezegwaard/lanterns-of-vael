# Two players: each sees the other's dragon, the host's enemies leave a flying guest alone, and dragon fire from the guest hurts.
import json
from playwright.sync_api import sync_playwright
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']
RUN="async (n)=>{const G=window.VAEL; for(let i=0;i<n;i++){ G.debug.GM.update(.05); await new Promise(r=>setTimeout(r,4)); } }"
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); ctx=b.new_context(viewport={'width':1100,'height':620}); A=ctx.new_page(); B=ctx.new_page(); logs=[]
    for nm,pg in (('A',A),('B',B)):
        pg.on('console', lambda m,nm=nm: logs.append(nm+' '+m.type+': '+m.text) if m.type=='error' and 'peer' not in m.text.lower() and 'Failed to load' not in m.text else None)
        pg.on('pageerror', lambda e,nm=nm: logs.append(nm+' PAGEERROR: '+str(e)))
        pg.goto('http://localhost:8765/?net=bc&q=low&festival=off'); pg.wait_for_function('window.VAEL && VAEL.debug && VAEL.debug.bootMs', timeout=90000); pg.evaluate('window.VAEL.debug.skip=true')
    code=A.evaluate("(()=>{const G=window.VAEL,R=G.debug.R; const c=R.newChar('Papa','warrior',0x2980b9,'easy'); c.lvl=6; document.getElementById('title').classList.add('hidden'); G.startGame(c,null); return R.store.set.code})()")
    A.wait_for_timeout(500)
    B.evaluate("(code)=>{const G=window.VAEL,R=G.debug.R; R.store.set.code='ZZZZ'; const c=R.newChar('Thije','mage',0xe67e22,'easy'); c.lvl=6; document.getElementById('title').classList.add('hidden'); G.startGame(c,code); return 1}", code)
    both=lambda n: [(A.evaluate(RUN,10), B.evaluate(RUN,10)) for _ in range(n)]
    both(6)
    A.evaluate("(()=>{window.VAEL.debug.GM.teleport(58,-14)})()"); B.evaluate("(()=>{window.VAEL.debug.GM.teleport(60,-12)})()"); both(4)
    B.evaluate("(()=>{window.VAEL.debug.GM.toggleDragon()})()"); both(12)
    seeB=A.evaluate("(()=>{const o=[...window.VAEL.others.values()][0]; return {alt:+(o.alt||0).toFixed(1), dragon:!!(o.dragon&&o.dragon.visible), y:+o.y.toFixed(1)}})()")
    hpB=B.evaluate("Math.round(window.VAEL.me.hp)"); both(20); hpB2=B.evaluate("Math.round(window.VAEL.me.hp)")
    tg=A.evaluate("(()=>{const G=window.VAEL, id=[...G.others.values()][0].id; return [...G.enemies.values()].filter(e=>e.target===id).length})()")
    hp0=A.evaluate("(()=>{const G=window.VAEL; return [...G.enemies.values()].filter(e=>!e.dead&&Math.hypot(e.x-58,e.z+14)<30).reduce((a,e)=>a+e.hp,0)})()")
    for i in range(8):
        B.evaluate("(()=>{window.VAEL.input.attack=true})()"); both(2)
    B.evaluate("(()=>{window.VAEL.input.attack=false})()"); both(4)
    hp1=A.evaluate("(()=>{const G=window.VAEL; return [...G.enemies.values()].filter(e=>!e.dead&&Math.hypot(e.x-58,e.z+14)<30).reduce((a,e)=>a+e.hp,0)})()")
    A.evaluate("(()=>{window.VAEL.debug.GM.toggleDragon()})()"); both(12); seeA=B.evaluate("(()=>{const o=[...window.VAEL.others.values()][0]; return {alt:+(o.alt||0).toFixed(1), dragon:!!(o.dragon&&o.dragon.visible)}})()")
    B.evaluate("(()=>{const G=window.VAEL; G.me.x=60; G.me.z=-12; G.debug.GM.toggleDragon()})()"); both(14); landed=A.evaluate("(()=>{const o=[...window.VAEL.others.values()][0]; return {alt:+(o.alt||0).toFixed(1), dragon:!!(o.dragon&&o.dragon.visible)}})()")
    print(json.dumps({'A sees B flying':seeB,'B hp in the air':[hpB,hpB2],'enemies targeting B':tg,'enemy hp before/after fire':[hp0,hp1],'B sees A flying':seeA,'A sees B landed':landed}))
    for l in logs[:10]: print(l[:300])
    b.close()
