import json
from playwright.sync_api import sync_playwright
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']
RUN="async (n)=>{const G=window.VAEL; for(let i=0;i<n;i++){ G.debug.GM.update(.05); await new Promise(r=>setTimeout(r,4)); } }"
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); ctx=b.new_context(viewport={'width':1000,'height':640})
    A=ctx.new_page(); B=ctx.new_page(); logs=[]
    for nm,pg in (('A',A),('B',B)):
        pg.on('console', lambda m,nm=nm: logs.append(nm+' '+m.type+': '+m.text) if m.type=='error' else None)
        pg.on('pageerror', lambda e,nm=nm: logs.append(nm+' PAGEERROR: '+str(e)))
        pg.goto('http://localhost:8765/?net=bc'); pg.wait_for_function('window.VAEL && VAEL.debug && VAEL.debug.bootMs', timeout=60000); pg.evaluate('window.VAEL.debug.skip=true')
    code=A.evaluate("(()=>{const G=window.VAEL,R=G.debug.R; const c=R.newChar('Papa','warrior',0x2980b9,'normal'); c.lvl=5; c.gold=200; c.potions=6; document.getElementById('title').classList.add('hidden'); G.startGame(c,null); for(const s of ['head','legs','weapon']) c.inv.push(G.debug.mk(s,5,2)); return R.store.set.code})()")
    A.wait_for_timeout(500)
    B.evaluate("(code)=>{const G=window.VAEL,R=G.debug.R; R.store.set.code='ZZZZ'; const c=R.newChar('Thije','mage',0xe67e22,'easy'); c.lvl=4; c.gold=50; document.getElementById('title').classList.add('hidden'); G.startGame(c,code); c.inv.push(G.debug.mk('trinket',4,3)); }", code)
    for i in range(8): A.evaluate(RUN,10); B.evaluate(RUN,10)
    inv=lambda pg: pg.evaluate("(()=>{const c=window.VAEL.me.c; return {gold:c.gold,pot:c.potions,inv:c.inv.map(i=>i.slot+i.rar), trade: window.VAEL.trade && {p:window.VAEL.trade.pending, r:window.VAEL.trade.ready, tr:window.VAEL.trade.theirReady, get:window.VAEL.trade.get.items.length}, panel: document.querySelector('#panel h2')?.textContent}})()")
    print('before A',inv(A)); print('before B',inv(B))
    # B (client) asks A (host)
    B.evaluate("(()=>{const G=window.VAEL; G.debug.GM.tradeAsk([...G.others.keys()][0]);})()"); A.wait_for_timeout(300)
    print('asked A',inv(A)); print('asked B',inv(B))
    A.evaluate("window.VAEL.debug.GM.tradeAnswer(true)"); B.wait_for_timeout(300)
    # A offers helmet + 30 gold + 2 potions; B offers trinket + 5 gold
    A.evaluate("(()=>{const G=window.VAEL,T=G.trade,c=G.me.c; T.give.items=[c.inv[0].id]; T.give.gold=30; T.give.potions=2; G.debug.GM.tradeOffer();})()")
    B.evaluate("(()=>{const G=window.VAEL,T=G.trade,c=G.me.c; T.give.items=[c.inv[0].id]; T.give.gold=5; G.debug.GM.tradeOffer();})()"); A.wait_for_timeout(300); B.wait_for_timeout(100)
    print('offer A',inv(A)); print('offer B',inv(B))
    A.bring_to_front(); A.wait_for_timeout(1500); A.screenshot(path='/tmp/trade.png')
    A.evaluate("window.VAEL.debug.GM.tradeReady(true)"); B.wait_for_timeout(200)
    print('A ready -> B',inv(B))
    B.evaluate("window.VAEL.debug.GM.tradeReady(true)"); A.wait_for_timeout(400); B.wait_for_timeout(200)
    print('after A',inv(A)); print('after B',inv(B))
    # second trade: host asks, client declines; then host asks and cancels
    A.evaluate("(()=>{const G=window.VAEL; G.debug.GM.tradeAsk([...G.others.keys()][0]);})()"); B.wait_for_timeout(300); B.evaluate("window.VAEL.debug.GM.tradeAnswer(false)"); A.wait_for_timeout(300)
    print('declined A',inv(A)['trade'], 'B', inv(B)['trade'])
    A.evaluate("(()=>{const G=window.VAEL; G.debug.GM.tradeAsk([...G.others.keys()][0]);})()"); B.wait_for_timeout(300); B.evaluate("window.VAEL.debug.GM.tradeAnswer(true)"); A.wait_for_timeout(300)
    A.evaluate("window.VAEL.debug.UI.closePanel()"); B.wait_for_timeout(300)
    print('cancelled A',inv(A)['trade'], 'B', inv(B)['trade'])
    for l in logs[:20]: print(l[:400])
    b.close()
