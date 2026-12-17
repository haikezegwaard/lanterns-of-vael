import { loadChars } from './chars.js';
import * as MD from './models.js';
import * as THREE from 'three';
import { loadNature } from './nature.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { G } from './state.js';
import { World, height, biome, CAMD } from './world.js';
import * as FX from './fx.js';
import * as UI from './ui.js';
import * as GM from './game.js';
import * as R from './rpg.js';
import { setLang, t } from './i18n.js';
import { initAudio, setAudio, setScene } from './audio.js';
import * as AU from './audio.js';
import { net } from './net.js';
import { clamp, angLerp, dist } from './util.js';
import { makeItem, CLASSES } from './data.js';
import { initPortrait, drawPortrait } from './portrait.js';
import * as CO from './company.js';
import * as ST from './story.js';
import * as SE from './christmas.js';
import * as SN from './seasons.js';
import * as A1 from './act1.js';

THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace('gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );', `vec3 fogC = fogColor;
  #if defined( STANDARD ) && NUM_DIR_LIGHTS > 0
    float fSun = max( dot( normalize( - vViewPosition ), directionalLights[ 0 ].direction ), 0. );
    fogC += directionalLights[ 0 ].color * ( pow( fSun, 5. ) * .07 + pow( fSun, 30. ) * .13 );
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogC, fogFactor );`);
let rays = null; const _sv = new THREE.Vector3(), _cd = new THREE.Vector3();
let renderer, scene, camera, composer, ao = null, last = 0, saveT = 0, moodT = 0, basePR = 1, resScale = 1, ftAvg = 16, resT = 0;
const keys = {}, ptrs = new Map(), camPos = new THREE.Vector3(0, 30, 50), camLook = new THREE.Vector3(), want = new THREE.Vector3();
let joyId = null, joyO = null, pinch = 0;

