import base64, sys, json
from playwright.sync_api import sync_playwright
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']
REC="""async ([scene, secs, fxs]) => { const a = VAEL.debug.AU; a.initAudio(); const { ctx, master } = a._tap(); await ctx.resume(); const d = ctx.createMediaStreamDestination(); master.connect(d);
  const rec = new MediaRecorder(d.stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 192000 }), ch = []; rec.ondataavailable = e => ch.push(e.data); window.__scene = scene; rec.start();
  if (fxs) for (const [i, n] of fxs.entries()) setTimeout(() => { if (n.startsWith('step:')) a.step(n.slice(5)); else if (n.startsWith('say:')) a.speak(n.slice(4)); else a.sfx(n); }, 300 + i * 900);
  await new Promise(r => setTimeout(r, secs * 1000)); rec.stop(); await new Promise(r => rec.onstop = r); master.disconnect(d);
  const buf = new Uint8Array(await new Blob(ch).arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 8192) s += String.fromCharCode.apply(null, buf.subarray(i, i + 8192)); return [btoa(s), ctx.state, ctx.sampleRate]; }"""
jobs=json.loads(sys.argv[1])
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); pg=b.new_page(viewport={'width':600,'height':400}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://localhost:8765/?season=summer'); pg.wait_for_function('window.VAEL && VAEL.debug && VAEL.debug.bootMs', timeout=90000); pg.evaluate('window.VAEL.debug.skip=true')
    # the game loop would overwrite the scene: keep ours
    pg.evaluate("(()=>{const a=VAEL.debug.AU; setInterval(()=>{ if(window.__scene) a.setScene(window.__scene) }, 50)})()")
    for name, scene, secs, fxs in jobs:
        r=pg.evaluate(REC,[scene,secs,fxs]); open(f'/tmp/au_{name}.webm','wb').write(base64.b64decode(r[0])); print(name, r[1], r[2], len(r[0]))
    print(errs[:5]); b.close()
