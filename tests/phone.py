from playwright.sync_api import sync_playwright
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); ctx=b.new_context(viewport={'width':844,'height':390}, has_touch=True, is_mobile=True, device_scale_factor=1)
    A=ctx.new_page(); errs=[]; A.on('pageerror', lambda e: errs.append(str(e)))
    A.goto('http://localhost:8765/?season=off'); A.wait_for_function('window.VAEL && VAEL.debug && VAEL.debug.bootMs', timeout=90000); A.evaluate('window.VAEL.debug.skip=true')
    print(A.evaluate("(()=>{const G=window.VAEL,R=G.debug.R; const c=R.newChar('Papa','warrior',0x2980b9,'easy',{origin:'forge',auto:true}); document.getElementById('title').classList.add('hidden'); G.startGame(c,null); for(let i=0;i<20;i++)G.debug.GM.update(.05); return [G.debug.SE.WINTER, R.qStatus('w1'), G.debug.SE.starSpots().length, G.inter.filter(i=>['fir','tree','fstar','stand'].includes(i.kind)).length]})()"))
    A.evaluate("(()=>{document.getElementById('mb-chat').classList.remove('hidden'); VAEL.ui.chat('Thije','Kom je mee naar het bos?',false,0xe67e22); VAEL.ui.chat('Papa','Volg mij!',true,0x2980b9)})()")
    A.evaluate("VAEL.debug.skip=false"); A.wait_for_timeout(2500); A.screenshot(path='/tmp/ph1.png'); A.evaluate("VAEL.debug.skip=true")
    A.evaluate("VAEL.debug.UI.open('chat')"); A.wait_for_timeout(300); A.screenshot(path='/tmp/ph2.png')
    print(errs[:5]); b.close()
