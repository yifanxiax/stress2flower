/* ==========================================================
   trace.js: tiny dot flowers that bloom behind your mouse
   ----------------------------------------------------------
   Desktop with a real mouse only (touch screens and phones skip it),
   and it stays off if the visitor prefers reduced motion.
   It also pauses while breathing focus mode is on (html.focus),
   so the session stays calm.

   The flowers sit BEHIND the page text: the layer is placed under the
   page content, and the body background is made see-through (the <html>
   element already paints the black, so nothing looks different).

   Tweak the numbers in the first block.
   ========================================================== */
(() => {
  const mouseOnly = matchMedia('(hover: hover) and (pointer: fine)');
  const calm      = matchMedia('(prefers-reduced-motion: reduce)');
  if (!mouseOnly.matches || calm.matches) return;

  /* ---------- settings ---------- */
  const COLORS = ['#39ff88', '#2f7bff', '#ff2fb3', '#ff2a1f', '#ff8c00', '#ffeb00', '#00e6ff'];
  const U     = 3;     // size of one dot (CSS px). The whole flower is 3 dots wide, so keep it small
  const GAP   = 26;    // how far the mouse travels before the next flower appears (px)
  const LIFE  = 1.8;   // seconds from bud to gone
  const RISE  = 8;     // how far a flower floats upward over its life (px/sec)
  const MAX   = 70;    // most flowers alive at once
  const DOT   = .95;   // dot size inside its cell: 1 = touching neighbors, lower = more gap
  const ALPHA = .65;   // strongest opacity a flower ever reaches (0.65 = 65%)

  /* ---------- layer: behind the text, never blocks clicks ---------- */
  document.body.style.background = 'transparent';   // <html> still paints the black
  const cv = document.createElement('canvas');
  cv.setAttribute('aria-hidden', 'true');
  Object.assign(cv.style, {
    position: 'fixed', inset: '0', width: '100%', height: '100%',
    pointerEvents: 'none', zIndex: '-1',
    // styles.css has a global `canvas { background: #000 }` rule for the main flower;
    // this keeps the trail layer see-through
    background: 'transparent', cursor: 'default'
  });
  document.body.prepend(cv);
  const ctx = cv.getContext('2d');

  let dpr = 1;
  function fit() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width  = Math.round(innerWidth  * dpr);
    cv.height = Math.round(innerHeight * dpr);
  }
  fit();
  addEventListener('resize', fit);

  /* a small cross: four petals around the center */
  const CROSS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

  let flowers = [];
  let raf = 0;

  function spawn(x, y) {
    if (flowers.length >= MAX) flowers.shift();
    flowers.push({
      x: x + (Math.random() - .5) * 16,
      y: y + (Math.random() - .5) * 16,
      c: COLORS[(Math.random() * COLORS.length) | 0],
      t: performance.now()
    });
    if (!raf) raf = requestAnimationFrame(tick);
  }

  function dot(cx, cy, r) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawFlower(f, age) {
    const u     = U * dpr;
    const bloom = Math.min(1, age / (LIFE * .35));                // bud → open over the first 35% of its life
    const open  = Math.max(0, (bloom - .25) / .75);               // petals start after a short bud moment
    const e     = 1 - Math.pow(1 - open, 3);                      // ease-out: petals pop, then settle
    const fade  = age < LIFE * .6 ? 1 : Math.max(0, 1 - (age - LIFE * .6) / (LIFE * .4));

    // snap the center to a grid so it looks crisp; the petals slide out from it as it blooms
    const cx = Math.round((f.x * dpr) / u) * u + u / 2;
    const cy = Math.round(((f.y - age * RISE) * dpr) / u) * u + u / 2;
    const r  = u * DOT / 2;

    ctx.globalAlpha = fade * ALPHA;
    ctx.fillStyle = f.c;
    if (e > 0) {
      const reach = u * (.35 + .65 * e);
      for (const [dx, dy] of CROSS) dot(cx + dx * reach, cy + dy * reach, r * e);
    }
    ctx.fillStyle = e > 0 ? '#fff' : f.c;                         // bud is colored, the bloom gets a white center
    dot(cx, cy, r);
  }

  function tick(now) {
    ctx.clearRect(0, 0, cv.width, cv.height);
    flowers = flowers.filter(f => now - f.t < LIFE * 1000);
    for (const f of flowers) drawFlower(f, Math.max(0, (now - f.t) / 1000));
    ctx.globalAlpha = 1;
    raf = flowers.length ? requestAnimationFrame(tick) : 0;       // stops running when nothing is left
  }

  /* ---------- follow the mouse ---------- */
  let lx = null, ly = null, travelled = 0;

  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    if (document.documentElement.classList.contains('focus')) { lx = null; return; }  // quiet during breathing
    if (lx !== null) travelled += Math.hypot(e.clientX - lx, e.clientY - ly);
    lx = e.clientX; ly = e.clientY;
    if (travelled >= GAP) { travelled = 0; spawn(e.clientX, e.clientY); }
  }, { passive: true });

  document.addEventListener('mouseleave', () => { lx = null; });
})();
