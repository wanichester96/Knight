// Moonbound soundscape: synthesized with Web Audio (no audio files needed).
const KEY = 'moonbound-sound';
let prefs = { music: false, lake: false };
try { Object.assign(prefs, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (e) {} };

let ctx, master, musicBus, lakeBus, reverbIn, noiseBuf;
let musicTimer = null, lakeTimers = false, nextT = 0, step = 0, built = false;

const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];

function build() {
  if (built) return;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain(); master.gain.value = 0.8;
  const comp = ctx.createDynamicsCompressor();
  master.connect(comp); comp.connect(ctx.destination);
  musicBus = ctx.createGain(); musicBus.gain.value = 0; musicBus.connect(master);
  lakeBus = ctx.createGain(); lakeBus.gain.value = 0; lakeBus.connect(master);

  // Reverb (generated impulse) + soft echo
  const len = ctx.sampleRate * 3.2, ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
  const conv = ctx.createConvolver(); conv.buffer = ir;
  reverbIn = ctx.createGain(); reverbIn.gain.value = 0.55;
  const wet = ctx.createGain(); wet.gain.value = 0.7;
  const delay = ctx.createDelay(1); delay.delayTime.value = 0.38;
  const fb = ctx.createGain(); fb.gain.value = 0.3;
  const dlp = ctx.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 2400;
  reverbIn.connect(conv); reverbIn.connect(delay); delay.connect(dlp); dlp.connect(fb); fb.connect(delay); dlp.connect(conv);
  conv.connect(wet); wet.connect(musicBus);

  // Brown noise loop for water / wind
  const nl = ctx.sampleRate * 6; noiseBuf = ctx.createBuffer(1, nl, ctx.sampleRate);
  const nd = noiseBuf.getChannelData(0); let last = 0;
  for (let i = 0; i < nl; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; nd[i] = last * 3.5; }
  buildLake();
  built = true;
  applyLevels();
}

/* ---------- MUSIC ---------- */
const CHORDS = [ // D lydian-flavoured: Dmaj7, Bm7, Gmaj7, Em7
  { root: 38, tones: [62, 66, 69, 73, 74, 78] },
  { root: 35, tones: [59, 62, 66, 69, 71, 74] },
  { root: 43, tones: [59, 62, 66, 67, 71, 74] },
  { root: 40, tones: [59, 62, 64, 67, 71, 76] },
];
const SPARKLE = [74, 76, 78, 81, 83, 86, 88]; // D major pentatonic
const EIGHTH = 60 / 74 / 2;

function env(g, t, a, peak, d) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}
function pluck(m, t, vel = 0.2) {
  const f = mtof(m), g = ctx.createGain(), lp = ctx.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = 2800;
  const o1 = ctx.createOscillator(); o1.type = 'triangle'; o1.frequency.value = f;
  const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = f * 2;
  const g2 = ctx.createGain(); g2.gain.value = 0.35;
  o1.connect(g); o2.connect(g2); g2.connect(g); g.connect(lp);
  lp.connect(musicBus); lp.connect(reverbIn);
  env(g, t, 0.006, vel, 1.5);
  o1.start(t); o2.start(t); o1.stop(t + 1.7); o2.stop(t + 1.7);
}
function bell(m, t, vel = 0.07) {
  const f = mtof(m), g = ctx.createGain();
  [[1, 1], [2.76, 0.35], [5.4, 0.15]].forEach(([r, a]) => {
    const o = ctx.createOscillator(), og = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f * r; og.gain.value = a;
    o.connect(og); og.connect(g); o.start(t); o.stop(t + 2.6);
  });
  g.connect(musicBus); g.connect(reverbIn);
  env(g, t, 0.004, vel, 2.4);
}
function pad(chord, t, dur) {
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.05, t + dur * 0.35);
  g.gain.setValueAtTime(0.05, t + dur * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 1.5);
  lp.connect(g); g.connect(musicBus); g.connect(reverbIn);
  [chord.root + 12, chord.tones[0] - 12, chord.tones[2] - 12, chord.tones[3] - 12].forEach(m => {
    [-5, 5].forEach(c => {
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = mtof(m); o.detune.value = c;
      o.connect(lp); o.start(t); o.stop(t + dur + 1.6);
    });
  });
  const b = ctx.createOscillator(), bg = ctx.createGain(); b.type = 'sine'; b.frequency.value = mtof(chord.root);
  b.connect(bg); bg.connect(musicBus); env(bg, t, 0.05, 0.14, dur * 0.8);
  b.start(t); b.stop(t + dur);
}
function scheduleStep(i, t) {
  const bar = Math.floor(i / 16) % CHORDS.length, pos = i % 16, ch = CHORDS[bar];
  if (pos === 0) pad(ch, t, 16 * EIGHTH - 0.4);
  // harp arpeggio, with natural gaps
  const pattern = [0, 2, 4, 3, 5, 3, 4, 2];
  if (pos % 2 === 0 && Math.random() > 0.12) pluck(ch.tones[pattern[(pos / 2) % 8]] + (Math.random() > 0.9 ? 12 : 0), t, 0.13 + Math.random() * 0.06);
  // twinkling bell melody
  if (pos % 4 === 1 && Math.random() > 0.55) bell(pick(SPARKLE), t + rnd(0, 0.06));
  if (pos === 8 && Math.random() > 0.4) bell(pick(SPARKLE.slice(2)), t, 0.05);
}
function tickMusic() {
  while (nextT < ctx.currentTime + 0.7) { scheduleStep(step++, nextT); nextT += EIGHTH; }
}
function startMusic() {
  if (musicTimer) return;
  nextT = ctx.currentTime + 0.15; step = 0;
  musicTimer = setInterval(tickMusic, 120); tickMusic();
}
function stopMusic() { clearInterval(musicTimer); musicTimer = null; }

