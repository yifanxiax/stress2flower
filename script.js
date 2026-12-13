'use strict';

/* ==========================================================
   stress to flower
   ----------------------------------------------------------
   1. Config & data
   2. State & helpers
   3. Audio
   4. Breathing timeline
   5. Flower drawing
   6. Rendering (halftone / cross-stitch / ascii)
   7. Controls (slider, buttons)
   8. Saving & journal
   9. Init
   ========================================================== */


/* ==========================================================
   1. Config & data
   ========================================================== */

const SIZE = 720;                 // canvas size in px
const GRID = 120;                 // low-res grid the flower is drawn on
const CELL = SIZE / GRID;         // screen px per grid cell
const TWO_PI = Math.PI * 2;

const CYCLE_SECONDS = 19;         // 4 in + 7 hold + 8 out
const INHALE = 4;
const HOLD_END = 11;              // inhale + hold
const POP_SECONDS = 0.7;          // bloom "pop" at the end

const FLOWER_COLORS = [
  [57, 255, 136], [47, 123, 255], [255, 47, 179], [255, 42, 31],
  [255, 140, 0], [255, 235, 0], [0, 230, 255]
];

const INTRO_TEXT =
  'tongue tip behind your upper front teeth. inhale for 4, hold for 7, exhale for 8. ' +
  'start with 3 or 4 cycles. you may feel briefly lightheaded at first, so sit or lie down.';

// Petal types: 0 = round, 1 = heart, 2 = pointed
const SHAPES = [
  { name: 'round',   petals: 6,  type: 0, width: .42 },
  { name: 'heart',   petals: 5,  type: 1, width: .42 },
  { name: 'three',   petals: 3,  type: 0, width: .7  },
  { name: 'ten',     petals: 10, type: 0, width: .26 },
  { name: 'pointed', petals: 8,  type: 2, width: .3  }
];

const STYLES    = ['halftone', 'cross-stitch', 'ascii'];
const DURATIONS = [3, 4, 6, 8];   // number of breathing cycles

// Pentatonic-ish note sets, picked by stress level (low / mid / high)
const SCALES = [
  [146.83, 164.81, 185, 220, 246.94, 293.66, 329.63, 369.99, 440],
  [146.83, 220, 233.08, 261.63, 293.66, 329.63, 349.23, 440, 523.25],
  [110, 116.54, 130.81, 146.83, 174.61, 196, 220, 261.63, 293.66]
];

const AFFIRMATIONS = [
  'i’m doing better than i think',
  'i don’t have to figure everything out today',
  'good things are coming',
  'i am allowed to grow at my own pace',
  'today is a fresh start',
  'i trust myself to make good decisions',
  'small steps still count',
  'i deserve the good things in my life',
  'i can do hard things',
  'not everything needs my energy',
  'i am more than my mistakes',
  'i’m proud of how far i’ve come',
  'i can begin again whenever i need to',
  'i deserve moments of peace',
  'i am becoming someone i’m proud of',
  'there is no rush to have it all together',
  'i welcome what feels right for me',
  'i can find joy in the little things',
  'i am worthy of love and kindness',
  'i choose progress over perfection',
  'my best looks different every day',
  'i make room for good things',
  'i trust where life is taking me',
  'i am allowed to put myself first',
  'today holds new possibilities',
  'i have so much to look forward to',
  'i can be grateful and still want more',
  'i am learning as i go',
  'i deserve to feel good about myself',
  'something beautiful can happen today', 
  'i am exactly where i need to be right now',
  'i give myself permission to rest',
  'good things can happen unexpectedly',
  'i am capable of creating a life i love',
  'i don’t need to have all the answers',
  'i am growing in ways i cannot always see',
  'i deserve the same kindness i give to others',
  'i let go of what i cannot control',
  'i am open to new beginnings',
  'i have everything i need to take the next step',
  'my happiness matters',
  'i am allowed to change my mind',
  'i can make today a good day',
  'i am stronger than i give myself credit for',
  'i deserve to celebrate my little wins',
  'i trust the timing of my life',
  'i am making room for happiness',
  'i don’t need to prove my worth to anyone',
  'i am allowed to outgrow things',
  'there is so much good left to experience',
  'i can move forward without having it all figured out',
  'i am worthy of the life i dream about',
  'i choose to be gentle with myself',
  'i am capable of wonderful things',
  'i welcome change with an open heart',
  'i am not defined by my difficult days',
  'i deserve relationships that feel safe and genuine',
  'i can create my own happiness',
  'i am allowed to slow down',
  'i choose to focus on what i can control',
  'i have permission to enjoy my life',
  'i am becoming more confident every day',
  'i can leave the past where it belongs',
  'i deserve to take up space',
  'i am open to beautiful surprises',
  'i don’t have to compare my journey to anyone else’s',
  'i am enough just as i am',
  'i can start small and still dream big',
  'i deserve a life that feels good on the inside',
  'i am learning to appreciate who i am',
  'i welcome opportunities that help me grow',
  'i can make mistakes and still be proud of myself',
  'i am allowed to protect my peace',
  'i have the courage to try something new',
  'i can choose a different direction',
  'i deserve happiness without feeling guilty',
  'i am grateful for the person i am becoming',
  'i can find something good in today',
  'i am worthy of being understood',
  'i give myself credit for showing up',
  'i don’t need permission to follow my dreams',
  'i am allowed to enjoy the present moment',
  'i have not yet experienced all of my favorite days',
  'i can be a work in progress and still love myself',
  'i am allowed to have big dreams',
  'my worth is not measured by my productivity',
  'i welcome more laughter into my life',
  'i can handle life one moment at a ',
  'i deserve a future that excites me',
  'the best parts of my story may still be ahead'
];


/* ==========================================================
   2. State & helpers
   ========================================================== */

const $ = id => document.getElementById(id);

