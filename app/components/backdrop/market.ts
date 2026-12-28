// The price process behind the backdrop: geometric Brownian motion,
//   dS = μS dt + σS dW
// simulated in log-price so every step is just a normal increment.

export interface Candle {
  o: number;
  h: number;
  l: number;
  c: number;
}

/** Volatility of the log-return over one candle. */
export const SIGMA = 0.012;
/** Drift per candle. */
export const MU = 0;

export type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Standard normal sample (Box–Muller). */
export function normal(rng: Rng): number {
  const u = 1 - rng(); // (0, 1] so the log is finite
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}

/** Log-return over `dt` candles: (μ − σ²/2)·dt + σ·√dt·Z */
export function logReturn(rng: Rng, dt: number): number {
  return (MU - 0.5 * SIGMA * SIGMA) * dt + SIGMA * Math.sqrt(dt) * normal(rng);
}

/**
 * `count` closed candles of history, each built from `ticks` price ticks.
 * The last close is log-price 0, so the live price starts at exactly 100.
 */
export function seedCandles(rng: Rng, count: number, ticks: number): Candle[] {
  const candles: Candle[] = [];
  let price = 0;
  for (let i = 0; i < count; i++) {
    const candle: Candle = { o: price, h: price, l: price, c: price };
    for (let t = 0; t < ticks; t++) {
      price += logReturn(rng, 1 / ticks);
      if (price > candle.h) candle.h = price;
      if (price < candle.l) candle.l = price;
    }
    candle.c = price;
    candles.push(candle);
  }
  for (const candle of candles) {
    candle.o -= price;
    candle.h -= price;
    candle.l -= price;
    candle.c -= price;
  }
  return candles;
}
