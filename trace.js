/* ==========================================================
   trace.js: tiny pixel flowers that bloom behind your mouse
   ----------------------------------------------------------
   Desktop with a real mouse only (touch screens and phones skip it),
   and it stays off if the visitor prefers reduced motion.
   It also pauses while breathing focus mode is on (html.focus),
   so the session stays calm.

   Tweak the numbers in the first block.
   ========================================================== */
(() => {
  const mouseOnly = matchMedia('(hover: hover) and (pointer: fine)');
  const calm      = matchMedia('(prefers-reduced-motion: reduce)');
  if (!mouseOnly.matches || calm.matches) return;

  /* ---------- settings ---------- */
  const COLORS = ['#39ff88', '#2f7bff', '#ff2fb3', '#ff2a1f', '#ff8c00', '#ffeb00', '#00e6ff'];
  const U     = 4;     // size of one dot in the flower (CSS px). Bigger = chunkier flowers
  const GAP   = 26;    // how far the mouse travels before the next flower appears (px)
  const LIFE  = 1.8;   // seconds from bud to gone
  const RISE  = 8;     // how far a flower floats upward over its life (px/sec)
  const MAX   = 70;    // most flowers alive at once
  const DOT   = .95;   // dot size inside its cell: 1 = touching neighbors, lower = more gap

  /* ---------- canvas that sits over the page but never blocks clicks ---------- */
  const cv = document.createElement('canvas');
  cv.setAttribute('aria-hidden', 'true');
  Object.assign(cv.style, {
    position: 'fixed', inset: '0', width: '100%', height: '100%',
    pointerEvents: 'none', zIndex: '9',
    // styles.css has a global `canvas { background: #000 }` rule for the main flower;
    // this keeps the trail layer see-through so the page stays visible underneath
    background: 'transparent', cursor: 'default'
  });
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');

  let dpr = 1;
  function fit() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width  = Math.round(innerWidth  * dpr);
    cv.height = Math.round(innerHeight * dpr);
  }
  fit();
  addEventListener('resize', fit);

  /* ---------- flower shape: each stage adds more pixels around the center ---------- */
  const STAGES = [
    [],                                         // 0  bud (just the center pixel)
    [[0, -1], [1, 0], [0, 1], [-1, 0]],         // 1  first petals
    [[-1, -1], [1, -1], [1, 1], [-1, 1]],       // 2  petals fill in
    [[0, -2], [2, 0], [0, 2], [-2, 0]]          // 3  tips reach out: fully open
  ];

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

  // one round dot centered in a grid cell (DOT < 1 leaves a little gap between neighbors)
  function dot(x, y, u) {
    ctx.beginPath();
    ctx.arc(x + u / 2, y + u / 2, u * DOT / 2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawFlower(f, age) {
    const u     = U * dpr;
    const bloom = Math.min(1, age / (LIFE * .4));                 // 0 → 1 over the first 40% of its life
    const stage = Math.min(3, Math.floor(bloom * 4));
    const fade  = age < LIFE * .6 ? 1 : Math.max(0, 1 - (age - LIFE * .6) / (LIFE * .4));

    // snap to a pixel grid so every flower looks crisp
    const px = Math.round((f.x * dpr) / u) * u;
    const py = Math.round(((f.y - age * RISE) * dpr) / u) * u;

    ctx.globalAlpha = fade;
    ctx.fillStyle = f.c;
    for (let s = 1; s <= stage; s++) {
      for (const [dx, dy] of STAGES[s]) dot(px + dx * u, py + dy * u, u);
    }
    ctx.fillStyle = stage ? '#fff' : f.c;                         // bud is colored, bloom has a white center
    dot(px, py, u);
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