const pick = list => list[Math.floor(Math.random() * list.length)];
const nowSeconds = () => performance.now() / 1000;

const state = {
  stress: 5,
  styleIndex: 0,
  shapeIndex: 0,
  customShape: null,              // set by "shuffle shape"
  cycles: 3,
  totalSeconds: 3 * CYCLE_SECONDS,
  color: pick(FLOWER_COLORS),
  scale: SCALES[1],
  affirmationIndex: Math.floor(Math.random() * AFFIRMATIONS.length),
  phase: 'bud',                   // bud -> breath -> pop -> open
  phaseStart: 0,
  seed: 1,
  wiggleStart: -99,
  locked: false,                  // true while a session is running
  soundOn: true,
  lastCue: '',
  lastMessage: '',
  pausedAt: null                  // time the session was paused, or null while running
};

const canvas = $('c');
const screen = canvas.getContext('2d');

// Low-res offscreen canvas: the flower is drawn here, then re-rendered as dots / stitches / text
const lowRes = document.createElement('canvas');
lowRes.width = lowRes.height = GRID;
const low = lowRes.getContext('2d', { willReadFrequently: true });

const toCss = ([r, g, b]) => `rgb(${r},${g},${b})`;
const paleColor = c => c.map(x => (x + (255 - x) * .6 * (1 - state.stress / 10)) | 0);
const currentColor = () => paleColor(state.color);

const affirmation = () => AFFIRMATIONS[state.affirmationIndex];
const newAffirmation = () => { state.affirmationIndex = Math.floor(Math.random() * AFFIRMATIONS.length); };

