// Sound without audio files: everything is built with WebAudio, but with the tools a film score uses rather than beeps:
// a hall reverb (generated impulse response), a string ensemble (detuned saws behind a slow filter), plucked strings (Karplus-Strong),
// a breathy flute, a horn, a wordless choir and deep drums. Weapon and world sounds are layered from noise, body and metal partials.
let ctx = null, master, sfxG, musG, ambG, hallIn, roomIn, grp = null, soundOn = true, musicOn = true, sr = 44100;
const last = {}, R = Math.random, rv = (a = .16) => 1 + (R() - .5) * a, hz = n => 440 * 2 ** ((n - 69) / 12), pick = a => a[Math.floor(R() * a.length)];
function impulse(dur, decay) { const n = Math.floor(sr * dur), b = ctx.createBuffer(2, n, sr), pre = Math.floor(sr * .012);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lp = 0; for (let i = pre; i < n; i++) { const t = i / n; lp += (R() * 2 - 1 - lp) * (.85 - .72 * Math.sqrt(t)); d[i] = lp * (1 - t) ** decay; } } return b; }
export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC(); sr = ctx.sampleRate; master = ctx.createDynamicsCompressor(); master.threshold.value = -15; master.ratio.value = 4; master.attack.value = .01; master.release.value = .3; master.connect(ctx.destination);
  const G = v => { const g = ctx.createGain(); g.gain.value = v; return g; }, conv = (dur, decay, out) => { const c = ctx.createConvolver(); c.buffer = impulse(dur, decay); const o = G(out); c.connect(o).connect(master); return c; };
  sfxG = G(soundOn ? .9 : 0); sfxG.connect(master); ambG = G(soundOn ? .8 : 0); ambG.connect(master); musG = G(musicOn ? .95 : 0); musG.connect(master);
  const hall = conv(4.2, 2.4, .9), room = conv(1.3, 2.8, .6); hallIn = G(1); hallIn.connect(hall); roomIn = G(1); roomIn.connect(room); const send = G(.85); musG.connect(send).connect(hallIn); // all music plays in the hall
  setInterval(tick, 120);
}
export function setAudio(s, m) { soundOn = s; musicOn = m; if (ctx) { sfxG.gain.value = s ? .9 : 0; ambG.gain.value = s ? .8 : 0; musG.gain.setTargetAtTime(m ? .95 : 0, ctx.currentTime, .4); } }

// ================= building blocks =================
let nbuf = null;
const nb = () => { if (!nbuf) { nbuf = ctx.createBuffer(1, sr * 2, sr); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1; } return nbuf; };
// where a sound goes: dry into its bus, plus a share into the room (effects) or the hall (music)
const out = (node, bus, wet = .2, rev = roomIn) => { node.connect(bus); if (wet > 0 && (bus === fx || bus === sfxG || bus === ambG)) { const w = ctx.createGain(); w.gain.value = wet; node.connect(w).connect(rev); } };
function osc(type, f, t, dur, peak, att, dest, o2 = {}) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (o2.to) o.frequency.exponentialRampToValueAtTime(Math.max(20, o2.to), t + (o2.sl || dur)); if (o2.det) o.detune.value = o2.det;
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(peak, t + att); if (o2.hold) g.gain.setValueAtTime(peak, t + att + o2.hold); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + .05); return o; }
function nz(t, dur, peak, f0, o2 = {}) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = nb(); s.loop = true; s.playbackRate.value = .7 + R() * .6; f.type = o2.type || 'bandpass'; f.Q.value = o2.q || .9; f.frequency.setValueAtTime(f0, t);
  if (o2.to) f.frequency.exponentialRampToValueAtTime(o2.to, t + (o2.sl || dur)); const a = o2.att || .004; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f).connect(g); g.connect(o2.dest || fx); s.start(t, R()); s.stop(t + dur + .05); }
