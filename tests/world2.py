# The bigger world: walk the causeway to Harrowmere, the main quest m6, the Star-post as a travel point, the bell in the lake (swim), hamlet guard, level cap.
from playwright.sync_api import sync_playwright
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
INTER="(k)=>{const G=window.VAEL; const it=G.inter.filter(i=>i.kind===k && (!i.ok||i.ok())).sort((a,b)=>Math.hypot(a.x-G.me.x,a.z-G.me.z)-Math.hypot(b.x-G.me.x,b.z-G.me.z))[0]; if(!it||Math.hypot(it.x-G.me.x,it.z-G.me.z)>it.r+1.5) return 'none'; const l=it.label(); it.on(); return l}"
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); pg=b.new_page(viewport={'width':1100,'height':620}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://localhost:8765/?festival=off&season=summer'); pg.wait_for_function('window.VAEL && VAEL.debug && VAEL.debug.bootMs', timeout=110000); pg.evaluate('window.VAEL.debug.skip=true')
    pg.evaluate("(()=>{const G=window.VAEL,R=G.debug.R; const c=R.newChar('Papa','warrior',0x2980b9,'easy',{origin:'forge',auto:true}); c.lvl=12; R.autoSpend(c); document.getElementById('title').classList.add('hidden'); G.startGame(c,null); for(const q of ['m1','m2','m3','m4','m5']) c.done[q]=1; for(let i=0;i<20;i++)G.debug.GM.update(.05)})()")
    print('m6', pg.evaluate("(()=>{const R=VAEL.debug.R; const s=R.qStatus('m6'); R.accept('m6'); VAEL.me.c.track='m6'; return [s, VAEL.debug.ST.guide()]})()"))
    # walk the whole causeway from the marsh shore
    print('causeway', pg.evaluate("""(()=>{const G=VAEL,GM=G.debug.GM; GM.teleport(146,34.5); G.cam.yaw=-Math.PI/2; let swam=0, stuck=0, lx=G.me.x; for(let i=0;i<700;i++){ const tx=252, tz=24, a=Math.atan2(tx-G.me.x, tz-G.me.z); G.cam.yaw=a+Math.PI; G.input.x=0; G.input.y=1; G.me.hp=G.me.st.hp; GM.update(.05); if(G.me.swim) swam++; if(i%100===99){ if(Math.abs(G.me.x-lx)<1) stuck++; lx=G.me.x; } if(G.me.x>251) break; } G.input.y=0; return {x:+G.me.x.toFixed(1), z:+G.me.z.toFixed(1), swamFrames:swam, stuck, region:GM.regionAt(G.me.x,G.me.z)}})()"""))
    print('sille', pg.evaluate("(()=>{const G=VAEL,R=G.debug.R,GM=G.debug.GM; GM.teleport(271,17.5); for(let i=0;i<10;i++)GM.update(.05); R.credit('talk','sille'); const rd=R.isReady('m6'); R.complete('m6'); return [rd, R.qStatus('m7'), R.npcQuests('sille').map(q=>q.id+':'+q.st), R.npcQuests('dirk').map(q=>q.id+':'+q.st)]})()"))
    print('waypost', pg.evaluate(INTER,'waypost'), pg.evaluate("[...document.querySelectorAll('#panel .opt')].map(e=>e.textContent)"), pg.evaluate("VAEL.me.c.flags.way_harrow"))
    pg.evaluate("VAEL.debug.UI.closePanel()")
    print('travel from hearth', pg.evaluate("(()=>{VAEL.debug.GM.teleport(1,3); VAEL.ui.travel('hearth'); return [...document.querySelectorAll('#panel .opt')].map(e=>e.textContent)})()")); pg.evaluate("VAEL.debug.UI.closePanel()")
    # the bell: swim to the middle of the lake
    print('bell', pg.evaluate("""(()=>{const G=VAEL,R=G.debug.R,GM=G.debug.GM; R.accept('x1'); GM.teleport(84,-34); let swam=0; for(let i=0;i<400;i++){ const a=Math.atan2(62-G.me.x,-46-G.me.z); G.cam.yaw=a+Math.PI; G.input.x=0; G.input.y=1; GM.update(.05); if(G.me.swim) swam++; if(Math.hypot(G.me.x-62,G.me.z+46)<3) break; } G.input.y=0; return {swam, at:[+G.me.x.toFixed(1),+G.me.z.toFixed(1)], swim:G.me.swim}})()"""), pg.evaluate(INTER,'bell'), pg.evaluate("VAEL.debug.R.isReady('x1')"))
    # a wolf at Woodend meets the hamlet guard
    print('hamlet guard', pg.evaluate("""(()=>{const G=VAEL,GM=G.debug.GM; GM.teleport(-50,20); const e=GM.spawnTemp('wolf',3,-44,2,null); const hp0=e.hp; for(let i=0;i<300;i++){G.me.hp=G.me.st.hp; GM.update(.05);} return {hp0, hp:Math.max(0,Math.round(e.hp)), dead:!!e.dead, guards:G.folk.filter(o=>o.guard).length}})()"""))
    print('mainland foes', pg.evaluate("(()=>{const m={}; for(const e of VAEL.enemies.values()) if(e.x>220) m[e.type+e.lvl]=(m[e.type+e.lvl]||0)+1; return m})()"), 'max lvl', pg.evaluate("VAEL.debug.R.MAXL || 'n/a'"))
    print(errs[:4]); b.close()