const seededRandom = i => {
  const x = Math.sin(i * 12.9898 + state.seed * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

const formatTime = seconds => {
  const s = Math.ceil(seconds);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
};

const todayString = () =>
  new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' }).toLowerCase();

/** Updates the breathing guide text (skips the DOM write if nothing changed). */
function showMessage(title, hint, count = '', cycleInfo = '') {
  const key = title + hint + count + cycleInfo;
  if (key === state.lastMessage) return;
  state.lastMessage = key;
  $('say').innerHTML =
    (count !== '' ? `<div class="cn">${count}</div>` : '') +
    `<div class="ph">${title}</div>` +
    `<div class="ins">${hint}</div>` +
    (cycleInfo ? `<div class="cyc">${cycleInfo}</div>` : '');
}


/* ==========================================================
   3. Audio
   ========================================================== */

let audioCtx = null;
let drone = null;

function getAudio() {
  audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

/** A soft bell: fundamental + two quiet overtones. */
function playTone(freq, volume = .2) {
  if (!state.soundOn) return;
  try {
    const ac = getAudio();
    const t = ac.currentTime;
    const master = ac.createGain();
    master.gain.setValueAtTime(0, t);
    master.gain.linearRampToValueAtTime(volume, t + .006);
    master.gain.exponentialRampToValueAtTime(.0001, t + 2.4);
    master.connect(ac.destination);

    // [harmonic, gain, decay seconds]
    [[1, 1, 2.4], [2, .32, 1.3], [3, .1, .6]].forEach(([harmonic, gain, decay]) => {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq * harmonic * (harmonic > 1 ? 1.004 : 1);
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(.0001, t + decay);
      osc.connect(g);
      g.connect(master);
      osc.start(t);
      osc.stop(t + decay + .1);
    });
  } catch (e) { /* audio not available */ }
}

/** Short chimes that mark each breathing phase. */
function playBreathCue(phase) {
  const s = state.scale;
  if (phase === 'inhale') {
    playTone(s[3], .16);
    setTimeout(() => playTone(s[5], .14), 260);
  } else if (phase === 'hold') {
    playTone(s[7], .1);
  } else {
    playTone(s[5], .15);
    setTimeout(() => playTone(s[2], .15), 300);
  }
}

function startDrone() {
  stopDrone();
  if (!state.soundOn) return;
  try {
    const ac = getAudio();
    const t = ac.currentTime;
    const master = ac.createGain();
    master.gain.setValueAtTime(0, t);
    master.gain.linearRampToValueAtTime(.05, t + 3);
    master.connect(ac.destination);

    const oscillators = [73.42, 110, 146.83].map((freq, i) => {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.value = [1, .6, .25][i];
      osc.connect(g);
      g.connect(master);
      osc.start(t);
      return osc;
    });
    drone = { master, oscillators };
  } catch (e) { /* audio not available */ }
}

function stopDrone() {
  if (!drone) return;
  const d = drone;
  drone = null;
  try {
    const t = audioCtx.currentTime;
    d.master.gain.cancelScheduledValues(t);
    d.master.gain.setValueAtTime(d.master.gain.value, t);
    d.master.gain.linearRampToValueAtTime(0, t + 1.8);
    d.oscillators.forEach(o => o.stop(t + 1.9));
  } catch (e) { /* ignore */ }
}


/* ==========================================================
   4. Breathing timeline
   ----------------------------------------------------------
   Returns { bloom, phase } for the current moment.
   bloom: 0.1 (closed bud) -> 1 (fully open)
   ========================================================== */

const easeInOut = x => x * x * (3 - 2 * x);

function getBreathState(t) {
  // while paused, the breathing clock stays frozen at the moment of the pause
  const clock = (state.phase === 'breath' && state.pausedAt !== null) ? state.pausedAt : t;
  let elapsed = clock - state.phaseStart;

  // breath -> pop
  if (state.phase === 'breath' && elapsed >= state.totalSeconds) {
    state.phase = 'pop';
    state.phaseStart = t;
    elapsed = 0;
    stopDrone();
    refreshGoLabel();
    [0, 4, 7].forEach((note, i) => setTimeout(() => playTone(state.scale[note], .13), i * 200));
  }

  // pop -> open
  if (state.phase === 'pop' && elapsed >= POP_SECONDS) {
    state.phase = 'open';
    state.phaseStart = t;
    $('aff').classList.add('on');
    state.locked = false;
    setControlsLocked(false);
    // let the finished flower and "well done" sit full-screen for a moment, then zoom back
    setTimeout(() => { if (state.phase === 'open') setFocus(false); }, 3000);
  }

  const phase = state.phase;

  if (phase === 'bud') {
    showMessage('4·7·8 breathing', INTRO_TEXT);
    return { bloom: .1, phase };
  }

  if (phase === 'breath') {
    // lead-in: the page is still fading and the flower still zooming, so the first inhale waits
    if (elapsed < 0 && state.pausedAt === null) {
      showMessage('get ready', 'settle in. we begin in a moment.');
      return { bloom: .1, phase };
    }
    elapsed = Math.max(0, elapsed);

    const q = elapsed % CYCLE_SECONDS;
    let k, label, hint, countdown;

    if (q < INHALE) {
      k = easeInOut(q / INHALE);
      label = 'inhale';
      hint = 'quietly through your nose';
      countdown = INHALE - q;
    } else if (q < HOLD_END) {
      k = 1;
      label = 'hold';
      hint = 'stay soft and still';
      countdown = HOLD_END - q;
    } else {
      k = 1 - easeInOut((q - HOLD_END) / (CYCLE_SECONDS - HOLD_END));
      label = 'exhale';
      hint = 'through your mouth, with a gentle whoosh';
      countdown = CYCLE_SECONDS - q;
    }

    const cycleNumber = Math.floor(elapsed / CYCLE_SECONDS) + 1;
    const cycleInfo = `cycle ${cycleNumber} of ${state.totalSeconds / CYCLE_SECONDS} · ${formatTime(state.totalSeconds - elapsed)} left`;

    if (state.pausedAt !== null) {
      showMessage('paused', 'change anything you like, then resume or start over.', '', cycleInfo);
    } else {
      if (label !== state.lastCue) {
        state.lastCue = label;
        playBreathCue(label);
      }
      showMessage(label, hint, Math.ceil(countdown), cycleInfo);
    }
    return { bloom: .1 + .25 * k, phase };
  }

  if (phase === 'pop') {
    showMessage('', '');
    const k = elapsed / POP_SECONDS - 1;
    // "back-out" easing for a little overshoot
    return { bloom: .35 + .65 * (1 + 2.70158 * k * k * k + 1.70158 * k * k), phase };
  }

  showMessage('well done', 'your stress has bloomed. take another round whenever you like.');
  return { bloom: 1 + .015 * Math.sin(t * 2), phase };
}


/* ==========================================================
   5. Flower drawing (on the low-res canvas)
   ========================================================== */

/** Traces one petal pointing "up" from (0,0). w = half-width, len = length. */
function tracePetal(c, type, w, len) {
  c.moveTo(0, 0);
  if (type === 1) {          // heart
    c.bezierCurveTo(-w * 1.7, -len * .4, -w * 1.3, -len * 1.12, 0, -len * .78);
    c.bezierCurveTo(w * 1.3, -len * 1.12, w * 1.7, -len * .4, 0, 0);
  } else if (type === 2) {   // pointed
    c.bezierCurveTo(-w, -len * .2, -w * .3, -len * .75, 0, -len);
    c.bezierCurveTo(w * .3, -len * .75, w, -len * .2, 0, 0);
  } else {                   // round
    c.bezierCurveTo(-w * 1.3, -len * .2, -w * 1.2, -len, 0, -len);
    c.bezierCurveTo(w * 1.2, -len, w * 1.3, -len * .2, 0, 0);
  }
}

/** Colours used for petals: the main colour first, then the rest in a seeded rotation. */
function getPetalPalette() {
  const others = FLOWER_COLORS.filter(c => c !== state.color);
  const offset = Math.floor(state.seed) % others.length;
  return [state.color, ...others.slice(offset).concat(others.slice(0, offset))];
}

function drawFlower(c, t, s) {
  const shape = state.customShape || SHAPES[state.shapeIndex];
  const count = shape.petals;
  const colorCount = 1 + Math.floor(state.stress / 2.5);   // more colours as stress rises
  const palette = getPetalPalette();

  const bloom = s.bloom;
  const open = Math.min(1, Math.max(0, (bloom - .1) / .9)); // 0 = closed, 1 = open
  const calm = s.phase === 'open' ? 1 : .3;
  const wiggle = Math.exp(-(t - state.wiggleStart) * 2.2);  // decays after a tap
  const jitter = calm * state.stress * .006;

  const cx = GRID / 2
    + Math.sin(t * .9) * .8
    + Math.sin(t * (7 + state.stress * 3)) * state.stress * .06 * calm
    + Math.sin(t * 14) * wiggle * 2.5;
  const cy = GRID * .4;
  const radius = GRID * (count === 3 ? .36 : .31);

  c.save();
  c.lineCap = 'round';

  // Stem
  c.strokeStyle = '#fff';
  c.lineWidth = 2.2;
  c.beginPath();
  c.moveTo(cx, cy);
  c.quadraticCurveTo(
    GRID / 2 + Math.sin(t * .7) * 3 + Math.sin(t * 14) * wiggle * 3, GRID * .7,
    GRID / 2, GRID
  );
  c.stroke();

  // Leaves
  [[.78, -1], [.66, 1]].forEach(([yy, dir]) => {
    c.save();
    c.translate(GRID / 2, GRID * yy);
    c.rotate(dir * 1.05 + Math.sin(t * 12) * wiggle * .12);
    const k = .5 + .5 * open;
    const grad = c.createLinearGradient(0, 0, 0, -GRID * .18 * k);
    grad.addColorStop(0, '#000');
    grad.addColorStop(1, '#fff');
    c.fillStyle = grad;
    c.beginPath();
    c.ellipse(0, -GRID * .08 * k, GRID * .032 * k, GRID * .09 * k, 0, 0, TWO_PI);
    c.fill();
    c.restore();
  });

  // Petals
  for (let i = 0; i < count; i++) {
    const baseAngle = (i + .5) / count * TWO_PI - Math.PI;
    const angle = baseAngle * open
      + Math.sin(t * (6 + state.stress * 3) + i * 1.7) * jitter
      + Math.sin(t * 16 + i * .9) * wiggle * .18;

    const length = radius * bloom * (.9 + .15 * seededRandom(i));
    const widthFactor = shape.widths ? shape.widths[i] : shape.width;
    const width = length * widthFactor * (.5 + .5 * open);
    const type = shape.types ? shape.types[i] : shape.type;

    c.save();
    c.translate(cx, cy);
    c.rotate(angle);

    const grad = c.createLinearGradient(0, 0, 0, -length);
    grad.addColorStop(0, '#000');
    grad.addColorStop(1, toCss(paleColor(palette[i % colorCount])));
    c.fillStyle = grad;
    c.beginPath();
    tracePetal(c, type, width, length);
    c.fill();
    c.restore();
  }

  // Centre
  c.fillStyle = '#fff';
  c.beginPath();
  c.arc(cx, cy, GRID * .035 * (.5 + .5 * open), 0, TWO_PI);
  c.fill();

  c.restore();
}


/* ==========================================================
   6. Rendering: turns the low-res flower into dots / stitches / text
   ========================================================== */

const ASCII_RAMP = ' .:-=+*#%@';

/** Brightest channel (0–255) of the pixel at grid position (x, y). */
function brightnessAt(data, x, y) {
  const i = (y * GRID + x) * 4;
  return Math.max(data[i], data[i + 1], data[i + 2]);
}

/** The pixel's colour scaled up to full brightness (brightness is drawn separately). */
function colorAt(data, x, y, max) {
  const i = (y * GRID + x) * 4;
  return `rgb(${(data[i] * 255 / max) | 0},${(data[i + 1] * 255 / max) | 0},${(data[i + 2] * 255 / max) | 0})`;
}

// Halftone: one separate dot per block of pixels. Dot size follows the block's
// average brightness, and dots never touch, so the whole flower reads as dots.
const HALFTONE_STEP = 2;          // 1 = fine dots, 2 = chunky, 3 = very chunky
const HALFTONE_MAX_RADIUS = .47;  // fraction of a cell; under .5 keeps a gap between dots

function renderHalftone(data) {
  const step = HALFTONE_STEP;
  const cellSize = CELL * step;

  for (let y = 0; y < GRID; y += step) {
    for (let x = 0; x < GRID; x += step) {
      // average brightness of the block, colour taken from its brightest pixel
      let sum = 0, best = 0, bestX = x, bestY = y;
      for (let dy = 0; dy < step; dy++) {
        for (let dx = 0; dx < step; dx++) {
          const b = brightnessAt(data, x + dx, y + dy);
          sum += b;
          if (b > best) { best = b; bestX = x + dx; bestY = y + dy; }
        }
      }
      const average = sum / (step * step);
      if (average < 12) continue;

      screen.fillStyle = colorAt(data, bestX, bestY, best);
      screen.beginPath();
      screen.arc(
        x * CELL + cellSize / 2,
        y * CELL + cellSize / 2,
        cellSize * HALFTONE_MAX_RADIUS * Math.sqrt(average / 255),
        0, TWO_PI
      );
      screen.fill();
    }
  }
}

// Cross-stitch: a small "x" per 2x2 block
function renderStitch(data) {
  const step = 2;
  const cellSize = CELL * step;

  for (let y = 0; y < GRID; y += step) {
    for (let x = 0; x < GRID; x += step) {
      const max = brightnessAt(data, x, y);
      if (max < 90) continue;

      const px = x * CELL + cellSize / 2;
      const py = y * CELL + cellSize / 2;
      const z = cellSize * .34;

      screen.strokeStyle = colorAt(data, x, y, max);
      screen.lineWidth = 3;
      screen.beginPath();
      screen.moveTo(px - z, py - z); screen.lineTo(px + z, py + z);
      screen.moveTo(px + z, py - z); screen.lineTo(px - z, py + z);
      screen.stroke();
    }
  }
}

function renderAscii(data, t) {
  const cellSize = CELL * 2;
  screen.font = `bold ${cellSize * 1.15}px "Courier New",monospace`;
  screen.textAlign = 'center';
  screen.textBaseline = 'middle';

  for (let y = 0; y < GRID; y += 2) {
    for (let x = 0; x < GRID; x += 2) {
      const max = brightnessAt(data, x, y);
      if (max < 20) continue;
      const color = colorAt(data, x, y, max);

      const px = x * CELL + cellSize / 2;
      const py = y * CELL + cellSize / 2;
      screen.fillStyle = color;
      screen.fillText(ASCII_RAMP[Math.min(9, max / 25.6 | 0)], px, py);

      // occasional little squares drifting off to the right
      if ((x * 7 + y * 13) % 23 === 0) {
        const k = (t * 30 + x * 5 + y * 3) % 160;
        const size = cellSize * .5 * (1 - k / 160);
        screen.fillRect(px + cellSize / 2 + k, py + ((x * y) % 9 - 4) * 2 - size / 2, size, size);
      }
    }
  }
}

function renderFrame(ms) {
  const t = ms / 1000;
  const breath = getBreathState(t);

  screen.fillStyle = '#000';
  screen.fillRect(0, 0, SIZE, SIZE);

  low.fillStyle = '#000';
  low.fillRect(0, 0, GRID, GRID);
  drawFlower(low, t, breath);
  const data = low.getImageData(0, 0, GRID, GRID).data;

  if (state.styleIndex === 2) renderAscii(data, t);
  else if (state.styleIndex === 1) renderStitch(data);
  else renderHalftone(data);

  requestAnimationFrame(renderFrame);
}


/* ==========================================================
   7. Controls
   ========================================================== */

const slider = $('trk');
const thumb = $('th');
const durationRow = $('dur');
const shapeRow = $('shp');
const styleRow = $('sty');

/** Creates one button per label inside `container`. */
function buildButtons(container, labels, onClick) {
  labels.forEach((label, i) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = () => onClick(i);
    container.appendChild(b);
  });
}

/** Highlights the currently selected duration / shape / style buttons. */
function updateActiveButtons() {
  [...durationRow.children].forEach((b, i) => b.classList.toggle('on', DURATIONS[i] === state.cycles));
  [...shapeRow.children].forEach((b, i) =>
    b.classList.toggle('on', state.customShape ? i === SHAPES.length : i === state.shapeIndex));
  [...styleRow.children].forEach((b, i) => b.classList.toggle('on', i === state.styleIndex));
}

/** Re-colours the UI bits that follow the flower colour. */
function paintAccent() {
  const color = toCss(currentColor());
  thumb.style.color = color;
  $('save').style.background = $('save').style.borderColor = color;
  $('snd').style.borderColor = state.soundOn ? color : '';
  $('newc').style.borderColor = color;
}

function setStress(value) {
  state.stress = Math.max(0, Math.min(10, Math.round(value)));
  thumb.style.left = state.stress * 10 + '%';
  $('sv').textContent = state.stress;
  slider.setAttribute('aria-valuenow', state.stress);
  state.scale = SCALES[state.stress <= 3 ? 0 : state.stress <= 6 ? 1 : 2];
  $('aff').textContent = affirmation();
  paintAccent();
}

function setControlsLocked(locked) {
  [durationRow, shapeRow].forEach(row => [...row.children].forEach(b => b.disabled = locked));
  slider.style.opacity = locked ? .4 : '';
  slider.style.cursor = locked ? 'default' : '';
}

/** Random mix of 3–10 petals with mixed types. */
function shuffleShape() {
  const petals = 3 + Math.floor(Math.random() * 8);
  const baseWidth = Math.min(.7, 2.4 / petals);
  const shape = { petals, types: [], widths: [] };

  for (let i = 0; i < petals; i++) {
    const type = Math.floor(Math.random() * 3);
    shape.types.push(type);
    shape.widths.push(baseWidth * (type === 1 ? 1.1 : .9 + Math.random() * .3));
  }
  state.customShape = shape;
  state.seed = Math.random() * 100;
  updateActiveButtons();
  state.wiggleStart = nowSeconds();
}

function newColor() {
  let next;
  do { next = pick(FLOWER_COLORS); } while (next === state.color);
  state.color = next;
  paintAccent();
  state.wiggleStart = nowSeconds();
}

/**
 * How long the first inhale waits so it isn't missed while the page fades to black
 * and the flower zooms to full screen (matches the timings in setFocus / applyFocus).
 */
function focusLeadSeconds() {
  if (state.focused) return 0;                          // already full-screen: nothing to wait for
  const reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  return reduceMotion ? .4 : 1.5;
}

function startBreathing() {
  const lead = focusLeadSeconds();
  state.totalSeconds = state.cycles * CYCLE_SECONDS;
  newAffirmation();
  $('aff').textContent = affirmation();
  $('aff').classList.remove('on');

  state.phase = 'breath';
  state.phaseStart = nowSeconds() + lead;               // counting begins after the zoom
  state.pausedAt = null;
  state.lastCue = '';

  if (!state.locked) {
    state.seed = Math.random() * 100;
    state.locked = true;
    setControlsLocked(true);
  }

  refreshGoLabel();
  startDrone();
}

/** Freezes the session and unlocks the controls so things can be adjusted. */
function pauseBreathing() {
  state.pausedAt = nowSeconds();
  stopDrone();
  state.locked = false;
  setControlsLocked(false);
  refreshGoLabel();
}

/** Continues exactly where the pause happened (or starts fresh if the session length was changed). */
function resumeBreathing() {
  if (state.cycles * CYCLE_SECONDS !== state.totalSeconds) { startBreathing(); return; }

  const now = nowSeconds();
  const lead = focusLeadSeconds();
  if (state.pausedAt < state.phaseStart) state.phaseStart = now + lead;           // paused during the lead-in
  else state.phaseStart += (now - state.pausedAt) + lead;                         // skip the pause, wait for the zoom
  state.pausedAt = null;
  state.lastCue = '';
  state.locked = true;
  setControlsLocked(true);
  refreshGoLabel();
  startDrone();
}

/** The main button: begin / pause / resume / breathe again, depending on where the session is. */
function handleGoButton() {
  if (state.phase === 'breath') {
    if (state.pausedAt === null) pauseBreathing();
    else resumeBreathing();
  } else {
    startBreathing();
  }
}

/** Keeps the main button's text (and the "start over" button) in sync with the session. */
function refreshGoLabel() {
  const paused = state.phase === 'breath' && state.pausedAt !== null;
  let label = 'begin breathing';
  if (state.phase === 'breath') {
    label = !paused ? 'pause' : (state.cycles * CYCLE_SECONDS !== state.totalSeconds ? 'start' : 'resume');
  } else if (state.phase !== 'bud') {
    label = 'breathe again';
  }
  $('go').textContent = label;
  $('rs').hidden = !paused;

  // full-screen while the breath (and the bloom) is running; back to the page when paused
  setFocus(state.phase === 'breath' ? !paused : state.phase === 'pop');
}

/* ==========================================================
   Focus mode: the flower, buttons and guide fill the whole window
   while you breathe, then zoom back into the page when you pause
   ========================================================== */

/**
 * Turns focus mode on or off.
 *  on:  the page dims to black first, then the flower zooms out to fill the window
 *  off: the flower zooms back to its place while the page fades back in
 */
function setFocus(on) {
  if (!!state.focused === on) return;
  state.focused = on;
  const token = state.focusToken = (state.focusToken || 0) + 1;

  const root = document.documentElement;
  const reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (on) {
    root.classList.add('veil');                         // page tones down to black (CSS transition)
    const zoomOut = () => { if (state.focusToken === token) applyFocus(true); };
    if (reduceMotion) zoomOut(); else setTimeout(zoomOut, 380);
  } else {
    if (state.focusApplied) {                           // (skipped if you paused before the zoom began)
      applyFocus(false);
      root.classList.add('returning');
      setTimeout(() => root.classList.remove('returning'), 800);
    }
    root.classList.remove('veil');                      // page fades back in
  }
}

/**
 * Switches the layout between "in the page" and "full window", and animates
 * the flower between the two (FLIP: measure, switch, then animate from the
 * old position to the new one).
 */
function applyFocus(on) {
  const root = document.documentElement;
  const stage = document.querySelector('.stage');
  const pin = document.querySelector('.pin');
  const say = $('say');
  if (!stage || !pin || !say) return;
  state.focusApplied = on;

  const first = stage.getBoundingClientRect();

  // the breathing text lives in the page, but joins the flower while full-screen
  if (!state.sayMarker) {
    state.sayMarker = document.createComment('say');
    say.before(state.sayMarker);
  }
  if (on) pin.appendChild(say);
  else state.sayMarker.after(say);

  root.classList.toggle('focus', on);

  const last = stage.getBoundingClientRect();
  const reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion || !last.width) return;

  const duration = on ? 1.1 : .9;
  stage.style.transition = 'none';
  stage.style.transformOrigin = '0 0';
  stage.style.transform =
    `translate(${first.left - last.left}px, ${first.top - last.top}px) scale(${first.width / last.width})`;
  stage.getBoundingClientRect();                        // force the browser to apply it
  stage.style.transition = `transform ${duration}s cubic-bezier(.5, 0, .15, 1)`;   // slow start, long soft landing
  stage.style.transform = '';
  setTimeout(() => {
    if (!stage.style.transform) { stage.style.transition = ''; stage.style.transformOrigin = ''; }
  }, duration * 1000 + 50);
}

function toggleSound() {
  state.soundOn = !state.soundOn;
  $('snd').textContent = state.soundOn ? 'sound on' : 'sound off';
  paintAccent();
  if (state.soundOn) {
    playTone(state.scale[4]);
    if (state.phase === 'breath' && state.pausedAt === null) startDrone();
  } else {
    stopDrone();
  }
}

function setupControls() {
  buildButtons(durationRow, DURATIONS.map(n => n + ' cycles'), i => {
    state.cycles = DURATIONS[i];
    updateActiveButtons();
    refreshGoLabel();                // while paused, a new length means "start" instead of "resume"
  });
  buildButtons(shapeRow, SHAPES.map(s => s.name), i => { state.shapeIndex = i; state.customShape = null; updateActiveButtons(); });
  buildButtons(styleRow, STYLES, i => { state.styleIndex = i; updateActiveButtons(); });

  const shuffleBtn = document.createElement('button');
  shuffleBtn.id = 'shuf';
  shuffleBtn.textContent = 'shuffle shape';
  shuffleBtn.onclick = shuffleShape;
  shapeRow.appendChild(shuffleBtn);

  const colorBtn = document.createElement('button');
  colorBtn.id = 'newc';
  colorBtn.textContent = 'new color';
  colorBtn.onclick = newColor;
  shapeRow.appendChild(colorBtn);

  // Slider thumb (a little flower) and tick marks
  thumb.innerHTML =
    '<svg viewBox="-12 -12 24 24" width="34" height="34"><g fill="currentColor">' +
    [0, 1, 2, 3, 4, 5].map(k => `<circle cy="-6.5" r="4.6" transform="rotate(${k * 60})"/>`).join('') +
    '</g><circle r="3" fill="#000"/></svg>';

  for (let i = 0; i <= 10; i++) {
    const tick = document.createElement('i');
    tick.style.left = i * 10 + '%';
    $('ln').appendChild(tick);
  }

  // Slider interaction
  const moveThumb = e => {
    if (state.locked) return;
    const rect = slider.getBoundingClientRect();
    const before = state.stress;
    setStress((e.clientX - rect.left) / rect.width * 10);
    if (state.stress !== before) playTone(state.scale[Math.round(state.stress * .8)], .12);
  };
  slider.onpointerdown = e => { slider.setPointerCapture(e.pointerId); moveThumb(e); };
  slider.onpointermove = e => { if (e.buttons) moveThumb(e); };
  slider.onkeydown = e => {
    if (state.locked) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') setStress(state.stress + 1);
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') setStress(state.stress - 1);
  };

  // "start over" only shows while paused
  const startOverBtn = document.createElement('button');
  startOverBtn.id = 'rs';
  startOverBtn.textContent = 'start over';
  startOverBtn.hidden = true;
  startOverBtn.onclick = startBreathing;
  $('go').after(startOverBtn);

  $('go').onclick = handleGoButton;
  $('snd').onclick = toggleSound;

  // Tap the flower to wiggle it
  canvas.onpointerdown = () => {
    state.wiggleStart = nowSeconds();
    playTone(pick(state.scale), .14);
  };

  // iPhone: tapping the flower quickly again and again is read as a double-tap and zooms the page.
  // touch-action (see CSS) covers most cases; this catches the rest.
  let lastTap = 0;
  canvas.addEventListener('touchend', e => {
    const now = Date.now();
    if (now - lastTap < 350) e.preventDefault();
    lastTap = now;
  }, { passive: false });

  // Esc pauses (and so leaves full-screen)
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && state.focused && state.phase === 'breath' && state.pausedAt === null) pauseBreathing();
  });

  // Soft click sound on any button (except the sound toggle itself)
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest('button');
    if (b && !b.disabled && b.id !== 'snd') playTone(pick(state.scale));
  });
}