// struck metal: a handful of partials that do not line up, each dying at its own speed
function metal(t, f, dur, peak, ratios = [1, 2.76, 5.4, 8.93], dest = fx) { ratios.forEach((r, i) => osc(i ? 'sine' : 'triangle', f * r * rv(.02), t, dur / (1 + i * .55), peak / (1 + i * .7), .002, dest)); }
const thud = (t, f0, f1, dur, peak, dest = fx) => osc('sine', f0, t, dur, peak, .004, dest, { to: f1, sl: dur * .7 });
// plucked string (harp, lute): a burst of noise circling in a short delay that slowly loses its top
const ksC = {};
function ks(n, bright) { const key = n + (bright ? 'b' : ''); if (ksC[key]) return ksC[key]; const N = Math.round(sr / hz(n) - .5), len = Math.floor(sr * (n < 55 ? 4 : 3)), b = ctx.createBuffer(1, len, sr), d = b.getChannelData(0), ring = new Float32Array(N);
  let lp = 0; for (let i = 0; i < N; i++) { lp += (R() * 2 - 1 - lp) * (bright ? .8 : .45); ring[i] = lp; } const damp = bright ? .9972 : .9955; let k = 0;
  for (let i = 0; i < len; i++) { const c = ring[k], nx = ring[(k + 1) % N]; d[i] = c * Math.min(1, (len - i) / 3000); ring[k] = (c + nx) * .5 * damp; k = (k + 1) % N; } b.rate = hz(n) * (N + .5) / sr; return ksC[key] = b; }
function pluck(n, t, v, dest, bright, wet = .5) { const s = ctx.createBufferSource(), g = ctx.createGain(), b = ks(n, bright); s.buffer = b; s.playbackRate.value = b.rate; g.gain.value = v * (bright ? .9 : 1.5); s.connect(g); out(g, dest, wet, hallIn); s.start(t); }
// string ensemble: every note is three saws a little apart, the whole chord swells behind a filter that opens and closes
function strings(notes, t, dur, v, bright, dest, lean) { const f = ctx.createBiquadFilter(), g = ctx.createGain(), a = Math.min(2.6, dur * .4); f.type = 'lowpass'; f.Q.value = .5; f.frequency.setValueAtTime(bright * .55, t); f.frequency.linearRampToValueAtTime(bright, t + dur * .55); f.frequency.linearRampToValueAtTime(bright * .5, t + dur + 2);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + dur * .7); g.gain.linearRampToValueAtTime(0, t + dur + 2.6);
  for (const n of notes) for (const det of lean ? [-7, 7] : [-11, 0, 9]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = det + (R() - .5) * 5; o.connect(f); o.start(t); o.stop(t + dur + 2.7); }
  f.connect(g); out(g, dest, .9, hallIn); }
function flute(n, t, dur, v, dest) { const g = ctx.createGain(), o = ctx.createOscillator(), o2 = ctx.createOscillator(), h = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain(), f = hz(n); o.frequency.value = f; o2.frequency.value = f * 2; h.gain.value = .22; l.frequency.value = 4.8; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * .006, t + Math.min(.5, dur));
  l.connect(lg); lg.connect(o.frequency); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .09); g.gain.setValueAtTime(v * .85, t + dur * .7); g.gain.linearRampToValueAtTime(0, t + dur + .25); o.connect(g); o2.connect(h).connect(g);
  nz(t, dur + .2, v * .5, f * 2, { q: 3, att: .05, dest: g }); out(g, dest, 1.1, hallIn); for (const x of [o, o2, l]) { x.start(t); x.stop(t + dur + .3); } }
function horn(n, t, dur, v, dest) { const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.Q.value = 1; f.frequency.setValueAtTime(260, t); f.frequency.linearRampToValueAtTime(820, t + .35); f.frequency.linearRampToValueAtTime(420, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .22); g.gain.setValueAtTime(v * .9, t + dur * .75); g.gain.linearRampToValueAtTime(0, t + dur + .5); for (const det of [-5, 5]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = det; o.connect(f); o.start(t); o.stop(t + dur + .6); }
  f.connect(g); out(g, dest, 1.2, hallIn); }
// a wordless choir: saws through the formants of "aah"
function choir(notes, t, dur, v, dest) { const g = ctx.createGain(), mix = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + dur * .45); g.gain.linearRampToValueAtTime(0, t + dur + 2);
  for (const [fq, q, a] of [[640, 5, 1], [1080, 7, .5], [2650, 9, .16]]) { const b = ctx.createBiquadFilter(), bg = ctx.createGain(); b.type = 'bandpass'; b.frequency.value = fq; b.Q.value = q; bg.gain.value = a; mix.connect(b).connect(bg).connect(g); }
  for (const n of notes) for (const det of [-14, 6, 15]) { const o = ctx.createOscillator(), l = ctx.createOscillator(), lg = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = det; l.frequency.value = 4.5 + R(); lg.gain.value = hz(n) * .004; l.connect(lg); lg.connect(o.frequency); o.connect(mix); for (const x of [o, l]) { x.start(t); x.stop(t + dur + 2.1); } }
  out(g, dest, 1.4, hallIn); }
