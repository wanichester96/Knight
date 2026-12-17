// Moonbound audio
//  Chapter I  : moonbound-theme.mp3
//  Chapter II : synthesized night sea, wind and crickets (Web Audio, no files)
const KEY = 'moonbound-sound-v2';
const MUSIC_VOL = 70; // 0-100

const dock = document.getElementById('sound-dock');
const btn = dock && dock.querySelector('button');
const lakeSection = document.querySelector('section.lake');
const inLake = () => !!lakeSection && !lakeSection.hidden;
const rnd = (a, b) => a + Math.random() * (b - a);

let enabled = true; // autoplay by default; the button turns it off
try { const s = localStorage.getItem(KEY); if (s !== null) enabled = s === '1'; } catch (e) {}
let unlocked = false, swallow = false;

/* ---------------- Theme music (chapter I) ---------------- */
const track = new Audio('./moonbound-theme.mp3');
track.loop = true; track.preload = 'auto'; track.muted = true; track.volume = 0; // muted autoplay is allowed; unmuted after the first tap
let musicVol = 0, musicTarget = 0, tickN = 0;
function musicTick() {
  if (unlocked) { // only fade once sound is allowed, so it never jumps in
    const d = musicTarget - musicVol; musicVol += Math.sign(d) * Math.min(Math.abs(d), 3);
    track.muted = false; track.volume = Math.max(0, Math.min(1, musicVol / 100));
  }
  if (musicTarget > 0 || musicVol > 0) { if (track.paused && tickN++ % 10 === 0) track.play().catch(() => {}); }
  else if (!track.paused) track.pause();
}
setInterval(musicTick, 100);

/* ---------------- Night sea (chapter II) ---------------- */
let ctx, seaBus, brown, white;
function buildSea() {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC();
  seaBus = ctx.createGain(); seaBus.gain.value = 0;
  const comp = ctx.createDynamicsCompressor(); seaBus.connect(comp); comp.connect(ctx.destination);
  const n = ctx.sampleRate * 6;
  brown = ctx.createBuffer(1, n, ctx.sampleRate); white = ctx.createBuffer(1, n, ctx.sampleRate);
  const b = brown.getChannelData(0), w = white.getChannelData(0); let last = 0;
  for (let i = 0; i < n; i++) { const r = Math.random() * 2 - 1; w[i] = r; last = (last + 0.02 * r) / 1.02; b[i] = last * 3.5; }
  const loop = buf => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(0, rnd(0, 3)); return s; };
  const lfo = (rate, depth, target) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = rate; g.gain.value = depth; o.connect(g); g.connect(target); o.start(); };
  // far-off sea bed
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 360;
  const bg = ctx.createGain(); bg.gain.value = 0.5; loop(brown).connect(lp); lp.connect(bg); bg.connect(seaBus); lfo(0.08, 0.22, bg.gain);
  // wind
  const wb = ctx.createBiquadFilter(); wb.type = 'bandpass'; wb.frequency.value = 650; wb.Q.value = 0.7;
  const wg = ctx.createGain(); wg.gain.value = 0.11; loop(brown).connect(wb); wb.connect(wg); wg.connect(seaBus);
  lfo(0.06, 0.07, wg.gain); lfo(0.045, 280, wb.frequency);
}
function splash(t) {
  const s = ctx.createBufferSource(); s.buffer = white; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = rnd(1500, 3800); bp.Q.value = 1.1;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(rnd(0.04, 0.1), t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + rnd(0.15, 0.35));
  s.connect(bp); bp.connect(g); g.connect(seaBus); s.start(t, rnd(0, 4)); s.stop(t + 0.5);
}
function wave() { // swell -> crash on the shore -> foam hiss -> backwash
  const t = ctx.currentTime + 0.05, dur = rnd(6.5, 8.5), peak = t + rnd(2.4, 3);
  const s = ctx.createBufferSource(); s.buffer = brown; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
  lp.frequency.setValueAtTime(240, t); lp.frequency.exponentialRampToValueAtTime(1200, peak); lp.frequency.exponentialRampToValueAtTime(300, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.75, peak); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(lp); lp.connect(g); g.connect(seaBus); s.start(t, rnd(0, 4)); s.stop(t + dur + 0.1);
  const h = ctx.createBufferSource(); h.buffer = white; const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2800;
  const hg = ctx.createGain(); hg.gain.setValueAtTime(0.0001, t); hg.gain.exponentialRampToValueAtTime(0.0001 + 0.14, peak); hg.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.85);
  h.connect(hp); hp.connect(hg); hg.connect(seaBus); h.start(t, rnd(0, 4)); h.stop(t + dur);
  for (let i = 0, k = Math.floor(rnd(3, 8)); i < k; i++) splash(peak - 0.1 + rnd(0, 1.8));
}
function cricket() {
  const f = rnd(3900, 4600), n = 3 + Math.floor(Math.random() * 3), base = ctx.currentTime + 0.05;
  for (let i = 0; i < n; i++) {
    const t = base + i * 0.075, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.012, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    o.connect(g); g.connect(seaBus); o.start(t); o.stop(t + 0.08);
  }
}
let gen = 0, seaOn = false;
function loopFn(g, fn, min, max) { const run = () => { if (g !== gen) return; fn(); setTimeout(run, rnd(min, max) * 1000); }; run(); }
function refreshSea() {
  const want = enabled && inLake() && unlocked && ctx && ctx.state === 'running';
  if (want && !seaOn) { seaOn = true; const g = ++gen; loopFn(g, wave, 5.5, 7.5); loopFn(g, cricket, 0.9, 2.6); }
  else if (!want && seaOn) { seaOn = false; gen++; }
}

