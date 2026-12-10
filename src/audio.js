// Tiny procedural sound engine: no audio files, everything is synthesised with WebAudio.
let ctx = null, sfxG, musG, echo, soundOn = true, musicOn = true;
const last = {};
export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC(); const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.connect(ctx.destination); // keeps loud moments from crackling
  sfxG = ctx.createGain(); sfxG.gain.value = soundOn ? .9 : 0; sfxG.connect(comp);
  musG = ctx.createGain(); musG.gain.value = musicOn ? .75 : 0; musG.connect(comp);
  echo = ctx.createDelay(1); echo.delayTime.value = .42; const fb = ctx.createGain(); fb.gain.value = .45; const lp = ctx.createBiquadFilter(); lp.frequency.value = 1800;
  echo.connect(lp).connect(fb).connect(echo); lp.connect(musG);
  loop();
}
export function setAudio(s, m) { soundOn = s; musicOn = m; if (ctx) { sfxG.gain.value = s ? .9 : 0; musG.gain.setTargetAtTime(m ? .75 : 0, ctx.currentTime, .3); } }
function tone(f, dur, type = 'sine', vol = .15, slide = 0, delay = 0, dest = sfxG, att = .01) {
  const o = ctx.createOscillator(), g = ctx.createGain(), t0 = ctx.currentTime + delay; o.type = type; o.frequency.setValueAtTime(f, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t0 + dur);
  g.gain.setValueAtTime(.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + att); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
  o.connect(g).connect(dest); o.start(t0); o.stop(t0 + dur + .05);
}
let nbuf = null;
function nb() { if (!nbuf) { nbuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return nbuf; }
function noise(dur, vol = .2, freq = 1000, type = 'bandpass', delay = 0, slide = 0) {
  nb();
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t0 = ctx.currentTime + delay; s.buffer = nbuf; s.loop = true; f.type = type; f.frequency.setValueAtTime(freq, t0);
  if (slide) f.frequency.exponentialRampToValueAtTime(freq * slide, t0 + dur);
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur); s.connect(f).connect(g).connect(sfxG); s.start(t0); s.stop(t0 + dur + .05);
}
const arp = (fs, step, dur, type = 'sine', vol = .12) => fs.forEach((f, i) => tone(f, dur, type, vol, 0, i * step));
const S = {
  door: () => { noise(.12, .2, 260); tone(110, .12, 'triangle', .1, .6); },
  combo: () => { arp([523, 784, 1047], .05, .3, 'triangle'); noise(.12, .14, 1800); },
  swing: () => noise(.16, .16, 700, 'bandpass', 0, 2.5), hit: () => { noise(.08, .22, 320); tone(150, .09, 'square', .06, .5); }, bow: () => { tone(620, .1, 'triangle', .1, .5); noise(.1, .08, 3200); },
  zap: () => tone(900, .16, 'sine', .1, .5), fire: () => noise(.45, .18, 400, 'bandpass', 0, 3), boom: () => { noise(.55, .4, 160, 'lowpass'); tone(75, .45, 'sine', .3, .4); },
  ice: () => { tone(1900, .45, 'sine', .08, .35); noise(.3, .08, 5200); }, heal: () => arp([523, 659, 784, 1047], .07, .45), roots: () => noise(.5, .15, 240, 'bandpass', 0, .5),
  shield: () => { tone(220, .35, 'triangle', .14); tone(330, .35, 'triangle', .1, 0, .04); }, buff: () => arp([440, 554, 659], .06, .35, 'triangle'), roll: () => noise(.2, .1, 500, 'bandpass', 0, .4),
  hurt: () => { tone(200, .16, 'sawtooth', .1, .5); noise(.1, .12, 200, 'lowpass'); }, down: () => arp([330, 262, 196, 131], .16, .5, 'triangle', .14), revive: () => arp([262, 330, 392, 523], .09, .5),
  potion: () => arp([500, 620, 760], .05, .2), pick: () => arp([700, 930], .06, .15, 'triangle', .1), coin: () => arp([1200, 1600], .05, .14, 'square', .05), chest: () => arp([523, 659, 784, 1047, 1319], .06, .35, 'triangle'),
  click: () => tone(660, .06, 'triangle', .07), deny: () => tone(140, .15, 'square', .06), equip: () => { noise(.08, .12, 2500); tone(420, .1, 'triangle', .08); }, forge: () => { tone(1500, .25, 'triangle', .12); noise(.06, .2, 3000); tone(1500, .25, 'triangle', .1, 0, .2); },
  quest: () => arp([392, 523], .12, .4, 'triangle'), ready: () => arp([523, 659, 784], .09, .4, 'triangle'), complete: () => arp([392, 523, 659, 784, 1047], .1, .6, 'triangle', .14),
  levelup: () => { arp([262, 330, 392, 523, 659, 784], .08, .7, 'triangle', .15); tone(131, 1.2, 'sine', .15); }, lore: () => arp([587, 440, 587, 880], .14, .7, 'sine', .08),
  free: () => arp([880, 1175, 1568], .05, .3, 'sine', .07), boss: () => { arp([196, 262, 330, 392, 523, 659, 784], .09, .9, 'triangle', .14); noise(.8, .25, 150, 'lowpass'); },
  lantern: () => { arp([262, 392, 523, 659, 784, 1047, 1319], .13, 1.6, 'sine', .14); tone(65, 2.5, 'sine', .25); }, travel: () => { tone(300, .5, 'sine', .1, 3); noise(.4, .06, 2000, 'bandpass', 0, 3); },
  warn: () => { tone(500, .12, 'square', .05); tone(500, .12, 'square', .05, 0, .18); }, horn: () => { tone(147, 1.1, 'sawtooth', .1); tone(220, 1.1, 'sawtooth', .07, 0, .1); },
  meow: () => { tone(700, .3, 'triangle', .12, 1.5); tone(900, .25, 'triangle', .1, .6, .28); }, join: () => arp([523, 784], .1, .3, 'triangle'),
};
export function sfx(n) { if (!ctx || !soundOn || !S[n]) return; const now = ctx.currentTime; if (last[n] && now - last[n] < .05) return; last[n] = now; try { S[n](); } catch (e) { } }