/* ==========================================================
   8. Saving & journal
   ========================================================== */

let downloader = null;

/** Word-wraps `text` (respecting newlines) to lines no wider than `maxWidth`. */
function wrapText(ctx, text, maxWidth) {
  const lines = [];
  text.split('\n').forEach(paragraph => {
    let line = '';
    paragraph.split(' ').forEach(word => {
      const next = line ? line + ' ' + word : word;
      if (ctx.measureText(next).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    });
    lines.push(line);
  });
  return lines;
}

/**
 * Draws the shareable image. Everything is centred on the page: title, flower,
 * stress level, date and affirmation. The journal answers sit in a smaller,
 * left-aligned text block that is itself centred. Resolves to a PNG blob.
 */
async function renderCard({ questions = [], theme = '' } = {}) {
  await document.fonts.ready;
  await document.fonts.load('italic 200 34px Montserrat').catch(() => {}); // italic isn't used on the page, so load it explicitly

  const FONT = 'Montserrat, Helvetica, Arial, sans-serif';
  const WIDTH = 1080;
  const centerX = WIDTH / 2;
  const dim = 'rgba(255,255,255,.55)';

  // Page spacing
  const padTop = 160;
  const padBottom = 160;

  // Flower (big, centred)
  const flowerSize = 860;
  const flowerTop = 310;
  const flowerLeft = (WIDTH - flowerSize) / 2;

  // Theme of the day (the journal title the user typed), big and thin under the flower
  const THEME_FONT = '100 64px ' + FONT;
  const THEME_LINE = 76;
  const themeWidth = 780;

  // Journal answers: narrow block, centred on the page, text left-aligned inside it
  const blockWidth = 620;
  const blockLeft = (WIDTH - blockWidth) / 2;
  const LABEL_FONT = '300 16px ' + FONT;
  const ANSWER_FONT = '200 24px ' + FONT;
  const ANSWER_LINE = 36;

  // Affirmation
  const AFF_FONT = 'italic 200 34px ' + FONT;
  const AFF_LINE = 46;
  const AFF_TOP = 300;               // offset below the stress level where the affirmation starts
  const affWidth = 760;

  // Measure text first so the image height fits
  const measure = document.createElement('canvas').getContext('2d');
  measure.font = ANSWER_FONT;
  const wrapped = questions.map(([, answer]) => wrapText(measure, answer || '…', blockWidth));
  measure.font = AFF_FONT;
  const affLines = wrapText(measure, affirmation(), affWidth);
  measure.font = THEME_FONT;
  const themeLines = theme ? wrapText(measure, theme, themeWidth) : [];

  let blocksHeight = 0;
  wrapped.forEach(lines => { blocksHeight += 38 + lines.length * ANSWER_LINE + 44; });

  const themeTop = flowerTop + flowerSize + 100;
  const themeBlock = themeLines.length ? (themeLines.length - 1) * THEME_LINE + 70 : 0;
  const answersTop = flowerTop + flowerSize + 90 + themeBlock;
  const stressTop = answersTop + blocksHeight + (questions.length ? 30 : 0);
  const lastLineY = stressTop + AFF_TOP + (affLines.length - 1) * AFF_LINE;
  const height = lastLineY + padBottom;

  const out = document.createElement('canvas');
  out.width = WIDTH;
  out.height = height;
  const x = out.getContext('2d');

  x.fillStyle = '#000';
  x.fillRect(0, 0, WIDTH, height);

  // Title (centred)
  x.textAlign = 'center';
  x.fillStyle = '#fff';
  x.font = '100 84px ' + FONT;
  x.fillText('stress', centerX, padTop);
  x.fillText('to', centerX, padTop + 55);
  x.fillText('flower', centerX, padTop + 110);

  // Flower (centred)
  x.drawImage(canvas, flowerLeft, flowerTop, flowerSize, flowerSize);

  // Theme of the day (centred)
  if (themeLines.length) {
    x.textAlign = 'center';
    x.font = THEME_FONT;
    x.fillStyle = '#fff';
    themeLines.forEach((line, i) => x.fillText(line, centerX, themeTop + i * THEME_LINE));
  }

  // Journal answers (small, left-aligned inside a centred block)
  x.textAlign = 'left';
  let y = answersTop;
  questions.forEach(([label], i) => {
    x.font = LABEL_FONT;
    x.fillStyle = dim;
    x.fillText(label.toUpperCase(), blockLeft, y);
    y += 38;

    x.font = ANSWER_FONT;
    x.fillStyle = '#fff';
    wrapped[i].forEach(line => { x.fillText(line, blockLeft, y); y += ANSWER_LINE; });
    y += 44;
  });

  // Stress level (centred)
  x.textAlign = 'center';
  x.font = '300 18px ' + FONT;
  x.fillStyle = dim;
  x.fillText('STRESS LEVEL', centerX, stressTop);

  // "5" and "/10" sit side by side, centred as one group
  const number = String(state.stress);
  x.font = '100 150px ' + FONT;
  const numberWidth = x.measureText(number).width;
  x.font = '100 56px ' + FONT;
  const slashWidth = x.measureText('/10').width;
  const gap = 12;
  const groupLeft = centerX - (numberWidth + gap + slashWidth) / 2;

  x.textAlign = 'left';
  x.font = '100 150px ' + FONT;
  x.fillStyle = '#fff';
  x.fillText(number, groupLeft, stressTop + 135);
  x.font = '100 56px ' + FONT;
  x.fillStyle = dim;
  x.fillText('/10', groupLeft + numberWidth + gap, stressTop + 135);

  // Date (centred)
  x.textAlign = 'center';
  x.font = '200 24px ' + FONT;
  x.fillStyle = dim;
  x.fillText(todayString(), centerX, stressTop + 200);

  // Affirmation (centred, italic)
  x.font = AFF_FONT;
  x.fillStyle = '#fff';
  affLines.forEach((line, i) => x.fillText(line, centerX, stressTop + AFF_TOP + i * AFF_LINE));

  return new Promise(resolve => out.toBlob(resolve, 'image/png'));
}

/** Briefly swaps a button's label to "saved". */
function flashSaved(button, originalLabel) {
  const label = button.querySelector('span');
  label.textContent = 'saved';
  setTimeout(() => { label.textContent = originalLabel; }, 2200);
}

const isoDate = () => new Date().toISOString().slice(0, 10);

async function saveFlower() {
  try {
    const blob = await renderCard();
    await downloader.save({ filename: `stress-flower-${isoDate()}.png`, data: blob });
    flashSaved($('save'), 'save to journal');
  } catch (err) { console.error(err); }
}

async function saveJournalPage() {
  if (!downloader) return;
  try {
    const blob = await renderCard({
      theme: getJournalTheme(),
      questions: [
        ['what is your stress?', $('q1').value.trim()],
        ['what would feel lighter?', $('q2').value.trim()]
      ]
    });
    await downloader.save({ filename: `journal-${isoDate()}.png`, data: blob });
    flashSaved($('jsave'), 'save this page');
  } catch (err) { console.error(err); }
}

function openJournal() {
  const overlay = $('jr');
  $('jimg').src = canvas.toDataURL('image/png');
  $('jd').textContent = `${todayString()} · stress ${state.stress}/10`;
  $('jaff').textContent = affirmation();
  $('jsave').style.background = $('jsave').style.borderColor = toCss(currentColor());
  overlay.hidden = false;
  overlay.scrollTop = 0;
}

/** Uses the Claude downloads capability when available, otherwise a normal browser download. */
async function setupDownloads() {
  try {
    if (typeof claude !== 'undefined') {
      downloader = await claude.use('downloads');
      if (!downloader) return;
    } else {
      downloader = {
        save: async ({ filename, data }) => {
          const url = URL.createObjectURL(data);
          const a = document.createElement('a');
          a.href = url;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 4000);
        }
      };
    }
    $('save').hidden = false;
    $('jsave').hidden = false;
  } catch (err) { /* saving just stays hidden */ }
}