const bell = (n, t, v, dest) => { const g = ctx.createGain(); g.gain.value = 1; osc('sine', hz(n), t, 2.4, v, .004, g); osc('sine', hz(n) * 4, t, .5, v * .25, .002, g); osc('sine', hz(n) * 2.76, t, .9, v * .12, .002, g); out(g, dest, .8, hallIn); };
const drum = (t, v, dest, low = 1) => { const g = ctx.createGain(); g.gain.value = 1; thud(t, 96 * low, 40 * low, .55, v, g); nz(t, .09, v * .6, 420, { type: 'lowpass', dest: g }); nz(t, .25, v * .12, 1400, { dest: g }); out(g, dest, .55, hallIn); };

// ================= effects =================
let fx; // where the effect that is being built sends its layers
const begin = (wet = .2, v = 1) => { fx = ctx.createGain(); fx.gain.value = v; out(fx, sfxG, wet); return ctx.currentTime; };
const chord = (ns, t, v = .12, gap = .07) => ns.forEach((n, i) => pluck(n, t + i * gap, v, sfxG, true, .6));
const S = {
  // ---- battle ----
  swing: t => { nz(t, .2, .3, 500 * rv(), { to: 2600, sl: .09, q: 1.6, att: .04 }); nz(t + .03, .2, .16, 2400, { to: 700, q: 1 }); },
  hit: t => { thud(t, 150 * rv(), 52, .13, .5); nz(t, .07, .4, 900, { type: 'lowpass' }); nz(t, .05, .2, 3200 * rv(), { q: 2 }); metal(t, 1900 * rv(.3), .16, .07, [1, 1.52, 2.31, 3.4]); },
  hurt: t => { thud(t, 120 * rv(), 44, .2, .5); nz(t, .12, .3, 520, { type: 'lowpass' }); nz(t + .02, .16, .1, 1700, { q: .7 }); },
  bow: t => { pluck(38 + Math.floor(R() * 3), t, .22, fx, true, 0); nz(t, .05, .14, 1800, { q: 2 }); nz(t + .03, .28, .14, 3200, { to: 1100, q: 1.2, att: .03 }); },
  zap: t => { nz(t, .26, .16, 2600, { to: 520, q: 2.4, att: .015 }); osc('sine', 760 * rv(), t, .22, .07, .01, fx, { to: 240 }); nz(t, .3, .05, 6200, { type: 'highpass' }); },
  fire: t => { nz(t, .7, .34, 240, { to: 1500, sl: .3, type: 'lowpass', att: .06 }); nz(t + .1, .6, .12, 2800, { q: .6, att: .1 }); thud(t + .04, 90, 38, .5, .3); for (let i = 0; i < 6; i++) nz(t + .1 + R() * .5, .03, .12, 2500 + R() * 3000, { q: 3 }); },
  boom: t => { thud(t, 82, 26, 1, .8); nz(t, .9, .55, 520, { to: 70, type: 'lowpass' }); nz(t, .14, .3, 2400, { q: .6 }); for (let i = 0; i < 5; i++) nz(t + .15 + R() * .5, .05, .1, 600 + R() * 1500, { q: 2 }); },
  ice: t => { metal(t, 2300 * rv(.1), .7, .07, [1, 1.31, 1.83, 2.67, 3.52]); nz(t, .45, .16, 7200, { to: 3200, q: 1.2 }); for (let i = 0; i < 4; i++) nz(t + .05 + i * .05, .03, .1, 4500 + R() * 3000, { q: 5 }); },
  roots: t => { thud(t, 70, 34, .7, .4); nz(t, .7, .26, 260, { to: 120, type: 'lowpass', att: .08 }); for (let i = 0; i < 9; i++) nz(t + R() * .55, .04, .14, 500 + R() * 1400, { q: 4 }); },
  shield: t => { metal(t, 560 * rv(.08), .9, .16); nz(t, .05, .3, 3800, { q: 1 }); thud(t, 180, 70, .14, .3); },
  combo: t => { metal(t, 740, 1, .13, [1, 2.76, 5.4]); nz(t, .3, .18, 1500, { to: 5200, q: 1.5, att: .05 }); thud(t, 130, 50, .2, .35); },
  roll: t => { nz(t, .28, .2, 420, { to: 1300, sl: .12, q: .8, att: .06 }); thud(t + .2, 110, 55, .12, .22); },
  buff: t => { nz(t, .9, .08, 3200, { to: 6400, q: 2, att: .3 }); for (const [i, n] of [62, 69, 74].entries()) osc('sine', hz(n + 12), t + i * .07, 1.1, .05, .12, fx); },
  heal: t => { nz(t, 1.1, .07, 2400, { to: 5200, q: 2, att: .4 }); [62, 66, 69, 74, 78].forEach((n, i) => pluck(n + 12, t + i * .09, .09, fx, true, .5)); },
  down: t => { drum(t, .7, fx, .8); strings([38, 45], t, 1.6, .05, 500, fx, true); },
  revive: t => { strings([50, 57, 62, 66], t, 1.4, .035, 1500, fx, true); [62, 69, 74, 78].forEach((n, i) => pluck(n, t + .1 + i * .11, .1, fx, true, .6)); },
  warn: t => { drum(t, .6, fx); drum(t + .26, .45, fx); },
  horn: t => { horn(50, t, 1.2, .16, fx); horn(57, t + .9, 1.6, .18, fx); },
  boss: t => { drum(t, .9, fx, .7); drum(t + .5, .7, fx, .7); horn(38, t, 2.4, .2, fx); horn(45, t + .1, 2.4, .12, fx); nz(t, 2, .2, 120, { type: 'lowpass', att: .5 }); },
  // ---- world ----
  door: t => { const f = 150 * rv(.3); osc('sawtooth', f, t, .36, .05, .08, fx, { to: f * 1.5, sl: .3 }); nz(t, .34, .12, 900, { to: 1500, q: 7, att: .08 }); thud(t + .34, 120, 60, .12, .4); nz(t + .34, .05, .25, 1400, { type: 'lowpass' }); },
  chest: t => { nz(t, .3, .1, 700, { to: 1300, q: 6, att: .1 }); thud(t + .28, 140, 70, .12, .3); metal(t + .3, 1500, .5, .05, [1, 1.5, 2.3]); chord([62, 69, 74, 78], t + .4, .1); },
  coin: t => { metal(t, 3100 * rv(.1), .3, .09, [1, 1.47, 2.09, 2.9]); metal(t + .07, 3600 * rv(.1), .34, .08, [1, 1.52, 2.2]); },
  potion: t => { nz(t, .04, .25, 900, { q: 3 }); for (let i = 0; i < 4; i++) osc('sine', 300 + i * 70 + R() * 40, t + .08 + i * .09, .09, .12, .01, fx, { to: 520 + i * 80 }); },
  pick: t => { nz(t, .12, .18, 1800, { to: 600, q: 1.2 }); pluck(69, t + .02, .07, fx, true, .3); },
  equip: t => { nz(t, .16, .2, 1200, { to: 500, q: .8, att: .03 }); metal(t + .08, 2400 * rv(.2), .22, .05, [1, 1.6, 2.5]); thud(t + .1, 160, 80, .08, .15); },
  forge: t => { for (const d of [0, .34]) { metal(t + d, 1250, 1.1, .14, [1, 2.32, 3.9, 5.7]); nz(t + d, .04, .4, 3000, { q: .7 }); thud(t + d, 200, 90, .08, .25); } },
  click: t => { nz(t, .03, .14, 2300 * rv(), { q: 2.5 }); thud(t, 420, 240, .04, .07); },
  deny: t => { thud(t, 110, 70, .16, .25); nz(t, .08, .1, 400, { type: 'lowpass' }); },
  travel: t => { nz(t, 1.1, .2, 300, { to: 4200, sl: .8, q: 1.4, att: .4 }); strings([62, 69, 74], t, .9, .03, 2400, fx, true); bell(86, t + .7, .05, fx); },
  lantern: t => { drum(t, .5, fx, .7); strings([38, 50, 57, 62, 66], t, 3.2, .035, 2000, fx); [62, 66, 69, 74, 78, 81, 86].forEach((n, i) => pluck(n, t + .3 + i * .16, .12, fx, true, .8)); bell(86, t + 1.5, .06, fx); },
  meow: t => { const o = osc('sawtooth', 620, t, .42, .07, .06, ctx.createGain()); const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.Q.value = 4; f.frequency.setValueAtTime(1100, t); f.frequency.linearRampToValueAtTime(2200, t + .15); f.frequency.linearRampToValueAtTime(900, t + .4); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.5, t + .06); g.gain.linearRampToValueAtTime(0, t + .42); o.frequency.linearRampToValueAtTime(820, t + .14); o.frequency.linearRampToValueAtTime(520, t + .42); o.disconnect(); o.connect(f).connect(g).connect(fx); },
  splash: t => { nz(t, .5, .4, 900, { to: 300, type: 'lowpass', att: .02 }); nz(t, .3, .22, 2600, { q: .8 }); thud(t, 120, 60, .2, .25); for (let i = 0; i < 5; i++) nz(t + .08 + R() * .3, .04, .1, 1800 + R() * 2500, { q: 3 }); },
  swim: t => { nz(t, .45, .13, 600, { to: 1500, sl: .2, q: 1, att: .12 }); nz(t + .2, .3, .06, 2300, { q: .9, att: .1 }); },
  // ---- story ----
  quest: t => chord([57, 62, 69], t, .12, .1), ready: t => chord([62, 66, 69, 74], t, .11, .08), join: t => chord([69, 74], t, .1, .12), free: t => { bell(81, t, .05, fx); bell(88, t + .12, .04, fx); },
  lore: t => { strings([50, 57], t, 1.6, .03, 900, fx, true); [74, 69, 72, 62].forEach((n, i) => pluck(n, t + i * .22, .1, fx, false, .8)); },
  complete: t => { strings([50, 57, 62, 66], t, 1.5, .03, 1700, fx, true); [62, 66, 69, 74, 78].forEach((n, i) => pluck(n, t + i * .1, .12, fx, true, .7)); drum(t, .3, fx); },
  levelup: t => { drum(t, .6, fx, .8); horn(50, t, 1.5, .1, fx); horn(57, t + .05, 1.5, .08, fx); strings([62, 66, 69, 74], t + .1, 2, .035, 2200, fx); [74, 78, 81, 86].forEach((n, i) => pluck(n, t + .35 + i * .12, .12, fx, true, .8)); },
};
export function sfx(n) { if (!ctx || !soundOn || !S[n]) return; const now = ctx.currentTime; if (last[n] && now - last[n] < .05) return; last[n] = now; try { S[n](begin(n === 'click' || n === 'deny' ? .05 : .25)); } catch (e) { } }
// footsteps: grass rustles, stone clicks, wood knocks hollow, snow creaks
export function step(surface) {
  if (!ctx || !soundOn) return; if (scene.snow && surface !== 'wood') surface = 'snow'; const t = begin(surface === 'wood' ? .3 : .12, .55);
  if (surface === 'wood') { thud(t, 170 * rv(.3), 90, .09, .4); nz(t, .05, .2, 420 * rv(.3), { q: 5 }); nz(t, .03, .1, 1800, { q: 1 }); }
  else if (surface === 'stone') { nz(t, .035, .3, 2100 * rv(.4), { q: 1.6 }); thud(t, 130, 70, .06, .22); nz(t + .02, .06, .08, 600, { type: 'lowpass' }); }
  else if (surface === 'snow') { for (let i = 0; i < 5; i++) nz(t + i * .022, .035, .2, 1300 * rv(.5), { q: 2.4 }); nz(t, .14, .16, 500, { type: 'lowpass', att: .03 }); }
  else { nz(t, .12, .2, 900 * rv(.5), { type: 'lowpass', att: .02 }); nz(t + .01, .09, .1, 3200 * rv(.4), { q: .8, att: .02 }); thud(t, 90, 55, .06, .12); }
}
// a villager's voice: a few murmured syllables, each speaker at their own pitch
export function speak(who, n = 4) {
  if (!ctx || !soundOn) return; let h = 0; for (const c of String(who)) h = (h * 31 + c.charCodeAt(0)) >>> 0; const base = 95 + h % 130, t = begin(.2, .5); let at = t;
  for (let i = 0; i < n; i++) { const d = .09 + R() * .1, f = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter(), g = ctx.createGain(), o = ctx.createOscillator(), vw = pick([[700, 1150], [420, 1900], [520, 900], [320, 2200]]); o.type = 'sawtooth'; o.frequency.setValueAtTime(base * rv(.2), at); o.frequency.linearRampToValueAtTime(base * rv(.25), at + d);
    f.type = f2.type = 'bandpass'; f.Q.value = 6; f2.Q.value = 8; f.frequency.value = vw[0]; f2.frequency.value = vw[1]; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.5, at + .025); g.gain.linearRampToValueAtTime(0, at + d); o.connect(f).connect(g); o.connect(f2).connect(g); g.connect(fx); o.start(at); o.stop(at + d + .02); at += d + .03 + (R() < .25 ? .09 : 0); }
}
export function setMood() { }
export const _tap = () => ({ ctx, master });

