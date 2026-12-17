# Fighting rules and effects without pictures: the attack chain per class, the archer's kick, the flinch, and every skill of every class
# fired once on the low and the high tier with a tiny render, so that a broken shader or effect shows up as a page error.
# usage: python3 tests/fight.py [low|high]
import sys, json
from playwright.sync_api import sync_playwright
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
tier=sys.argv[1] if len(sys.argv)>1 else 'low'
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); pg=b.new_page(viewport={'width':640,'height':360}); errs=[]
    pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('console', lambda m: errs.append(m.text[:300]) if m.type=='error' and 'peer' not in m.text.lower() and 'ERR_' not in m.text and 'Failed to load resource' not in m.text else None)
    for cls in ['warrior','ranger','mage','rogue','druid']:
        pg.goto('http://localhost:8765/?festival=off&q='+tier); pg.wait_for_function('window.VAEL && VAEL.debug && VAEL.debug.bootMs', timeout=110000); pg.evaluate('window.VAEL.debug.skip=true')
        r=pg.evaluate("""(cls)=>{const G=window.VAEL,R=G.debug.R,GM=G.debug.GM; const c=R.newChar('Papa',cls,0x2980b9,'easy',{origin:'forge',auto:true}); c.lvl=14; document.getElementById('title').classList.add('hidden'); G.startGame(c,null);
          GM.teleport(40,30); const me=G.me; me.ry=2.4; const step=n=>{for(let i=0;i<n;i++)GM.update(.03)}; step(30);
          let foe=null,bd=1e9; for (const e of G.enemies.values()) { const d=Math.hypot(e.x-40,e.z-30); if(d<bd&&!e.d.boss&&!e.d.fly){bd=d;foe=e;} } for (const e of G.enemies.values()) if (e!==foe) { e.x+=900; e.hx=(e.hx||0)+900; }
          const put=d=>{ foe.x=me.x+Math.sin(2.4)*d; foe.z=me.z+Math.cos(2.4)*d; foe.hx=foe.x; foe.hz=foe.z; foe.hp=foe.mhp=99999; foe.dead=false; foe.rooted=G.now+99; foe.atkT=G.now+99; }, kind=()=>me.kind.split(/[#@]/)[0], out={cls};
          put(cls==='warrior'||cls==='rogue'?2.2:8); out.chain=[]; for(let i=0;i<4;i++){ me.atkCd=0; GM.attack(); out.chain.push(kind()); step(16); } step(40); me.atkCd=0; GM.attack(); out.afterPause=kind(); step(20);
          if(cls==='ranger'){ put(1.6); const d0=Math.hypot(foe.x-me.x,foe.z-me.z); me.atkCd=0; GM.attack(); out.kick=kind(); foe.rooted=0; step(20); out.pushed=+(Math.hypot(foe.x-me.x,foe.z-me.z)-d0).toFixed(2); }
          const hp=foe.hp; put(cls==='warrior'||cls==='rogue'?2.2:7); out.skills=[]; const n=G.debug.CL[cls].skills.length;
          for(let i=0;i<n;i++){ me.en=me.st.en; for (const k in me.cds) me.cds[k]=0; me.ry=2.4; put(cls==='warrior'||cls==='rogue'?2.2:7); const h0=foe.hp; GM.useSkill(i); out.skills.push(kind()); G.debug.still(12,64,36); G.debug.still(30,64,36); out.skills.push(Math.round(h0-foe.hp)); step(30); }
          me.hp=me.st.hp; GM.hurtMe(5); out.flinch=me.model.userData.fl>0; step(60); G.debug.still(3,64,36); return out; }""",cls)
        print(json.dumps(r))
    print('errors:',errs[:8]); b.close()