/* ---------------- Shared state ---------------- */
function applyLevels() {
  const lake = inLake();
  musicTarget = enabled && !lake ? MUSIC_VOL : 0;
  if (ctx) seaBus.gain.setTargetAtTime(enabled && lake ? 1 : 0, ctx.currentTime, 0.9);
  refreshSea(); render();
}
function render() {
  if (!btn) return;
  btn.setAttribute('aria-pressed', String(enabled));
  btn.querySelector('.state').textContent = !enabled ? 'Off' : unlocked ? 'On' : 'Tap';
  dock.classList.toggle('waiting', enabled && !unlocked);
}
const GESTURES = ['pointerdown', 'click', 'touchend', 'keydown'];
const ready = () => unlocked && (!ctx || ctx.state === 'running');
function tryUnlock(e) {
  if (ready()) return;
  if (!unlocked && enabled && dock && dock.contains(e.target) && (e.type === 'pointerdown' || e.key === 'Enter' || e.key === ' ')) swallow = true;
  (ctx ? ctx.resume() : Promise.resolve()).then(() => {
    if (ctx && ctx.state !== 'running') return;
    unlocked = true; GESTURES.forEach(ev => removeEventListener(ev, tryUnlock, true)); applyLevels();
  }).catch(() => {});
}
GESTURES.forEach(ev => addEventListener(ev, tryUnlock, { capture: true, passive: true }));

// Try to autoplay straight away. If the browser allows it, the music fades in on load;
// if not, it starts on the visitor's very first tap, click or key press.
function tryAutoplay() {
  if (!enabled) return;
  track.muted = false; track.volume = 0;
  track.play().then(() => { unlocked = true; if (ctx) ctx.resume().catch(() => {}); applyLevels(); })
    .catch(() => { track.muted = true; });
}

btn && btn.addEventListener('click', () => {
  if (swallow) { swallow = false; return; } // this click was the one that unlocked the sound
  enabled = !enabled;
  try { localStorage.setItem(KEY, enabled ? '1' : '0'); } catch (e) {}
  if (enabled && ctx && unlocked) ctx.resume();
  applyLevels();
});
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) { ctx.suspend(); seaOn && (seaOn = false, gen++); } else if (unlocked && enabled) ctx.resume().then(refreshSea);
});
if (lakeSection) new MutationObserver(applyLevels).observe(lakeSection, { attributes: true, attributeFilter: ['hidden'] });
addEventListener('hashchange', () => setTimeout(applyLevels, 60));

try { buildSea(); } catch (e) { console.warn('Moonbound: sea audio unavailable', e); }
applyLevels(); tryAutoplay();