/* ---------- LAKE ---------- */
function loopNoise() { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.start(); return s; }
function lfo(rate, depth, target) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = rate; g.gain.value = depth;
  o.connect(g); g.connect(target); o.start();
}
function buildLake() {
  // gentle lapping waves (two slow layers)
  [[420, 0.10, 0.11, 0.8], [900, 0.07, 0.083, 0.6]].forEach(([fc, depth, rate, mix]) => {
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = fc;
    const g = ctx.createGain(); g.gain.value = depth * 1.2;
    loopNoise().connect(lp); lp.connect(g); g.connect(lakeBus);
    lfo(rate, depth * mix, g.gain); lfo(rate * 0.7, fc * 0.25, lp.frequency);
  });
  // night wind in the reeds
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 600; bp.Q.value = 0.6;
  const wg = ctx.createGain(); wg.gain.value = 0.05;
  loopNoise().connect(bp); bp.connect(wg); wg.connect(lakeBus);
  lfo(0.05, 0.035, wg.gain); lfo(0.04, 250, bp.frequency);
}
function drop() {
  const t = ctx.currentTime + 0.02, o = ctx.createOscillator(), g = ctx.createGain();
  const f = rnd(700, 1500); o.type = 'sine';
  o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.9, t + 0.09);
  o.connect(g); g.connect(lakeBus); g.connect(reverbIn);
  env(g, t, 0.006, rnd(0.03, 0.07), 0.22); o.start(t); o.stop(t + 0.4);
}
function cricket() {
  const base = ctx.currentTime + 0.05, f = rnd(4100, 4600), n = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    const t = base + i * 0.075, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f; o.connect(g); g.connect(lakeBus);
    env(g, t, 0.01, 0.012, 0.045); o.start(t); o.stop(t + 0.08);
  }
}
function lakeLoop(fn, min, max) {
  const run = () => { if (!lakeTimers) return; fn(); setTimeout(run, rnd(min, max)); };
  setTimeout(run, rnd(min, max));
}
function startLake() {
  if (lakeTimers) return; lakeTimers = true;
  lakeLoop(drop, 1400, 5000); lakeLoop(cricket, 2500, 7000);
}
function stopLake() { lakeTimers = false; }

/* ---------- STATE / UI ---------- */
const dock = document.getElementById('sound-dock');
const lakeSection = document.querySelector('section.lake');
const inLake = () => lakeSection && !lakeSection.hidden;

function applyLevels() {
  if (!built) return;
  const t = ctx.currentTime;
  musicBus.gain.setTargetAtTime(prefs.music ? (inLake() ? 0.55 : 0.9) : 0, t, 0.6);
  lakeBus.gain.setTargetAtTime(prefs.lake ? (inLake() ? 1.0 : 0.4) : 0, t, 0.8);
}
function render() {
  dock?.querySelectorAll('button[data-sound]').forEach(b => {
    const on = !!prefs[b.dataset.sound];
    b.setAttribute('aria-pressed', on);
    b.querySelector('.state').textContent = on ? 'On' : 'Off';
  });
}
async function sync() {
  if (prefs.music || prefs.lake) {
    build();
    if (ctx.state === 'suspended') await ctx.resume();
  }
  if (!built) return;
  prefs.music ? startMusic() : stopMusic();
  prefs.lake ? startLake() : stopLake();
  applyLevels();
  render();
}

dock?.addEventListener('click', e => {
  const b = e.target.closest('button[data-sound]'); if (!b) return;
  prefs[b.dataset.sound] = !prefs[b.dataset.sound];
  dock.classList.remove('invite');
  save(); render(); sync();
});

// Browsers only allow sound after a gesture: restore saved choice on first interaction.
if (prefs.music || prefs.lake) {
  const resume = () => { sync(); ['pointerdown', 'keydown'].forEach(ev => removeEventListener(ev, resume)); };
  ['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, resume, { once: false }));
  dock?.classList.remove('invite');
}

if (lakeSection) new MutationObserver(applyLevels).observe(lakeSection, { attributes: true, attributeFilter: ['hidden'] });
addEventListener('hashchange', () => setTimeout(applyLevels, 50));
document.addEventListener('visibilitychange', () => {
  if (!built) return;
  document.hidden ? ctx.suspend() : (prefs.music || prefs.lake) && ctx.resume();
});
render();
