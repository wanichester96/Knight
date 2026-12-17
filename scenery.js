// Soft scenery motion: clouds, lake glints, flickering castle lights.
const world = document.getElementById('world');
const shade = world.querySelector('.shade');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = (a, b) => a + Math.random() * (b - a);

/* ---- Castle lights: fractions of the keep image (x, y from its top-left), r = radius as fraction of image width.
   Open the page with ?lights, click each window, then paste the printed list here. ---- */
const LIGHTS = [
  // { x: 0.52, y: 0.41, r: 0.016 },
];

/* ---- Clouds ---- */
const clouds = document.createElement('div'); clouds.className = 'clouds'; clouds.setAttribute('aria-hidden', 'true');
[[2, 60, 17, .55, 210, -30, 18], [10, 85, 20, .42, 260, -140, 55], [18, 55, 15, .5, 190, -80, 30], [6, 72, 18, .38, 300, -200, 70], [24, 90, 16, .34, 240, -20, 5]].forEach(([top, w, h, o, t, d, rest]) => {
  const c = document.createElement('i'); c.className = 'cloud';
  c.style.cssText = `--top:${top}%;--w:${w}vw;--h:${h}vh;--o:${o};--t:${t}s;--d:${d}s;--rest:${rest}vw`;
  clouds.append(c);
});
world.insertBefore(clouds, shade);

/* ---- Lake glints ---- */
const cv = document.createElement('canvas'); cv.className = 'glints'; cv.setAttribute('aria-hidden', 'true');
world.insertBefore(cv, world.querySelector('.motes'));
if (!reduce) {
  const c = cv.getContext('2d'), sprite = document.createElement('canvas'); sprite.width = 128; sprite.height = 8;
  const sc = sprite.getContext('2d'); sc.translate(64, 4); sc.scale(1, 4 / 64);
  const gr = sc.createRadialGradient(0, 0, 0, 0, 0, 64); gr.addColorStop(0, 'rgba(238,250,232,1)'); gr.addColorStop(.45, 'rgba(180,225,215,.4)'); gr.addColorStop(1, 'rgba(180,225,215,0)');
  sc.fillStyle = gr; sc.fillRect(-64, -64, 128, 128);
  const G = Array.from({ length: 34 }, () => ({ x: Math.random(), y: Math.random(), w: rnd(40, 150), sp: rnd(5, 16), ph: rnd(0, 6.28), f: rnd(.25, .7), a: rnd(.25, .6) }));
  let W = 0, H = 0, dpr = 1, last = 0, raf;
  const size = () => { dpr = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; };
  size(); addEventListener('resize', size);
  const frame = ts => {
    const t = ts / 1000, dt = Math.min(t - last, .1); last = t;
    c.clearRect(0, 0, cv.width, cv.height); c.globalCompositeOperation = 'lighter';
    for (const g of G) {
      g.x = (g.x + g.sp * dt / W) % 1;
      const s = Math.max(0, Math.sin(t * g.f + g.ph)); c.globalAlpha = g.a * s * s * (.35 + .65 * g.x) * (.25 + .75 * g.y);
      c.drawImage(sprite, (g.x * W - g.w / 2) * dpr, (g.y * H + Math.sin(t * .4 + g.ph) * 3) * dpr, g.w * dpr, 3 * dpr);
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  document.addEventListener('visibilitychange', () => { cancelAnimationFrame(raf); if (!document.hidden) { last = performance.now() / 1000; raf = requestAnimationFrame(frame); } });
}

/* ---- Castle lights ---- */
const keepArt = world.querySelector('.art--keep'), img = keepArt.querySelector('img');
function imageBox() {
  const w = img.clientWidth, h = img.clientHeight, iw = img.naturalWidth, ih = img.naturalHeight; if (!iw) return null;
  const [px, py] = getComputedStyle(img).objectPosition.split(' ').map(parseFloat);
  const s = Math.max(w / iw, h / ih), dw = iw * s, dh = ih * s;
  return { dw, dh, ox: (w - dw) * px / 100, oy: (h - dh) * py / 100 };
}
const lightEls = LIGHTS.map(l => { const e = document.createElement('i'); e.className = 'castle-light'; e.style.setProperty('--t', rnd(3.2, 6) + 's'); e.style.setProperty('--d', -rnd(0, 6) + 's'); keepArt.append(e); return e; });
function placeLights() {
  const b = imageBox(); if (!b) return;
  LIGHTS.forEach((l, i) => { const e = lightEls[i], d = l.r * b.dw * 2; e.style.cssText += `;left:${b.ox + l.x * b.dw}px;top:${b.oy + l.y * b.dh}px;width:${d}px;height:${d}px`; });
}
img.complete ? placeLights() : img.addEventListener('load', placeLights);
addEventListener('resize', placeLights);

/* ---- ?lights : click windows to record their positions ---- */
if (new URLSearchParams(location.search).has('lights')) {
  const picked = [], tool = document.createElement('div'); tool.className = 'lights-tool';
  tool.innerHTML = '<b>Light placer</b><br>Click each lit window on the keep image (Chapter I). Paste the list into LIGHTS in scenery.js.<textarea readonly></textarea><button type="button" data-undo>Undo</button><button type="button" data-copy>Copy</button>';
  document.body.append(tool);
  const ta = tool.querySelector('textarea'), dots = [];
  const out = () => { ta.value = picked.map(p => `  { x: ${p.x}, y: ${p.y}, r: 0.016 },`).join('\n'); };
  addEventListener('click', e => {
    if (e.target.closest('.lights-tool, a, button')) return;
    const b = imageBox(), r = img.getBoundingClientRect(); if (!b) return;
    const x = +((e.clientX - r.left - b.ox) / b.dw).toFixed(3), y = +((e.clientY - r.top - b.oy) / b.dh).toFixed(3);
    picked.push({ x, y }); const d = document.createElement('i'); d.className = 'lights-dot'; d.style.cssText = `left:${e.clientX}px;top:${e.clientY}px;position:fixed;z-index:19`; document.body.append(d); dots.push(d); out();
  });
  tool.addEventListener('click', e => {
    if (e.target.matches('[data-undo]')) { picked.pop(); dots.pop()?.remove(); out(); }
    if (e.target.matches('[data-copy]')) navigator.clipboard?.writeText(ta.value);
  });
}