const JOURNAL_DEFAULT_TITLE = 'journal';
const JOURNAL_TITLE_MAX = 40;

/** The theme the user typed into the journal title, or '' if they left it as "journal". */
function getJournalTheme() {
  const text = $('jt').textContent.replace(/\s+/g, ' ').trim();
  return text.toLowerCase() === JOURNAL_DEFAULT_TITLE ? '' : text;
}

/** Makes the journal heading editable: Enter finishes, paste is plain text, empty goes back to "journal". */
function setupJournalTitle() {
  const title = $('jt');

  const placeCaretAtEnd = () => {
    const range = document.createRange();
    range.selectNodeContents(title);
    range.collapse(false);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  };

  const refresh = () => title.classList.toggle('long', title.textContent.length > 12);

  // tapping the title selects it all, so typing replaces "journal" straight away
  title.addEventListener('focus', () => {
    setTimeout(() => {
      const range = document.createRange();
      range.selectNodeContents(title);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    }, 0);
  });

  title.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); title.blur(); }
  });

  title.addEventListener('paste', e => {
    e.preventDefault();
    const text = (e.clipboardData || window.clipboardData).getData('text').replace(/\s+/g, ' ');
    document.execCommand('insertText', false, text);
  });

  title.addEventListener('input', () => {
    if (title.textContent.length > JOURNAL_TITLE_MAX) {
      title.textContent = title.textContent.slice(0, JOURNAL_TITLE_MAX);
      placeCaretAtEnd();
    }
    refresh();
  });

  title.addEventListener('blur', () => {
    title.textContent = title.textContent.replace(/\s+/g, ' ').trim() || JOURNAL_DEFAULT_TITLE;
    refresh();
  });
}