async function boot() {
  const t0 = performance.now();
  const st = R.loadStore(), mobile = matchMedia('(pointer:coarse)').matches;
  setLang(st.set.lang || ((navigator.language || 'en').toLowerCase().startsWith('nl') ? 'nl' : 'en'));
  const qp = new URLSearchParams(location.search).get('q'), q = qp === 'low' || qp === 'high' ? qp : st.set.quality === 'auto' || !st.set.quality ? (mobile ? 'low' : 'high') : st.set.quality; // ?q=low|high: for trying a setting without touching the saved one
  const Q = G.Q = { high: q === 'high', shadows: q === 'high', bloom: q === 'high' };
  const canvas = document.getElementById('c');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !Q.bloom, powerPreference: 'high-performance' });
  basePR = Math.min(devicePixelRatio || 1, Q.high ? 1.75 : 1.5); renderer.setPixelRatio(basePR);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08; document.body.classList.toggle('low', !Q.high);
  if (Q.shadows) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; }
  scene = G.scene = new THREE.Scene(); camera = G.camera = new THREE.PerspectiveCamera(58, 1, .25, 2600);
  try { await loadNature(renderer.capabilities.getMaxAnisotropy(), Q.high); } catch (e) { console.warn('landscape textures unavailable - using painted ones', e); }
  G.world = new World(scene, Q, renderer); FX.initFx(scene); initPortrait(renderer); G.portrait = drawPortrait;
  if (Q.bloom) {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
    composer.addPass(new RenderPass(scene, camera));
    // contact shadows: corners, eaves, the ground under carts and feet darken a little, the way real daylight does. Worked out at half size from
    // the solid things only - leaves, grass, glows, water and the sky would each leave a dark box around themselves.
    class SoftAO extends GTAOPass {
      setSize(w, h) { super.setSize(Math.ceil(w * .5), Math.ceil(h * .5)); }
      _renderOverride(r, ...a) { const au = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; super._renderOverride(r, ...a); r.shadowMap.autoUpdate = au; } // the shadows were drawn a moment ago; no need to draw them again for this
      _overrideVisibility() { const cache = this._visibilityCache; this.scene.traverse(o => { if (!o.visible) return; const m = o.material; if (o.isPoints || o.isLine || o.isSprite || o.userData.noAO || (o.isMesh && m && !Array.isArray(m) && (m.transparent || m.alphaTest > 0 || m.depthWrite === false || m.isShaderMaterial))) { o.visible = false; cache.push(o); } }); }
    }
    ao = new SoftAO(scene, camera, 4, 4, undefined, { radius: 1.1, distanceExponent: 1.4, thickness: 1.4, scale: 1.25, samples: 10, distanceFallOff: 1 }, { lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 });
    ao.blendIntensity = .85; composer.addPass(ao); G.debug.ao = ao;
    // shafts of light: the brightest part of the sky (the sun itself) is smeared outward from where the sun stands on screen, so branches and roofs cut rays out of it
    rays = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uSun: { value: new THREE.Vector2(.5, .5) }, uAmt: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uSun; uniform float uAmt; varying vec2 vUv;
        void main(){ vec4 c=texture2D(tDiffuse,vUv); if(uAmt>.003){ float dz=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453); vec2 st=(uSun-vUv)/22.*.92, uv=vUv+st*dz; vec3 acc=vec3(0.); float w=1.;
          for(int i=0;i<22;i++){ vec3 q=texture2D(tDiffuse,uv).rgb; acc+=q*smoothstep(1.35,2.6,max(max(q.r,q.g),q.b))*w; w*=.94; uv+=st; }
          c.rgb+=acc/22.*uAmt; } gl_FragColor=c; }` });
    composer.addPass(rays);
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), .36, .55, 1.0));
    // gentle film grade: slightly muted colours, cool shadows / warm highlights, vignette
    composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c=texture2D(tDiffuse,vUv); float l=dot(c.rgb,vec3(.2126,.7152,.0722)); c.rgb=mix(vec3(l),c.rgb,1.07); c.rgb*=mix(vec3(.93,.98,1.08),vec3(1.05,1.,.93),smoothstep(0.,.9,l)); vec2 d=vUv-.5; c.rgb*=1.-dot(d,d)*.55; gl_FragColor=c; }' }));
    composer.addPass(new OutputPass());
  }
  const bootEl = document.getElementById('boot'), bootTxt = bootEl.lastChild.textContent;
  try { await loadChars('models/', k => { bootEl.lastChild.textContent = bootTxt + ' ' + Math.round(k * 100) + '%'; }); } catch (e) { console.warn('character models unavailable - using simple figures', e); }
  UI.initUI(); GM.setupObjects(); GM.initNet();
  G.hooks = { changed: () => { GM.updateMarkers(); UI.refresh(); } };
  try { await Promise.all([document.fonts.load('800 26px Nunito'), document.fonts.load('700 20px Cinzel')]); } catch (e) { }
  resize(); addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 300));
  bindInput(canvas);
  G.debug.still = still; G.debug.renderer = renderer; G.debug.bootMs = Math.round(performance.now() - t0);
  document.getElementById('boot').remove(); UI.showTitle();
  requestAnimationFrame(loop);
  // keep a hosted world ticking (slowly) when the host's tab is in the background
  setInterval(() => { if (document.hidden && G.me && net.isHost && net.conns.size) for (let i = 0; i < 5; i++) GM.update(.05); }, 250);
  addEventListener('pagehide', () => R.saveStore()); document.addEventListener('visibilitychange', () => { if (document.hidden) R.saveStore(); });
}
G.startGame = (c, code) => {
  GM.spawnPlayer(c); UI.showHud(); GM.hostOwn(); GM.updateMarkers(); setAudio(R.store.set.sound, R.store.set.music);
  if (code) UI.joinCode(code, true);
  if (!c.done.m1 && !c.quests.m1) { setTimeout(() => G.ui.banner(t('game'), t('start.hint')), 900); setTimeout(() => G.me && G.ui.toast(t(matchMedia('(pointer:coarse)').matches ? 'hint.touch' : 'hint.desk'), 'gold'), 4500); }
};
G.exitToTitle = () => { R.saveStore(); net.leave(); GM.shutdown(); UI.showTitle(); };

function resize() {
  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(basePR * resScale); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  if (composer) { composer.setPixelRatio(basePR * resScale); composer.setSize(w, h); }
  const bh = renderer.domElement.height; FX.setFxScale(bh); G.world.px = bh / 800;
}
function bindInput(canvas) {
  addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return; const k = e.key.toLowerCase(); if (k === 'x' && !e.repeat) G.walkMode = !G.walkMode; if (k === 'tab' || k === ' ') e.preventDefault(); if (e.repeat) return; keys[k] = true; initAudio();
    if (!G.me) return;
    if (k === 'escape') { UI.panelOpen() ? UI.closePanel() : UI.open('settings'); return; }
    const P = { i: 'bag', b: 'bag', l: 'quests', j: 'quests', c: 'hero', m: 'map', p: 'social', t: G.others.size ? 'chat' : undefined }[k]; if (P) { UI.open(P); return; }
    if (UI.panelOpen()) return;
    if (k >= '1' && k <= '4' && k.length === 1) { if (+k <= CLASSES[G.me.c.cls].skills.length) GM.useSkill(+k - 1); } else if (k === 'q') GM.usePotion(); else if (k === 'f') GM.callPet(); else if (k === 'g') GM.toggleDragon(); else if (k === 'shift') GM.roll(); else if (k === 'e' || k === 'f' || k === 'enter') GM.interact(); else if (k === 'tab') cycleTarget();
  });
  addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; G.input.btn = false; });
  canvas.addEventListener('pointerdown', e => {
    initAudio(); try { canvas.setPointerCapture(e.pointerId); } catch (x) { }
    if (e.pointerType === 'touch' && joyId === null && e.clientX < innerWidth * .45 && G.me) { joyId = e.pointerId; joyO = { x: e.clientX, y: e.clientY }; UI.joyShow(e.clientX, e.clientY); return; }
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, moved: 0 }); pinch = 0;
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerId === joyId) { let dx = e.clientX - joyO.x, dy = e.clientY - joyO.y; const d = Math.hypot(dx, dy), m = 52; if (d > m) { dx *= m / d; dy *= m / d; } G.input.jx = dx / m; G.input.jy = -dy / m; UI.joyMove(dx, dy); return; }
    const p = ptrs.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; p.moved += Math.abs(dx) + Math.abs(dy);
    if (ptrs.size >= 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) G.cam.dist = clamp(G.cam.dist * pinch / d, 5, 24); pinch = d; return; }
    G.cam.yaw -= dx * .006; G.cam.pitch = clamp(G.cam.pitch + dy * .004, .1, 1.25); G.cam.lastDrag = G.now;
  });
  const up = e => {
    if (e.pointerId === joyId) { joyId = null; G.input.jx = G.input.jy = 0; UI.joyHide(); return; }
    const p = ptrs.get(e.pointerId); ptrs.delete(e.pointerId); pinch = 0;
    if (p && p.moved < 6 && e.pointerType === 'mouse' && e.type === 'pointerup' && G.me && !UI.panelOpen()) GM.attack();
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { e.preventDefault(); G.cam.dist = clamp(G.cam.dist * (1 + Math.sign(e.deltaY) * .1), 5, 24); }, { passive: false });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  for (const ev of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(ev, e => e.preventDefault());
}
function cycleTarget() {
  const me = G.me, l = [...G.enemies.values()].filter(e => !e.dead && dist(me.x, me.z, e.x, e.z) < 32).sort((a, b) => dist(me.x, me.z, a.x, a.z) - dist(me.x, me.z, b.x, b.z));
  if (!l.length) return; const i = l.findIndex(e => e.id === me.target); me.target = l[(i + 1) % l.length].id;
}
function pollInput() {
  const I = G.input;
  if (UI.panelOpen() || !G.me) { I.x = I.y = 0; I.attack = false; return; }
  const kx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0), ky = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0);
  if (kx || ky) { I.x = kx; I.y = ky; I.stick = false; } else { I.x = I.jx || 0; I.y = I.jy || 0; I.stick = true; }
  I.sprint = !!keys.shift; I.walk = !!G.walkMode;
  I.attack = !!(I.btn || keys[' ']);
}
function updateCamera(dt) {
  const cam = G.cam, me = G.me; let tx = 0, ty = 9, tz = 0, d = 52, pitch = .3;
  if (me) {
    tx = me.x; ty = Math.max(me.y, -.3) + 1.8; tz = me.z; d = cam.dist; pitch = cam.pitch;
    if (me.alt > 0) { const k = Math.min(1, me.alt / 12); d *= 1 + .6 * k; pitch = Math.max(pitch, .24 * k); } // on the dragon: step back and look down a little, to see the land go by
    if (G.fitting) { cam.yaw = angLerp(cam.yaw, me.ry + .35, Math.min(1, dt * 4)); d = 5.2; pitch = .1; ty -= .55; const s = innerWidth > innerHeight * 1.2 ? 1.15 : 0; tx += Math.cos(cam.yaw) * s; tz -= Math.sin(cam.yaw) * s; } // the fitting room: look at the hero from the front, a little to the side of the wardrobe list
    else if (me.inside) { d = Math.min(d, 9.5); pitch = Math.max(pitch, .45); ty -= .3; } // indoors: a little closer and from higher up, and the view only turns when you turn it
    else if (me.moving && G.now - cam.lastDrag > 2.5 && G.input.y > -.3 && !me.down) cam.yaw = angLerp(cam.yaw, me.ry + Math.PI, Math.min(1, dt * .9));
  } else cam.yaw += dt * .04;
  const cp = Math.cos(pitch); want.set(tx + Math.sin(cam.yaw) * cp * d, ty + Math.sin(pitch) * d, tz + Math.cos(cam.yaw) * cp * d);
  if (me) { // keep the camera out of buildings: pull it in along its line until it is clear
    let k = 1; const W = G.world; while (k > .2 && W.inBox(want.x, want.y, want.z)) { k -= .08; want.set(tx + Math.sin(cam.yaw) * cp * d * k, ty + Math.sin(pitch) * d * k, tz + Math.cos(cam.yaw) * cp * d * k); }
  }
  want.y = Math.max(want.y, height(want.x, want.z) + 1.2, .8);
  if (cam.snap) { camPos.copy(want); camLook.set(tx, ty, tz); cam.snap = false; }
  else { camPos.lerp(want, 1 - Math.exp(-dt * 10)); camLook.lerp(want.set(tx, ty, tz), 1 - Math.exp(-dt * 14)); }
  camera.position.copy(camPos); CAMD.value = me ? camPos.distanceTo(camLook) : 0;
  if (G.shake > 0) { G.shake -= dt; camera.position.x += (Math.random() - .5) * G.shake; camera.position.y += (Math.random() - .5) * G.shake; }
  camera.lookAt(camLook);
}
function aimRays() {
  if (!rays) return; const W = G.world, sd = W.skyU.sunDir.value, me = G.me; camera.getWorldDirection(_cd); const facing = _cd.dot(sd);
  _sv.copy(camera.position).addScaledVector(sd, 1000).project(camera); rays.uniforms.uSun.value.set(_sv.x * .5 + .5, _sv.y * .5 + .5);
  rays.uniforms.uAmt.value = facing > .15 && sd.y > -.02 && !(me && me.inside) ? 1.15 * Math.min(1, (facing - .15) * 3) * (1 - W.night) : 0;
}
// one still frame for the test scripts (the draw loop itself stays stopped): steps the world n times, draws once, returns a JPEG
function still(n = 3, w = 1280, h = 720) {
  G.debug.lockRes = true; renderer.setPixelRatio(1); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); if (composer) { composer.setPixelRatio(1); composer.setSize(w, h); }
  const me = G.me, px = me ? me.x : 0, pz = me ? me.z : 0, py = me ? me.y : 3.4, rm = me && me.inside, gloom = me && !rm ? GM.gloomAt(px, pz) : 0, mist = rm ? 0 : biome(px, pz).marsh;
  for (let i = 0; i < n; i++) { GM.update(.03); updateCamera(.03); G.world.update(.03, me ? G.hour : 18.2, gloom, mist, camera.position, px, py, pz); FX.updateFx(.03); }
  aimRays(); renderer.info.autoReset = false; renderer.info.reset(); if (composer) composer.render(.03); else renderer.render(scene, camera);
  G.debug.stillInfo = [renderer.info.render.calls, renderer.info.render.triangles]; renderer.info.autoReset = true; // every pass of the frame counted together
  return renderer.domElement.toDataURL('image/jpeg', .93);
}
function loop(ts) {
  requestAnimationFrame(loop); if (G.debug.skip) return;
  const raw = (ts - last) / 1000 || .016; let dt = Math.min(.05, raw); last = ts;
  // automatic resolution: if frames run slow, render fewer pixels (and creep back up when there is headroom)
  ftAvg += (Math.min(raw, .1) * 1000 - ftAvg) * .05; resT += raw;
  if (resT > 2 && !G.debug.skip && !G.debug.lockRes) { resT = 0; const old = resScale; if (ftAvg > 24 && ao && ao.enabled) { ao.enabled = false; ftAvg = 20; } /* slow? a sharp picture matters most, so the extras go first: the contact shadows, */ else if (ftAvg > 24 && G.world.treeNear.value.y > 34) { G.world.treeNear.value.y = 32; G.world.treeNear.value.x = 1e6; ftAvg = 20; } /* then the ring of fully detailed trees is drawn in, and only then fewer pixels */ else if (ftAvg > 24 && resScale > .55) resScale = Math.max(.55, resScale - .12); else if (ftAvg < 17.5 && resScale < 1) resScale = Math.min(1, resScale + .06); if (old !== resScale) resize(); }
  const sim = G.hitstop > 0 ? (G.hitstop -= dt, dt * .12) : dt;
  pollInput(); GM.update(sim); updateCamera(dt);
  const me = G.me, px = me ? me.x : 0, pz = me ? me.z : 0, py = me ? me.y : 3.4;
  const rm = me && me.inside, gloom = me && !rm ? GM.gloomAt(px, pz) : 0, mist = rm ? 0 : biome(px, pz).marsh;
  G.world.update(dt, me ? G.hour : 18.2, gloom, mist, camera.position, px, py, pz);
  FX.updateFx(dt); UI.frame(dt);
  aimRays(); if (composer) composer.render(dt); else renderer.render(scene, camera);
  moodT -= dt; if (moodT <= 0) { // tell the sound engine where we are: it picks the tune and the background sounds
    moodT = .5; const rg = me ? G.region : null;
    setScene({ place: !me ? 'title' : rg === 'village' ? 'village' : 'wild', night: G.world.night > .5, gloom: gloom > .4, indoors: !!rm, combat: !!me && G.now - me.lastCombat < 6 && !me.down, water: rg === 'lake', marsh: rg === 'marsh', hearth: !!me && !rm && Math.hypot(px, pz) < 14, snow: G.world.look.snow > .5, season: SN.season(), festive: !!me && !rm && SE.lit() && Math.hypot(px, pz) < 40 }); }
  saveT += dt; if (saveT > 15 && me) { saveT = 0; R.saveStore(); }
}
addEventListener('pointerdown', initAudio, true); addEventListener('keydown', initAudio, true); // browsers only allow sound after the first tap or key
G.debug = { GM, R, UI, net, height, mk: makeItem, CL: CLASSES, MD, CO, ST, AU, SE, SN, A1 }; window.VAEL = G;
requestAnimationFrame(() => setTimeout(boot, 30)); // let the loading screen paint first
