# The rogue: creation screen, the three skills against real enemies, talents auto-spend. Screenshots /tmp/rogue_*.png
from playwright.sync_api import sync_playwright
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); pg=b.new_page(viewport={'width':1100,'height':620}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://localhost:8765/?festival=off&season=summer'); pg.wait_for_function('window.VAEL && VAEL.debug && VAEL.debug.bootMs', timeout=90000)
    pg.evaluate("[...document.querySelectorAll('#title button')].find(b=>b.textContent.includes('＋')).click()"); pg.wait_for_timeout(300)
    pg.evaluate("[...document.querySelectorAll('.cls')].find(b=>b.textContent.includes('Rogue')).click()"); pg.wait_for_timeout(1500); pg.screenshot(path='/tmp/rogue_create.png')
    print('classes', pg.evaluate("[...document.querySelectorAll('.cls')].map(b=>b.textContent.slice(0,14))"))
    pg.evaluate('window.VAEL.debug.skip=true')
    r=pg.evaluate("""(()=>{try{const G=window.VAEL,R=G.debug.R,GM=G.debug.GM; const c=R.newChar('Schim','rogue',0x8e44ad,'easy',{origin:'hunt',auto:true}); c.lvl=8; R.autoSpend(c); document.getElementById('title').classList.add('hidden'); G.startGame(c,null); for(let i=0;i<20;i++)GM.update(.05);
      const out={st:{hp:G.me.st.hp,pow:Math.round(G.me.st.pow),crit:G.me.st.crit,spd:+G.me.st.spd.toFixed(2)}, talents:Object.keys(c.tal||c.talents||{}).length};
      GM.teleport(-60,10); const es=[0,1,2].map(i=>GM.spawnTemp('gloomling',6,-60+Math.sin(G.me.ry)*5+i*1.5-1.5,10+Math.cos(G.me.ry)*5,null)); for(let i=0;i<4;i++)GM.update(.05);
      const hp=()=>es.map(e=>Math.max(0,Math.round(e.hp))); out.hp0=hp(); const p0=[G.me.x,G.me.z];
      G.me.en=100; GM.useSkill(0); for(let i=0;i<10;i++){G.me.hp=G.me.st.hp;GM.update(.05);} out.afterStab=hp(); out.moved=+Math.hypot(G.me.x-p0[0],G.me.z-p0[1]).toFixed(1);
      G.me.en=100; GM.useSkill(1); for(let i=0;i<10;i++){G.me.hp=G.me.st.hp;GM.update(.05);} out.afterFan=hp();
      G.me.en=100; GM.useSkill(2); for(let i=0;i<4;i++){G.me.hp=G.me.st.hp;GM.update(.05);} out.smoke={haste:G.me.buffs.haste>G.now,nextCrit:G.me.nextCrit,targets:es.map(e=>e.target||null)};
      for(let i=0;i<120;i++){G.me.hp=G.me.st.hp; GM.attack(); GM.update(.05);} out.afterFight=hp(); out.lvl=c.lvl; return out}catch(e){return e.stack.split('\\n').slice(0,4).join(' | ')}})()""")
    print(r)
    pg.evaluate("(()=>{const G=VAEL; G.hour=13; G.cam.yaw=G.me.ry+.5; G.cam.pitch=.2; G.cam.dist=5.5; G.cam.snap=true; for(let i=0;i<6;i++)G.debug.GM.update(.05)})()"); pg.evaluate("VAEL.debug.skip=false"); pg.wait_for_timeout(2600); pg.screenshot(path='/tmp/rogue_world.png')
    print(errs[:4]); b.close()
