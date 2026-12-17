const world = document.querySelector('#world');
const intro = document.querySelector('.intro');
const fairy = document.querySelector('.fairy');
const motes = document.querySelector('.motes');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(pointer: fine)');
const points = [
  [9, 66], [16, 82], [23, 49], [28, 75], [34, 31], [38, 91], [46, 63],
  [49, 45], [56, 54], [59, 83], [65, 36], [71, 65], [74, 85], [79, 49],
  [83, 22], [87, 68], [91, 54], [94, 77], [97, 36], [64, 15],
];

points.forEach(([left, top], i) => {
  const mote = document.createElement('i');
  for (const [key, value] of Object.entries({
    left: `${left}%`, top: `${top}%`, size: `${2 + i % 3}px`, time: `${3 + i % 5}s`,
    delay: `${-i * .67}s`, travel: `${(i % 5 - 2) * 13}px`,
  })) mote.style.setProperty(`--${key}`, value);
  motes.append(mote);
});

let current = null;
function renderChapter() {
  const lake = location.hash === '#lake';
  if (current === lake) return;
  const navigating = current !== null;
  current = lake;
  world.classList.toggle('is-lake', lake);
  document.querySelectorAll('[data-keep]').forEach((el) => { el.hidden = lake; });
  document.querySelectorAll('[data-lake]').forEach((el) => { el.hidden = !lake; });
  document.querySelectorAll('.chapters a').forEach((link, i) => {
    if (Number(lake) === i) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  document.title = lake ? 'The Silver Lake — Moonbound' : 'Moonbound — Tales of the Silver Vale';
  if (navigating) {
    window.scrollTo(0, 0);
    document.querySelector(lake ? '#lake-title' : '#keep-title').focus({ preventScroll: true });
  }
}
window.addEventListener('hashchange', renderChapter);
renderChapter();

function closeIntro() { intro.hidden = true; }
if (!motion.matches && !current) {
  let played = false;
  try { played = sessionStorage.getItem('moonbound-intro') === 'seen'; } catch { /* Optional session preference. */ }
  if (!played) {
    intro.hidden = false;
    try { sessionStorage.setItem('moonbound-intro', 'seen'); } catch { /* Animation still works. */ }
    intro.addEventListener('animationend', (event) => {
      if (event.target === intro) closeIntro();
    });
    window.addEventListener('keydown', closeIntro, { once: true });
    window.addEventListener('pointerdown', closeIntro, { once: true });
  }
}

let frame = 0;
let pointer;
function hideFairy() {
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
  fairy.classList.remove('is-visible');
  world.classList.remove('fairy-active');
}
world.addEventListener('pointermove', (event) => {
  if (event.pointerType !== 'mouse' || !finePointer.matches || motion.matches) return;
  pointer = event;
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    const { clientX: x, clientY: y } = pointer;
    const rect = world.getBoundingClientRect();
    world.style.setProperty('--px', `${x - rect.left}px`);
    world.style.setProperty('--py', `${y - rect.top}px`);
    fairy.style.transform = `translate3d(${x - 21.5}px,${y - 21.5}px,0)`;
    fairy.classList.add('is-visible');
    world.classList.add('fairy-active');
  });
});
world.addEventListener('pointerleave', hideFairy);
window.addEventListener('blur', hideFairy);
window.addEventListener('keydown', hideFairy);
finePointer.addEventListener('change', hideFairy);
motion.addEventListener('change', () => { hideFairy(); closeIntro(); });

document.querySelectorAll('.art img').forEach((image) => {
  const hideBrokenImage = () => { image.hidden = true; };
  image.addEventListener('error', hideBrokenImage);
  if (image.complete && !image.naturalWidth) hideBrokenImage();
});