// ================= music and ambience =================
// The game tells once in a while where the player is; that decides what is heard.
let scene = { place: 'title' };
export function setScene(s) { scene = s; }
const DOR = [0, 2, 3, 5, 7, 9, 10], AEO = [0, 2, 3, 5, 7, 8, 10], PHR = [0, 1, 3, 5, 7, 8, 10], MAJ = [0, 2, 4, 5, 7, 9, 11];
// root note, scale, chord degrees, seconds per chord, how much of each voice
const MOODS = {
  title: { root: 38, sc: AEO, prog: [0, 5, 3, 4], bar: 8, str: 1, bright: 1500, drone: .8, harp: .5, horn: .35, choir: .4, flute: .2 },
  village: { root: 38, sc: DOR, prog: [0, 3, 6, 0, 5, 3], bar: 7, str: .7, bright: 1300, drone: .4, harp: .7, flute: .45 },
  indoors: { root: 45, sc: DOR, prog: [0, 3, 4, 0, 5, 3], bar: 5.2, str: .3, bright: 900, lute: 1 },
  wild: { root: 40, sc: AEO, prog: [0, 6, 5, 6, 0, 3], bar: 9, str: 1, bright: 1100, drone: 1, horn: .3, flute: .3, harp: .25 },
  night: { root: 33, sc: AEO, prog: [0, 5, 2, 4], bar: 10, str: .7, bright: 650, drone: .8, harp: .35, high: 1, choir: .35 },
  gloom: { root: 36, sc: PHR, prog: [0, 1, 0, 6], bar: 10, str: .8, bright: 480, drone: 1.5, choir: .6, dread: 1 },
  festive: { root: 43, sc: MAJ, prog: [0, 3, 4, 0, 5, 3, 4, 0], bar: 5, str: .6, bright: 1700, harp: .9, bells: 1, flute: .3 },
};
const deg = (M, d, oct = 0) => M.root + 12 * oct + M.sc[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
let nextBar = 0, barI = 0, mood = null, moodKey = '', nextBeat = 0, beatI = 0, heat = 0;
const want = () => scene.place === 'title' ? 'title' : scene.gloom ? 'gloom' : scene.festive ? 'festive' : scene.indoors ? 'indoors' : scene.night ? 'night' : scene.place === 'village' ? 'village' : 'wild';
function phrase(M, d, t, len, play, oct) { let s = d + pick([0, 2, 4]), at = t; const n = 2 + Math.floor(R() * 4); for (let i = 0; i < n && at < t + len; i++) { const du = pick([.5, 1, 1, 1.5, 2]) * .62; play(deg(M, s, oct), at, du); at += du; s += pick([-2, -1, -1, 1, 1, 2]); } }
function bar(t) {
  const k = want(); if (k !== moodKey || !grp) { if (grp) { const o = grp; o.gain.setTargetAtTime(0, t, 1.1); setTimeout(() => o.disconnect(), 9000); } grp = ctx.createGain(); grp.gain.value = 1; grp.connect(musG); moodKey = k; mood = MOODS[k]; barI = 0; }
  const M = mood, d = M.prog[barI % M.prog.length], L = M.bar, G = grp, ch = [deg(M, d), deg(M, d + 4), deg(M, d + 7), deg(M, d + 9)], calm = 1 - heat * .5;
  if (M.str) strings(ch, t, L, .023 * M.str * calm, M.bright, G);
  if (M.drone) { osc('sine', hz(M.root), t, L + 3, .06 * M.drone, L * .4, G, { hold: L * .3 }); osc('sine', hz(M.root - 12), t, L + 3, .06 * M.drone, L * .4, G, { hold: L * .3 }); osc('sawtooth', hz(M.root + 7), t, L + 3, .006 * M.drone, L * .5, G, { det: 6 }); }
  if (M.lute) for (let i = 0; i < 8; i++) { if (i && R() < .18) continue; const n = [0, 4, 7, 9, 11, 9, 7, 4][i]; pluck(deg(M, d + n, 1), t + i * L / 8 + R() * .02, i % 4 ? .1 : .15, G, true, .35); if (i === 0) pluck(deg(M, d), t, .16, G, false, .35); }
  if (M.harp && R() < M.harp) { const up = R() < .5, n0 = Math.floor(R() * 3); for (let i = 0; i < 5; i++) pluck(deg(M, d + (up ? i : 4 - i) * 2 + n0, 1) + (M.high ? 12 : 0), t + .4 + i * (M.high ? .9 : .42) + R() * .03, .1 * calm, G, !!M.high, 1); }
  if (M.flute && R() < M.flute * calm) phrase(M, d, t + 1 + R() * 2, L - 2, (n, at, du) => flute(n, at, du, .05, G), 3);
  if (M.horn && R() < M.horn) { const a = t + R() * 2; horn(deg(M, d, 1), a, 1.6, .06, G); horn(deg(M, d + 4, 1), a + 1.5, 2.6, .07, G); }
  if (M.choir && R() < M.choir) choir([deg(M, d + 4, 2), deg(M, d + 7, 2)], t + R() * 2, L * .8, .05, G);
  if (M.bells) { phrase(M, d, t + .2, L - .6, (n, at) => bell(n, at, .045, G), 3); for (let i = 0; i < 10; i++) nz(t + i * L / 10, .07, i % 2 ? .012 : .03, 7500, { type: 'highpass', dest: G }); }
  if (M.dread) { if (R() < .6) drum(t + R() * L, .5, G, .55); if (R() < .5) { const f = 900 + R() * 900, a = t + R() * L * .5; osc('sine', f, a, 5, .012, 2.5, G, { to: f * (R() < .5 ? .94 : 1.06), sl: 5 }); } strings([M.root + 13, M.root + 19], t + L * .3, L * .5, .008, 700, G, true); }
  barI++; nextBar = t + L;
}
// battle: drums and low strings over whatever plays, coming in and going out with the fight
function beat(t) { const M = mood, s = beatI % 16, v = heat; if (!M || v < .05) { beatI++; return; }
  if (s === 0 || s === 6 || s === 10) drum(t, (s ? .42 : .62) * v, musG, s ? 1 : .8); if (s === 14 || (s === 12 && beatI % 32 > 16)) drum(t, .3 * v, musG, 1.25);
  if (s % 2 === 0) { const n = M.root + (s % 8 === 6 ? 7 : s % 8 === 4 ? 3 : 0); const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 1000; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.075 * v, t + .015); g.gain.exponentialRampToValueAtTime(.001, t + .19);
    for (const det of [-8, 8]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = det; o.connect(f); o.start(t); o.stop(t + .22); } f.connect(g); out(g, musG, .5, hallIn); }
  if (s === 0 && beatI % 32 === 0) strings([M.root + 24, M.root + 27], t, 3.2, .012 * v, 2600, musG, true);
  beatI++; }