// ================= music, ambience, footsteps, voices =================
// What the player is in right now decides what is heard: set once a second by the game.
let scene = { place: 'title', night: false, gloom: false, indoors: false, combat: false, water: false, marsh: false, hearth: false, festive: false };
export function setScene(s) { scene = s; }
const hz = n => 440 * Math.pow(2, (n - 69) / 12); // MIDI note -> frequency
// instruments (all scheduled at an absolute time t)
function env(g, t, a, peak, dur) { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + dur); }
function osc(type, f, t, dur, peak, a, dest, detune = 0) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; o.detune.value = detune; env(g, t, a, peak, dur); o.connect(g).connect(dest); o.start(t); o.stop(t + dur + .05); return o; }
const pluck = (n, t, v = .09, dest = musG) => { osc('triangle', hz(n), t, 1.1, v, .004, dest); osc('sine', hz(n) * 2, t, .5, v * .35, .004, dest); osc('sine', hz(n), t, 1.4, v * .25, .004, echo); };
const flute = (n, t, dur, v = .07) => { const o = osc('sine', hz(n), t, dur + .12, v, .07, musG), l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 5.2; lg.gain.value = hz(n) * .006; l.connect(lg).connect(o.frequency); l.start(t + .15); l.stop(t + dur + .2); osc('triangle', hz(n) * 2, t, dur, v * .12, .1, musG); };
const pad = (notes, t, dur, v = .028) => notes.forEach((n, i) => { osc('sine', hz(n), t, dur, v, dur * .3, musG); osc('triangle', hz(n), t, dur, v * .45, dur * .35, musG, 7); });
const bass = (n, t, dur, v = .1) => osc('sine', hz(n), t, dur, v, .02, musG);
const bell = (n, t, v = .05) => { osc('sine', hz(n), t, 2.2, v, .005, musG); osc('sine', hz(n) * 2.76, t, 1.1, v * .3, .005, echo); };
const drum = (t, v = .2) => { const o = osc('sine', 120, t, .22, v, .004, musG); o.frequency.exponentialRampToValueAtTime(48, t + .18); nz(t, .07, v * .5, 260, 'lowpass', musG); };
const shaker = (t, v = .03) => nz(t, .04, v, 6000, 'highpass', musG);
function nz(t, dur, vol, freq, type, dest, slide = 0) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = nb(); s.loop = true; f.type = type; f.frequency.setValueAtTime(freq, t); if (slide) f.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f).connect(g).connect(dest); s.start(t, Math.random() * .8); s.stop(t + dur + .05);
}
// tunes: a chord progression (root note, minor?), a tempo, and which instruments play
const TUNES = {
  title: { bpm: 66, prog: [[62, 1], [58, 0], [53, 0], [60, 0]], lute: 1, flute: .5, pad: 1 },
  village: { bpm: 92, prog: [[53, 0], [60, 0], [62, 1], [58, 0], [53, 0], [60, 0], [58, 0], [60, 0]], lute: 1, flute: .8, pad: .6, bass: 1 },
  indoors: { bpm: 104, prog: [[55, 0], [62, 0], [64, 1], [60, 0]], lute: 1, flute: .35, bass: 1 },
  wild: { bpm: 76, prog: [[62, 1], [60, 0], [55, 0], [62, 1]], lute: .55, flute: .45, pad: 1 },
  festive: { bpm: 112, prog: [[60, 0], [65, 0], [67, 0], [60, 0], [57, 1], [65, 0], [67, 0], [60, 0]], lute: 1, flute: .8, box: .8, bass: 1, bells: 1 },
  night: { bpm: 58, prog: [[57, 1], [53, 0], [60, 0], [55, 0]], box: 1, pad: 1 },
  gloom: { bpm: 50, prog: [[50, 1], [50, 1], [49, 1], [50, 1]], drone: 1, box: .4 },
};
const ARP = [0, 2, 1, 2, 3, 2, 1, 2];
let nextT = 0, stepI = 0, tune = TUNES.title, mel = 67, sched = null;
const chordOf = ([r, m]) => [r, r + (m ? 3 : 4), r + 7, r + 12];
function musicStep(t, i) {
  const bar = Math.floor(i / 8), st = i % 8, T = tune, ch = chordOf(T.prog[bar % T.prog.length]), sc = T.prog[bar % T.prog.length][1] ? [0, 2, 3, 5, 7, 10] : [0, 2, 4, 7, 9], d = 60 / T.bpm / 2;
  if (st === 0) { if (T.pad) pad(ch.slice(0, 3), t, d * 8 + .6, .026 * T.pad); if (T.bass) bass(ch[0] - 12, t, d * 3.5); if (T.drone) { osc('sawtooth', hz(ch[0] - 24), t, d * 8 + 1, .035, 2, musG); osc('sine', hz(ch[0] - 12) * 1.005, t, d * 8 + 1, .05, 2, musG); } }
  if (T.bass && st === 4) bass(ch[0] - 12 + 7, t, d * 2.5, .07);
  if (T.lute && (T.lute >= 1 || st % 2 === 0)) pluck(ch[ARP[st]], t, st === 0 ? .085 : .06);
  if (T.box && (st === 0 || st === 3 || st === 6 || Math.random() < .25)) bell(ch[[0, 2, 1, 3][Math.floor(Math.random() * 4)]] + 12, t, .04 * T.box);
  if (T.flute && bar % 4 < 2 + T.flute && (st % 2 === 0 || Math.random() < .3) && Math.random() < T.flute) { // a little wandering melody that leans on the chord
    const root = ch[0] + 12, opts = sc.map(s => root + s).concat(sc.map(s => root + 12 + s)).filter(n => Math.abs(n - mel) <= 5 && n !== mel); mel = opts.length ? opts[Math.floor(Math.random() * opts.length)] : root + 7; if (mel > 86) mel -= 12; if (mel < 64) mel += 12;
    flute(mel, t, d * (Math.random() < .35 ? 2 : 1) * .95, .06);
  }
  if (T.bells) { shaker(t, st % 2 ? .02 : .04); if (st % 4 === 0) osc('sine', 3300, t, .12, .015, .004, musG); } // sleigh bells
  if (scene.combat && scene.place !== 'title') { if (st === 0 || st === 3 || st === 6) drum(t, st === 0 ? .26 : .17); if (st % 2) shaker(t, .035); if (st === 0 || st === 4) osc('sawtooth', hz(ch[0] - 12), t, d * 1.8, .05, .01, musG); }
}
function loop() {
  clearInterval(sched); sched = setInterval(() => {
    if (!ctx || ctx.state !== 'running') return; const now = ctx.currentTime;
    if (musicOn) { if (nextT < now) { nextT = now + .08; } while (nextT < now + .45) { if (stepI % 8 === 0) tune = TUNES[scene.place === 'title' ? 'title' : scene.gloom ? 'gloom' : scene.festive ? 'festive' : scene.indoors ? 'indoors' : scene.night ? 'night' : scene.place === 'village' ? 'village' : 'wild']; musicStep(nextT, stepI++); nextT += 60 / tune.bpm / 2; } }
    ambience(now);
  }, 110);
}
// ---- ambience: wind, birds by day, crickets at night, water, frogs, a crackling fire ----
let wind = null, ambT = 0;
function ambience(now) {
  if (!wind) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = nb(); s.loop = true; f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = .4; g.gain.value = 0; s.connect(f).connect(g).connect(sfxG); s.start(); wind = { g, f }; }
  if (now < ambT) return; ambT = now + .5; const out = !scene.indoors && scene.place !== 'title', r = Math.random;
  wind.g.gain.setTargetAtTime(out ? (.035 + r() * .05) * (scene.gloom ? 1.6 : 1) : .006, now, 1.2); wind.f.frequency.setTargetAtTime(scene.water ? 900 : 300 + r() * 300, now, 1.5);
  if (!soundOn) return;
  if (out && !scene.night && !scene.gloom && r() < .3) { const f0 = 2400 + r() * 2200, n = 2 + Math.floor(r() * 4), v = .018 + r() * .02; for (let i = 0; i < n; i++) { const t = now + r() * .2 + i * (.09 + r() * .05), o = osc('sine', f0 * (1 + r() * .1), t, .08, v, .01, sfxG); o.frequency.exponentialRampToValueAtTime(f0 * (r() < .5 ? 1.25 : .8), t + .07); } }
  if (out && scene.night && !scene.gloom && r() < .55) { const f0 = 4100 + r() * 500; for (let i = 0; i < 7; i++) osc('sine', f0, now + i * .055, .035, .012, .005, sfxG); }
  if (out && scene.marsh && r() < .18) for (let i = 0; i < 2; i++) { const t = now + i * .32, o = osc('square', 96, t, .2, .022, .02, sfxG); o.frequency.exponentialRampToValueAtTime(70, t + .18); }
  if (scene.indoors || scene.hearth) { const n = 1 + Math.floor(r() * 3), v = scene.indoors ? .05 : .03; for (let i = 0; i < n; i++) nz(now + r() * .5, .03 + r() * .03, v * (.4 + r()), 1400 + r() * 2500, 'highpass', sfxG); if (r() < .4) nz(now, .6, v * .5, 180, 'lowpass', sfxG); }
}
// footsteps: 'grass', 'stone' or 'wood'
export function step(surface) {
  if (!ctx || !soundOn || ctx.state !== 'running') return; const t = ctx.currentTime, r = Math.random;
  if (surface === 'wood') { nz(t, .07, .1, 420 + r() * 120, 'lowpass', sfxG); osc('sine', 150 + r() * 30, t, .06, .05, .004, sfxG); }
  else if (surface === 'stone') { nz(t, .045, .07, 1900 + r() * 600, 'bandpass', sfxG); nz(t, .03, .04, 600, 'lowpass', sfxG); }
  else nz(t, .08, .05, 700 + r() * 500, 'bandpass', sfxG, .6);
}
// a villager "speaks": a few short notes in their own voice (pitch from who they are)
export function speak(who, n = 7) {
  if (!ctx || !soundOn || ctx.state !== 'running') return; let h = 0; for (const c of who) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const base = { fenna: 520, mara: 330, wil: 360, hilde: 300, bram: 150, joris: 175, tobias: 215, roos: 290 }[who] || 200 + h % 180, t0 = ctx.currentTime;
  for (let i = 0; i < n; i++) { const f = base * (1 + ((h >> (i % 20)) % 7 - 3) * .045 + (Math.random() - .5) * .06), t = t0 + i * .085 + (i > 3 ? .05 : 0); osc('triangle', f, t, .075, .07, .008, sfxG); osc('sine', f * 2, t, .05, .02, .008, sfxG); }
}
export function setMood() { } // kept for older callers: the scene decides the music now
