from playwright.sync_api import sync_playwright
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']
RUN="async (n)=>{const G=window.VAEL; for(let i=0;i<n;i++){ G.debug.GM.update(.05); await new Promise(r=>setTimeout(r,4)); } }"
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); ctx=b.new_context(viewport={'width':1100,'height':620}); A=ctx.new_page(); B=ctx.new_page(); logs=[]
    for nm,pg in (('A',A),('B',B)):
        pg.on('pageerror', lambda e,nm=nm: logs.append(nm+' PAGEERROR: '+str(e)))
        pg.goto('http://localhost:8765/?net=bc'); pg.wait_for_function('window.VAEL && VAEL.debug && VAEL.debug.bootMs', timeout=90000)
    code=A.evaluate("(()=>{const G=window.VAEL,R=G.debug.R; const c=R.newChar('Papa','warrior',0x2980b9,'easy',{auto:true}); document.getElementById('title').classList.add('hidden'); G.startGame(c,null); return R.store.set.code})()")
    A.wait_for_timeout(600)
    # B: a fresh device: no heroes, its own code; the player types the code on the title screen and then makes a NEW hero
    B.evaluate("(()=>{const G=window.VAEL,R=G.debug.R,n=G.debug.net; R.store.chars=[]; R.store.set.code='ZQXA'; G.debug.UI.showTitle(); window.__j=[]; const j=n.join.bind(n); n.join=(c,cb)=>{window.__j.push(performance.now()|0,'join '+c); j(c,(ok,why)=>{window.__j.push(performance.now()|0,'res '+ok+' '+why); cb(ok,why)})}; const h=n.host.bind(n); n.host=c=>{window.__j.push(performance.now()|0,'host '+c); h(c)}; const l=n.leave.bind(n); n.leave=()=>{window.__j.push(performance.now()|0,'leave'); l()};})()")
    B.evaluate("(c)=>{const e=document.getElementById('jc'); e.value=c; e.dispatchEvent(new Event('input')); document.querySelector('.tbox .btn').click();}", code.lower()); B.wait_for_timeout(300)
    print('note:', B.evaluate("(document.querySelector('.joinnote')||{}).textContent"))
    B.evaluate("(()=>{const e=document.getElementById('nm'); e.value='Thije'; e.dispatchEvent(new Event('input')); document.querySelector('.row.end .btn.gold.big').click();})()"); B.evaluate("(()=>{window.__t=[]; const T=document.getElementById('toasts'); new MutationObserver(m=>{for(const x of m) for(const n of x.addedNodes) window.__t.push(Math.round(performance.now()/100)/10+': '+n.textContent)}).observe(T,{childList:true});})()"); B.wait_for_timeout(6000)
    print('B', B.evaluate("(()=>{const G=window.VAEL,n=G.debug.net; return {isHost:n.isHost, code:n.code, others:[...G.others.values()].map(o=>o.name), toasts:[...document.querySelectorAll('.toast')].map(e=>e.textContent)}})()"))
    # in-game join with wrong inputs
    print('bad', B.evaluate("(()=>{const G=window.VAEL; G.debug.GM.hostOwn(); G.debug.UI.open('social'); document.getElementById('jc2').value='AB'; [...document.querySelectorAll('.win .btn.gold')].pop().click(); return [...document.querySelectorAll('.toast')].map(e=>e.textContent).pop()})()"))
    B.wait_for_timeout(400)
    print('none', B.evaluate("(()=>{const G=window.VAEL; G.debug.UI.open('social'); document.getElementById('jc2').value='QQQQ'; [...document.querySelectorAll('.win .btn.gold')].pop().click(); return 1})()")); B.wait_for_timeout(2500)
    print('toasts', B.evaluate('window.__t')); print('J', B.evaluate('window.__j')); print('A', A.evaluate("(()=>{const G=window.VAEL,n=G.debug.net; return [n.isHost,n.online,n.code,n.conns.size,[...G.others.values()].map(o=>o.name)]})()"))
    for l in logs[:10]: print(l[:300])
    b.close()