let wind = null, amb = 0;
function ambience(now) {
  if (!wind) { const mk = (type, q) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = nb(); s.loop = true; f.type = type; f.Q.value = q; g.gain.value = 0; s.connect(f).connect(g).connect(ambG); s.start(); return { f, g }; }; wind = { lo: mk('lowpass', .5), hi: mk('bandpass', 5), leaf: mk('highpass', .4), fire: mk('lowpass', .7), water: mk('bandpass', .8) }; }
  const out_ = scene.place !== 'title' && !scene.indoors, r = R, cold = scene.snow ? 1 : 0, gust = .5 + .5 * Math.sin(now * .23) * Math.sin(now * .071 + 1);
  wind.lo.f.frequency.setTargetAtTime(260 + gust * 260, now, 1.5); wind.lo.g.gain.setTargetAtTime(out_ ? (.05 + gust * .07) * (scene.gloom ? 1.5 : 1) * (1 + cold * .5) : scene.indoors ? .012 : .03, now, 1.5);
  wind.hi.f.frequency.setTargetAtTime(520 + gust * 500 + r() * 80, now, 1.2); wind.hi.g.gain.setTargetAtTime(out_ ? gust * gust * (.012 + cold * .03 + (scene.gloom ? .03 : 0)) : scene.indoors && cold ? .006 : 0, now, 1.5);
  wind.leaf.f.frequency.setTargetAtTime(3500, now, 1); wind.leaf.g.gain.setTargetAtTime(out_ && !cold && scene.place === 'wild' ? .006 + gust * .016 : 0, now, 1.2);
  wind.fire.f.frequency.setTargetAtTime(380, now, 1); wind.fire.g.gain.setTargetAtTime(scene.indoors || scene.hearth ? .035 : 0, now, .8);
  wind.water.f.frequency.setTargetAtTime(500 + 300 * Math.sin(now * .9), now, .5); wind.water.g.gain.setTargetAtTime(out_ && scene.water && !cold ? .03 + .02 * Math.sin(now * .7) : 0, now, 1);
  if (!soundOn) return; fx = ambG;
  if (scene.indoors || scene.hearth) for (let i = 0; i < 3; i++) if (r() < .5) nz(now + r() * .4, .02 + r() * .03, .05 + r() * .08, 1500 + r() * 4000, { q: 3 });
  if (out_ && !scene.night && !scene.gloom && !cold && r() < (scene.season === 'spring' ? .4 : .22)) { const f0 = 2300 + r() * 2600, g = ctx.createGain(); g.gain.value = .5 + r() * .5; out(g, ambG, .5, hallIn); const kind = r();
    if (kind < .4) for (let i = 0, n = 2 + Math.floor(r() * 4); i < n; i++) osc('sine', f0, now + i * .13, .1, .02, .01, g, { to: f0 * .72, sl: .09 });
    else if (kind < .75) for (let i = 0, n = 5 + Math.floor(r() * 7); i < n; i++) osc('sine', f0 * (1 + (i % 2) * .12), now + i * .055, .045, .016, .008, g);
    else { osc('sine', f0 * .7, now, .22, .02, .03, g, { to: f0, sl: .2 }); osc('sine', f0, now + .28, .3, .018, .03, g, { to: f0 * .8, sl: .25 }); } }
  if (out_ && scene.night && !scene.gloom && !cold && r() < .5) { const f0 = 4200 + r() * 600; for (let i = 0; i < 6; i++) osc('sine', f0, now + i * .052, .03, .007, .004, ambG); }
  if (out_ && scene.marsh && r() < .12) { const f0 = 170 + r() * 80; for (let i = 0; i < 2; i++) osc('sawtooth', f0, now + i * .3, .16, .012, .03, ambG, { to: f0 * 1.3 }); }
  if (out_ && scene.night && r() < .012) { const f0 = 330 + r() * 40; osc('sine', f0, now, .5, .02, .12, hallIn, { to: f0 * .92 }); osc('sine', f0 * .92, now + .7, .9, .02, .15, hallIn, { to: f0 * .8 }); } // an owl, far off
}
function tick() {
  if (!ctx || ctx.state !== 'running') return; const now = ctx.currentTime;
  heat += ((scene.combat && scene.place !== 'title' ? 1 : 0) - heat) * .06;
  if (musicOn) { if (nextBar < now) nextBar = now + .1; if (want() !== moodKey && nextBar - now > 1.2) nextBar = now + .25; while (nextBar < now + .5) bar(nextBar);
    if (nextBeat < now) nextBeat = now + .05; while (nextBeat < now + .3) { beat(nextBeat); nextBeat += .118; } }
  if (now - amb > .5) { amb = now; ambience(now); }
}
