// The landing-page backdrop: a simulated price chart plotted on the page's
// graph paper. The past is flat ink (candles + a moving average, aligned to
// the grid columns); the future is a fan of Monte Carlo paths that spread out
// in price and in depth. The camera is an off-axis "window": the page plane
// stays pinned to the screen while everything off the plane shifts with the
// pointer.
//
// Loaded lazily (see ../Backdrop.tsx) so three.js never sits on the critical path.

import { PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { type Candle, SIGMA, logReturn, mulberry32, normal, seedCandles } from './market';
import { HOLLOW, ROUND, SOLID, Segments, segmentMaterial } from './segments';

export interface BackdropOptions {
  canvas: HTMLCanvasElement;
  /** Called once, after the first frame is on screen. */
  onReady?: () => void;
}

const CANDLE_SECONDS = 2.4;
const TICKS = 12; // price ticks per candle
const SLIDE_SECONDS = 0.5; // the chart scrolls one column when a candle closes
const MA_PERIOD = 8;
const MAX_CANDLES = 220;
const EYE_DISTANCE = 1100; // px from the eye to the page: smaller = stronger perspective
const FADE = 2.2; // seconds for a finished path to fade
const SUB = 2; // path steps per candle
const SPAN = 16; // the price axis shows at least this many σ: candles stay small, the fan stays on the page
const INK = 0.42;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Reads an "r g b" custom property (0–255) as 0–1 floats. */
function cssColor(style: CSSStyleDeclaration, name: string, fallback: number[]): number[] {
  const parts = style.getPropertyValue(name).trim().split(/[\s,]+/).map(Number);
  return parts.length === 3 && parts.every(Number.isFinite) ? parts.map((v) => v / 255) : fallback;
}

export function mount({ canvas, onReady }: BackdropOptions): () => void {
  // Throws when WebGL is unavailable; the caller leaves the static page as is.
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: false,
    depth: false,
    powerPreference: 'low-power',
  });
  renderer.setClearColor(0x000000, 0);
  renderer.sortObjects = false; // drawn in scene order: guides, fan, candles

  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rng = mulberry32((Math.random() * 0x100000000) >>> 0);
  const style = getComputedStyle(canvas);

  const shared = {
    uRes: { value: [1, 1] },
    uPx: { value: 1 },
    uInk: { value: cssColor(style, '--ink', [0.07, 0.09, 0.15]) },
    uAccent: { value: cssColor(style, '--accent', [0.15, 0.39, 0.92]) },
  };
  const reveal = { value: [still ? 1e6 : 0, 80, 0] }; // sweep edge, softness, left fade
  const fanReveal = { value: [1e6, 1, 0] };
  const time = { value: 0 };
  const pathSteps = { value: 1 };
  const depth = { value: 1 };
  const life = { value: [5, FADE] }; // seconds for a path to draw itself, then to fade
  const flat = segmentMaterial({ ...shared, uReveal: reveal });
  const animated = segmentMaterial(
    { ...shared, uReveal: fanReveal, uTime: time, uLife: life, uSteps: pathSteps, uDepth: depth },
    true,
  );

  const scene = new Scene();
  const camera = new PerspectiveCamera(50, 1, 50, 6000);

  // ── market state (log-price) ────────────────────────────────────────────
  const candles: Candle[] = seedCandles(rng, MAX_CANDLES + MA_PERIOD, TICKS);
  let target = candles[candles.length - 1].c; // true price; the live close eases toward it
  candles.push({ o: target, h: target, l: target, c: target });
  let ticks = 0;
  let tickClock = 0;
  let slide = 0; // 1 → 0 after a candle closes

  // ── layout (CSS px, origin top-left) ────────────────────────────────────
  let w = 1;
  let h = 1;
  let dpr = 1;
  let cell = 20;
  let cols = 1; // candles drawn, live one included
  let steps = 0; // length of the fan, in candles
  let bellCells = 0; // width of the terminal distribution, in columns (0 = not drawn)
  let x0 = 0; // centre of the live candle
  let bandMid = 0;
  let bandH = 1;
  let fitScale = 1; // px per unit of log-price
  let fitMid = 0;
  let goalScale = 1;
  let goalMid = 0;

  const chart = new Segments(MAX_CANDLES * 4 + 1, flat);
  let fan: Segments | null = null;
  let guides: Segments | null = null;
  let paths = 0;
  let perPath = 0;
  let death: number[] = [];
  let zSpread = 1;

  let clock = 0;
  let eyeX = 0;
  let eyeY = 0;
  let pointerX = 0;
  let pointerY = 0;

  function spawn(k: number, birth: number, hold: number): void {
    if (!fan) return;
    const slope = (normal(rng) * zSpread) / steps; // each future drifts off in depth
    const alpha = 0.36 + 0.2 * rng();
    let x = 0;
    let y = 0;
    for (let i = 0; i < perPath; i++) {
      const nx = (i + 1) / SUB;
      const ny = y + logReturn(rng, 1 / SUB);
      // Push each point back along its line of sight: seen head-on the fan is
      // the exact flat chart (every path a true sample, ending on the
      // horizon); the depth only shows once the eye moves.
      const z = x * slope;
      const nz = nx * slope;
      const f = 1 - z / EYE_DISTANCE;
      const nf = 1 - nz / EYE_DISTANCE;
      // Faint where every path still overlaps at the origin, and again far out.
      const shade = (0.3 + 0.7 * Math.min(1, x / 2.5)) * (1 - (0.5 * i) / perPath);
      const at = k * perPath + i;
      fan.put(at, x * f, y * f, z, nx * nf, ny * nf, nz, 1, alpha * shade);
      fan.time(at, birth, i / perPath, hold);
      x = nx;
      y = ny;
    }
    death[k] = birth + life.value[0] + hold + FADE;
  }

  function buildFan(first: boolean): void {
    fan?.dispose();
    guides?.dispose();
    scene.clear();

    perPath = steps * SUB;
    paths = clamp(Math.round(w / 90), 10, 16);
    pathSteps.value = perPath;
    life.value[0] = clamp(steps * 0.28, 3, 6);
    fan = new Segments(paths * perPath, animated, true);
    death = new Array(paths).fill(0);
    for (let k = 0; k < paths; k++) {
      if (still) spawn(k, -1e4, 1e6); // already drawn, never fades
      else if (first) spawn(k, 0.7 + (k / paths) * 2.5, 1.5 + rng() * 7);
      else spawn(k, clock - rng() * (life.value[0] + 4), 2 + rng() * 5);
    }
    fan.commit(paths * perPath);

    // σ√t cones (1σ solid, 2σ dotted) and the terminal distribution.
    const pieces = steps * SUB;
    guides = new Segments(pieces * 4 + 60, flat);
    let n = 0;
    for (const k of [1, 2]) {
      for (const sign of [1, -1]) {
        for (let i = 0; i < pieces; i += k) {
          const t0 = i / SUB;
          const t1 = (i + 1) / SUB;
          const s = sign * k * SIGMA;
          guides.put(n++, t0, s * Math.sqrt(t0), 0, t1, s * Math.sqrt(t1), 0, 1, 0.2);
        }
      }
    }
    if (bellCells > 0) {
      // Where the paths end up: log-returns at the horizon are N(0, σ²t).
      const sd = SIGMA * Math.sqrt(steps);
      const reach = 2.8;
      const bell = (y: number) => steps + bellCells * Math.exp(-0.5 * (y / sd) ** 2);
      guides.put(n++, steps, -reach * sd, 0, steps, reach * sd, 0, 1, 0.14);
      for (let i = 0; i < 48; i++) {
        const y0 = (-reach + (2 * reach * i) / 48) * sd;
        const y1 = (-reach + (2 * reach * (i + 1)) / 48) * sd;
        guides.put(n++, bell(y0), y0, 0, bell(y1), y1, 0, 1, 0.34);
      }
    }
    guides.commit(n);

    scene.add(guides.mesh, fan.mesh, chart.mesh);
  }

  function fit(dt: number, force = false): void {
    let lo = Infinity;
    let hi = -Infinity;
    const last = candles.length - 1;
    for (let j = 0; j < cols; j++) {
      const c = candles[last - j];
      if (c.l < lo) lo = c.l;
      if (c.h > hi) hi = c.h;
    }
    const idealScale = bandH / Math.max(hi - lo, SIGMA * SPAN);
    const idealMid = (hi + lo) / 2;
    if (force) {
      fitScale = goalScale = idealScale;
      fitMid = goalMid = idealMid;
      return;
    }
    // Re-frame only when the data leaves the band (or the view is zoomed out
    // further than it needs to be), so the candles sit still on the paper
    // most of the time.
    const half = (bandH / goalScale) * 0.56;
    const outside = hi > goalMid + half || lo < goalMid - half;
    const loose = goalScale < idealScale * 0.999 && hi - lo < (bandH / goalScale) * 0.6;
    if (outside || loose) {
      goalScale = idealScale;
      goalMid = idealMid;
    }
    const k = 1 - Math.exp(-dt * 2.2);
    fitScale += (goalScale - fitScale) * k;
    fitMid += (goalMid - fitMid) * k;
  }

  function layout(first: boolean): void {
    w = Math.max(1, canvas.clientWidth);
    h = Math.max(1, canvas.clientHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    cell = parseFloat(getComputedStyle(canvas).getPropertyValue('--cell')) || 20;

    const narrow = w < 720;
    const liveColumn = Math.max(4, Math.floor((w * (narrow ? 0.6 : 0.56)) / cell));
    cols = Math.min(liveColumn + 2, MAX_CANDLES);
    // Centred between two grid lines (which sit 1px left of each multiple of
    // `cell`, see .graph-paper), on a half pixel so 1px wicks stay crisp.
    x0 = liveColumn * cell + (cell - 1) / 2;
    // Wide screens: the fan stops short of the edge and the distribution of
    // outcomes is drawn at the horizon. Narrow: the fan runs off the page.
    const nextBell = narrow ? 0 : clamp(Math.round((w * 0.085) / cell), 3, 6);
    const nextSteps = narrow
      ? Math.max(6, Math.ceil((w - x0) / cell) + 1)
      : clamp(Math.round((w * 0.84 - x0) / cell), 8, 40);
    bandH = clamp(h * 0.28, 110, 300);
    bandMid = Math.round(h * (narrow ? 0.79 : 0.72)); // lower on phones, clear of the open folder
    zSpread = clamp(Math.min(w, h) * 0.14, 60, 130);

    shared.uRes.value[0] = w;
    shared.uRes.value[1] = h;
    shared.uPx.value = 1 / dpr;
    depth.value = zSpread * 2;
    reveal.value[2] = fanReveal.value[2] = Math.min(w * 0.14, 180);

    camera.fov = (2 * Math.atan(h / (2 * EYE_DISTANCE)) * 180) / Math.PI;
    camera.aspect = w / h;

    fit(0, true);
    if (first || nextSteps !== steps || nextBell !== bellCells || !fan) {
      steps = nextSteps;
      bellCells = nextBell;
      buildFan(first);
    }
  }

  function roll(): void {
    const prev = candles[candles.length - 1];
    candles.push({ o: prev.c, h: prev.c, l: prev.c, c: prev.c });
    candles.shift();
    slide = 1;
  }

  function step(dt: number): void {
    clock += dt;
    time.value = clock;

    tickClock += dt;
    while (tickClock >= CANDLE_SECONDS / TICKS) {
      tickClock -= CANDLE_SECONDS / TICKS;
      target += logReturn(rng, 1 / TICKS);
      if (++ticks >= TICKS) {
        ticks = 0;
        roll();
      }
    }
    const live = candles[candles.length - 1];
    live.c += (target - live.c) * (1 - Math.exp(-dt * 9));
    if (live.c > live.h) live.h = live.c;
    if (live.c < live.l) live.l = live.c;
    slide = Math.max(0, slide - dt / SLIDE_SECONDS);
    fit(dt);

    if (fan) {
      let respawned = false;
      for (let k = 0; k < paths; k++) {
        if (clock > death[k]) {
          spawn(k, clock + rng() * 1.5, 2 + rng() * 4);
          respawned = true;
        }
      }
      if (respawned) fan.commit(paths * perPath);
    }

    // Intro: the chart is plotted left to right.
    reveal.value[0] = clock < 1.3 ? (clock / 1.3) * (w + 160) : 1e6;

    // Eye: pointer parallax plus a slow idle sway.
    const ampX = Math.min(w, 1400) * 0.14;
    const ampY = h * 0.1;
    const tx = pointerX * ampX + Math.sin(clock * 0.23) * ampX * 0.22;
    const ty = -pointerY * ampY + Math.cos(clock * 0.17) * ampY * 0.25;
    const k = 1 - Math.exp(-dt * 3);
    eyeX += (tx - eyeX) * k;
    eyeY += (ty - eyeY) * k;
  }

  function draw(): void {
    const yOf = (p: number) => bandMid - (p - fitMid) * fitScale; // px from the top
    const snap = (v: number) => Math.round(v * dpr) / dpr;
    const Y = (v: number) => h / 2 - v; // px from the top → world
    const shift = slide * slide * (3 - 2 * slide) * cell;
    const last = candles.length - 1;
    const body = cell >= 20 ? 9 : 7;

    let n = 0;
    let sum = 0;
    for (let i = 0; i < MA_PERIOD; i++) sum += candles[last - i].c;
    let prevX = 0;
    let prevY = 0;
    for (let j = 0; j < cols; j++) {
      const c = candles[last - j];
      const live = j === 0;
      const x = x0 - j * cell + (live ? 0 : shift) - w / 2;
      let top = yOf(Math.max(c.o, c.c));
      let bottom = yOf(Math.min(c.o, c.c));
      let high = yOf(c.h);
      let low = yOf(c.l);
      if (bottom - top < 1) {
        const mid = (top + bottom) / 2;
        top = mid - 0.5;
        bottom = mid + 0.5;
      }
      if (!live) {
        // Closed candles are pinned to whole device pixels: crisp edges.
        const height = Math.max(snap(bottom - top), 1 / dpr);
        top = snap(top);
        bottom = top + height;
        high = Math.min(snap(high), top);
        low = Math.max(snap(low), bottom);
      }
      // Hollow = up, filled = down.
      chart.put(n++, x, Y(bottom), 0, x, Y(top), 0, body, INK, c.c >= c.o ? HOLLOW : SOLID);
      if (top - high > 0.25) chart.put(n++, x, Y(top), 0, x, Y(high), 0, 1, INK);
      if (low - bottom > 0.25) chart.put(n++, x, Y(low), 0, x, Y(bottom), 0, 1, INK);

      const maY = Y(yOf(sum / MA_PERIOD));
      if (j > 0) chart.put(n++, prevX, prevY, 0, x, maY, 0, 1.25, 0.5, SOLID, 1);
      prevX = x;
      prevY = maY;
      sum += candles[last - j - MA_PERIOD].c - c.c;
    }

    // "Now": where the past ends and the futures begin.
    const ox = x0 - w / 2;
    const oy = Y(yOf(candles[last].c));
    chart.put(n++, ox - 2.5, oy, 0, ox + 2.5, oy, 0, 5, 0.9, ROUND, 1);
    chart.commit(n);

    // The fan and its guides are in chart units (candles × log-price) around "now".
    if (fan && guides) {
      fan.mesh.position.set(ox, oy, 0);
      fan.mesh.scale.set(cell, fitScale, 1);
      guides.mesh.position.copy(fan.mesh.position);
      guides.mesh.scale.copy(fan.mesh.scale);
    }

    // Off-axis frustum through the page rectangle: z = 0 maps 1:1 to CSS px.
    camera.position.set(ox + eyeX, oy + eyeY, EYE_DISTANCE);
    camera.setViewOffset(w, h, -camera.position.x, camera.position.y, w, h);
    renderer.render(scene, camera);
  }

  // ── run loop ────────────────────────────────────────────────────────────
  let raf = 0;
  let lastFrame = 0;
  let resized = false;
  let ready = false;

  const present = () => {
    draw();
    if (!ready) {
      ready = true;
      onReady?.();
    }
  };

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const elapsed = now - lastFrame;
    if (elapsed < 12) return; // ~60 fps is plenty, even on a 120 Hz display
    lastFrame = now;
    if (resized) {
      resized = false;
      layout(false);
    }
    step(Math.min(elapsed / 1000, 0.1));
    present();
  };

  const start = () => {
    if (still || raf) return;
    lastFrame = performance.now();
    raf = requestAnimationFrame(frame);
  };
  const stop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
  };

  const onVisibility = () => (document.hidden ? stop() : start());
  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    pointerX = clamp((e.clientX / w) * 2 - 1, -1, 1);
    pointerY = clamp((e.clientY / h) * 2 - 1, -1, 1);
  };
  const onPointerLeave = () => {
    pointerX = 0;
    pointerY = 0;
  };
  const onResize = () => {
    if (still) {
      layout(false);
      present();
    } else {
      resized = true; // picked up by the next frame
    }
  };
  const observer = new ResizeObserver(onResize);
  // Dragging the window to a screen with another pixel density changes no CSS size.
  let density: MediaQueryList | null = null;
  const onDensity = () => {
    density?.removeEventListener('change', onDensity);
    density = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    density.addEventListener('change', onDensity);
    onResize();
  };

  layout(true);
  if (still) {
    present();
  } else {
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onPointerLeave);
    document.addEventListener('visibilitychange', onVisibility);
    if (!document.hidden) start();
  }
  observer.observe(canvas);
  onDensity();

  return () => {
    stop();
    observer.disconnect();
    density?.removeEventListener('change', onDensity);
    window.removeEventListener('pointermove', onPointerMove);
    document.documentElement.removeEventListener('pointerleave', onPointerLeave);
    document.removeEventListener('visibilitychange', onVisibility);
    chart.dispose();
    fan?.dispose();
    guides?.dispose();
    flat.dispose();
    animated.dispose();
    renderer.dispose();
  };
}