/**
 * Scroll effects:
 *  - the title block fades out as it scrolls away
 *  - the pinned flower gets a soft fade underneath ONLY while it is stuck,
 *    so content scrolling up beneath it melts into the black
 */
function setupScrollFade() {
  const intro = document.querySelector('.intro');
  const pin = document.querySelector('.pin');
  if (!intro || !pin) return;

  // tell the CSS how tall the pinned flower is, so focused controls never hide behind it
  const setPinHeight = () =>
    document.documentElement.style.setProperty('--pin-h', pin.offsetHeight + 'px');
  if ('ResizeObserver' in window) new ResizeObserver(setPinHeight).observe(pin);
  setPinHeight();

  let waiting = false;
  const update = () => {
    waiting = false;

    // title: fully visible at the top, gone by the time it is ~60% scrolled away
    const fadeDistance = Math.max(1, intro.offsetHeight * .6);
    const progress = Math.min(1, Math.max(0, window.scrollY / fadeDistance));
    intro.style.opacity = String(1 - progress);

    // flower: "stuck" once its top edge has reached its pinned position
    const stickyTop = parseFloat(getComputedStyle(pin).top) || 0;
    pin.classList.toggle('stuck', pin.getBoundingClientRect().top <= stickyTop + 1 && window.scrollY > 0);
  };

  window.addEventListener('scroll', () => {
    if (!waiting) { waiting = true; requestAnimationFrame(update); }
  }, { passive: true });
  window.addEventListener('resize', update);
  update();
}

function setupJournal() {
  setupJournalTitle();
  $('jopen').onclick = openJournal;
  $('jback').onclick = () => { $('jr').hidden = true; };
  $('save').onclick = saveFlower;
  $('jsave').onclick = saveJournalPage;
}


/* ==========================================================
   9. Init
   ========================================================== */

setupControls();
setupJournal();
setupScrollFade();
setStress(state.stress);
updateActiveButtons();
requestAnimationFrame(renderFrame);
setupDownloads();
