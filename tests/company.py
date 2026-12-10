import json
from playwright.sync_api import sync_playwright
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']
RUN="async (n)=>{const G=window.VAEL; for(let i=0;i<n;i++){ G.debug.GM.update(.05); await new Promise(r=>setTimeout(r,4)); } }"
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    # two separate browser contexts = two devices with their own saves; BroadcastChannel does not cross contexts, so use one context but separate storage is not possible.
    ctx=b.new_context(viewport={'width':1100,'height':620})
    A=ctx.new_page(); B=ctx.new_page(); logs=[]
    for nm,pg in (('A',A),('B',B)):
        pg.on('console', lambda m,nm=nm: logs.append(nm+' '+m.type+': '+m.text) if m.type=='error' else None)
        pg.on('pageerror', lambda e,nm=nm: logs.append(nm+' PAGEERROR: '+str(e)))
        pg.goto('http://localhost:8765/?net=bc'); pg.wait_for_function('window.VAEL && VAEL.debug && VAEL.debug.bootMs', timeout=90000); pg.evaluate('window.VAEL.debug.skip=true')
    # A: plays alone first: m1 with a decision, a gift, a talk
    print('A solo', A.evaluate("""(()=>{const G=window.VAEL,R=G.debug.R,CO=G.debug.CO,ST=G.debug.ST; const c=R.newChar('Papa','warrior',0x2980b9,'easy',{origin:'forge',auto:true}); document.getElementById('title').classList.add('hidden'); G.startGame(c,null);
      CO.setName('De Zegwaardjes'); R.accept('m1'); R.credit('talk','bram'); R.credit('kill','gloomling',5); const out=[R.qStatus('m1'), ST.canChoose('m1'), ST.options('m1').map(o=>o.ok)];
      out.push(ST.decide('m1','clever')); R.complete('m1'); c.mats.ore=5; out.push(ST.gift('bram','ore'), ST.gift('bram','ore'), ST.gift('bram','ore'), R.hearts('bram'));
      const tk=ST.talk('bram'); out.push(tk&&tk.text.slice(0,40)); ST.heard('bram',tk); out.push(JSON.stringify(c.vir), c.clues, ST.rumour('bram'), CO.co().deeds.map(d=>d.k+':'+(d.q||d.x||d.l)), CO.culprit()); return out})()"""))
    code=A.evaluate("VAEL.debug.R.store.set.code")
    # B: a different device with its own (empty) company. Same browser profile shares localStorage, so give B a fresh company by hand.
    print('B before', B.evaluate("""(code)=>{const G=window.VAEL,R=G.debug.R,CO=G.debug.CO; R.store.co={id:'bbbb'+Math.random(),name:null,deeds:[],heroes:{}}; CO.bind(R.store, ()=>{}); R.store.set.code='ZZZZ'; const c=R.newChar('Thije','mage',0xe67e22,'easy',{origin:'book',auto:true}); document.getElementById('title').classList.add('hidden'); G.startGame(c,code); return [CO.co().id.slice(0,4), CO.co().deeds.length]}""", code))
    for i in range(8): A.evaluate(RUN,10); B.evaluate(RUN,10)
    q="(()=>{const G=window.VAEL,R=G.debug.R,CO=G.debug.CO; return {name:CO.co().name, deeds:CO.co().deeds.length, heroes:CO.members().map(m=>m.name+':'+JSON.stringify(m.v)), m1:R.qStatus('m1'), how:CO.how('m1'), guest:!!G.guest, others:[...G.others.values()].map(o=>o.name)}})()"
    print('A', A.evaluate(q)); print('B', B.evaluate(q))
    print('B tale', B.evaluate("(()=>{const G=window.VAEL,ST=G.debug.ST,R=G.debug.R; const s=ST.tale('m1'); R.tell('m1'); return [s, R.qStatus('m1'), R.qStatus('m2'), ST.greeting('mara')]})()"))
    # B decides m2 while A is present: both worlds get the sapling
    print('B m2', B.evaluate("(()=>{const G=window.VAEL,ST=G.debug.ST,R=G.debug.R,CO=G.debug.CO; R.accept('m2'); const o=ST.options('m2').map(o=>o.k+':'+o.ok); const out=ST.decide('m2','brave'); return [o, out.slice(0,50), CO.present().length, G.props.sapling.visible]})()"))
    for i in range(4): A.evaluate(RUN,10); B.evaluate(RUN,10)
    print('A after', A.evaluate("(()=>{const G=window.VAEL,CO=G.debug.CO; return [CO.how('m2'), G.props.sapling.visible, CO.co().deeds.length, CO.choice('q:m2').w.map(CO.heroName)]})()"))
    # a decision taken twice: the first stands
    print('A dup', A.evaluate("(()=>{const G=window.VAEL,ST=G.debug.ST; return [ST.canChoose('m2'), ST.decide('m2','kind')]})()"))
    # verdict flow on A
    print('A verdict', A.evaluate("(()=>{const G=window.VAEL,ST=G.debug.ST,CO=G.debug.CO,R=G.debug.R; CO.deed({k:'lit',l:'crest'}); const cu=CO.culprit(), wrong=CO.SUSPECTS.find(x=>x!==cu); const o=[ST.verdictOpen()]; o.push(ST.judge(wrong,'brave').slice(0,60)); const v=CO.verdict(); o.push(v.right, v.gone, G.npcs[cu].gone, R.priceMul(wrong).toFixed(2)); return o})()"))
    for i in range(4): A.evaluate(RUN,10); B.evaluate(RUN,10)
    print('B sees', B.evaluate("(()=>{const G=window.VAEL,CO=G.debug.CO; const v=CO.verdict(); return [!!v, v&&v.gone, G.npcs[CO.culprit()].gone, CO.lit('crest'), CO.co().deeds.length]})()"))
    for l in logs[:20]: print(l[:400])
    b.close()
