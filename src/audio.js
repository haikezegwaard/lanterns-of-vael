// Tiny procedural sound engine: no audio files, everything is synthesised with WebAudio.
let ctx = null, sfxG, musG, echo, soundOn = true, musicOn = true, mood = 0, chordI = 0, timer = null;
const last = {};
export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC(); sfxG = ctx.createGain(); sfxG.gain.value = soundOn ? .8 : 0; sfxG.connect(ctx.destination);
  musG = ctx.createGain(); musG.gain.value = musicOn ? .5 : 0; musG.connect(ctx.destination);
  echo = ctx.createDelay(1); echo.delayTime.value = .42; const fb = ctx.createGain(); fb.gain.value = .45; const lp = ctx.createBiquadFilter(); lp.frequency.value = 1800;
  echo.connect(lp).connect(fb).connect(echo); lp.connect(musG);
  loop();
}
export function setAudio(s, m) { soundOn = s; musicOn = m; if (ctx) { sfxG.gain.value = s ? .8 : 0; musG.gain.setTargetAtTime(m ? .5 : 0, ctx.currentTime, .3); } }
export function setMood(m) { mood = m; } // 0 day, 1 night, 2 gloom
function tone(f, dur, type = 'sine', vol = .15, slide = 0, delay = 0, dest = sfxG, att = .01) {
  const o = ctx.createOscillator(), g = ctx.createGain(), t0 = ctx.currentTime + delay; o.type = type; o.frequency.setValueAtTime(f, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t0 + dur);
  g.gain.setValueAtTime(.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + att); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
  o.connect(g).connect(dest); o.start(t0); o.stop(t0 + dur + .05);
}
let nbuf = null;
function noise(dur, vol = .2, freq = 1000, type = 'bandpass', delay = 0, slide = 0) {
  if (!nbuf) { nbuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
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

// --- generative ambient music: slow pads + sparse harp plucks with echo ---
const CH = [[146.8, 220, 261.6, 349.2], [130.8, 196, 261.6, 329.6], [174.6, 220, 261.6, 349.2], [110, 164.8, 261.6, 329.6], [116.5, 174.6, 233.1, 293.7], [130.8, 196, 246.9, 329.6]];
const PENT = [293.7, 349.2, 392, 440, 523.3, 587.3, 698.5, 784, 880];
function loop() {
  clearTimeout(timer); timer = setTimeout(loop, 6500);
  if (!ctx || ctx.state !== 'running' || !musicOn) return;
  const ch = CH[chordI++ % CH.length], k = mood === 2 ? .84 : 1;
  ch.forEach((f, i) => { tone(f * k, 9, 'sine', .055, 0, i * .25, musG, 3); tone(f * k * 1.003, 9, 'triangle', .02, 0, i * .25, musG, 3.5); });
  const n = mood === 0 ? 5 : mood === 1 ? 3 : 2;
  for (let i = 0; i < n; i++) if (Math.random() < .8) { const f = PENT[Math.floor(Math.random() * PENT.length)] * k * (mood === 1 ? .5 : 1); tone(f, 1.6, 'triangle', .05, 0, .5 + Math.random() * 5.5, echo, .02); }
}
