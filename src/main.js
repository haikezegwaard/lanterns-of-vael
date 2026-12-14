import { loadChars } from './chars.js';
import * as MD from './models.js';
import * as THREE from 'three';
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

let renderer, scene, camera, composer, last = 0, saveT = 0, moodT = 0, basePR = 1, resScale = 1, ftAvg = 16, resT = 0;
const keys = {}, ptrs = new Map(), camPos = new THREE.Vector3(0, 30, 50), camLook = new THREE.Vector3(), want = new THREE.Vector3();
let joyId = null, joyO = null, pinch = 0;

async function boot() {
  const t0 = performance.now();
  const st = R.loadStore(), mobile = matchMedia('(pointer:coarse)').matches;
  setLang(st.set.lang || ((navigator.language || 'en').toLowerCase().startsWith('nl') ? 'nl' : 'en'));
  const q = st.set.quality === 'auto' || !st.set.quality ? (mobile ? 'low' : 'high') : st.set.quality;
  const Q = G.Q = { high: q === 'high', shadows: q === 'high', bloom: q === 'high' };
  const canvas = document.getElementById('c');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !Q.bloom, powerPreference: 'high-performance' });
  basePR = Math.min(devicePixelRatio || 1, Q.high ? 1.75 : 1.5); renderer.setPixelRatio(basePR);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08; document.body.classList.toggle('low', !Q.high);
  if (Q.shadows) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; }
  scene = G.scene = new THREE.Scene(); camera = G.camera = new THREE.PerspectiveCamera(58, 1, .25, 2600);
  G.world = new World(scene, Q, renderer); FX.initFx(scene); initPortrait(renderer); G.portrait = drawPortrait;
  if (Q.bloom) {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
    composer.addPass(new RenderPass(scene, camera)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), .3, .5, 1.0));
    // gentle film grade: slightly muted colours, cool shadows / warm highlights, vignette
    composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c=texture2D(tDiffuse,vUv); float l=dot(c.rgb,vec3(.2126,.7152,.0722)); c.rgb=mix(vec3(l),c.rgb,.86); c.rgb*=mix(vec3(.93,.98,1.08),vec3(1.05,1.,.93),smoothstep(0.,.9,l)); vec2 d=vUv-.5; c.rgb*=1.-dot(d,d)*.55; gl_FragColor=c; }' }));
    composer.addPass(new OutputPass());
  }
  const bootEl = document.getElementById('boot'), bootTxt = bootEl.lastChild.textContent;
  try { await loadChars('models/', k => { bootEl.lastChild.textContent = bootTxt + ' ' + Math.round(k * 100) + '%'; }); } catch (e) { console.warn('character models unavailable - using simple figures', e); }
  UI.initUI(); GM.setupObjects(); GM.initNet();
  G.hooks = { changed: () => { GM.updateMarkers(); UI.refresh(); } };
  try { await Promise.all([document.fonts.load('800 26px Nunito'), document.fonts.load('700 20px Cinzel')]); } catch (e) { }
  resize(); addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 300));
  bindInput(canvas);
  G.debug.renderer = renderer; G.debug.bootMs = Math.round(performance.now() - t0);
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
    if (e.target.tagName === 'INPUT') return; const k = e.key.toLowerCase(); if (k === 'tab' || k === ' ') e.preventDefault(); if (e.repeat) return; keys[k] = true; initAudio();
    if (!G.me) return;
    if (k === 'escape') { UI.panelOpen() ? UI.closePanel() : UI.open('settings'); return; }
    const P = { i: 'bag', b: 'bag', l: 'quests', j: 'quests', c: 'hero', m: 'map', p: 'social', t: G.others.size ? 'chat' : undefined }[k]; if (P) { UI.open(P); return; }
    if (UI.panelOpen()) return;
    if (k >= '1' && k <= '4' && k.length === 1) { if (+k <= CLASSES[G.me.c.cls].skills.length) GM.useSkill(+k - 1); } else if (k === 'q') GM.usePotion(); else if (k === 'f') GM.callPet(); else if (k === 'shift') GM.roll(); else if (k === 'e' || k === 'f' || k === 'enter') GM.interact(); else if (k === 'tab') cycleTarget();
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
  if (kx || ky) { I.x = kx; I.y = ky; } else { I.x = I.jx || 0; I.y = I.jy || 0; }
  I.attack = !!(I.btn || keys[' ']);
}
function updateCamera(dt) {
  const cam = G.cam, me = G.me; let tx = 0, ty = 9, tz = 0, d = 52, pitch = .3;
  if (me) {
    tx = me.x; ty = Math.max(me.y, -.3) + 1.8; tz = me.z; d = cam.dist; pitch = cam.pitch;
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
function loop(ts) {
  requestAnimationFrame(loop); if (G.debug.skip) return;
  const raw = (ts - last) / 1000 || .016; let dt = Math.min(.05, raw); last = ts;
  // automatic resolution: if frames run slow, render fewer pixels (and creep back up when there is headroom)
  ftAvg += (Math.min(raw, .1) * 1000 - ftAvg) * .05; resT += raw;
  if (resT > 2 && !G.debug.skip) { resT = 0; const old = resScale; if (ftAvg > 24 && resScale > .55) resScale = Math.max(.55, resScale - .12); else if (ftAvg < 17.5 && resScale < 1) resScale = Math.min(1, resScale + .06); if (old !== resScale) resize(); }
  const sim = G.hitstop > 0 ? (G.hitstop -= dt, dt * .12) : dt;
  pollInput(); GM.update(sim); updateCamera(dt);
  const me = G.me, px = me ? me.x : 0, pz = me ? me.z : 0, py = me ? me.y : 3.4;
  const rm = me && me.inside, gloom = me && !rm ? GM.gloomAt(px, pz) : 0, mist = rm ? 0 : biome(px, pz).marsh;
  G.world.update(dt, me ? G.hour : 18.2, gloom, mist, camera.position, px, py, pz);
  FX.updateFx(dt); UI.frame(dt);
  if (composer) composer.render(dt); else renderer.render(scene, camera);
  moodT -= dt; if (moodT <= 0) { // tell the sound engine where we are: it picks the tune and the background sounds
    moodT = .5; const rg = me ? G.region : null;
    setScene({ place: !me ? 'title' : rg === 'village' ? 'village' : 'wild', night: G.world.night > .5, gloom: gloom > .4, indoors: !!rm, combat: !!me && G.now - me.lastCombat < 6 && !me.down, water: rg === 'lake', marsh: rg === 'marsh', hearth: !!me && !rm && Math.hypot(px, pz) < 14, snow: G.world.look.snow > .5, season: SN.season(), festive: !!me && !rm && SE.lit() && Math.hypot(px, pz) < 40 }); }
  saveT += dt; if (saveT > 15 && me) { saveT = 0; R.saveStore(); }
}
addEventListener('pointerdown', initAudio, true); addEventListener('keydown', initAudio, true); // browsers only allow sound after the first tap or key
G.debug = { GM, R, UI, net, height, mk: makeItem, CL: CLASSES, MD, CO, ST, AU, SE, SN, A1 }; window.VAEL = G;
requestAnimationFrame(() => setTimeout(boot, 30)); // let the loading screen paint first
