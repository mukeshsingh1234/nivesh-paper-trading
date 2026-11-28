// Deterministic random numbers, so a stock's chart history looks the same on every reload.

const hashString = (text) => {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
};

/** mulberry32: small, fast seeded generator returning numbers in [0, 1). */
export const seededRandom = (seedText) => {
  let seed = hashString(seedText);
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/**
 * A random-walk price series that ENDS at `endPrice`.
 * It is built backwards from the end, so the last point always matches today's price.
 */
export const generateSeries = (seedText, endPrice, points, volatility) => {
  const rand = seededRandom(seedText);
  const series = new Array(points);
  series[points - 1] = endPrice;
  for (let i = points - 1; i > 0; i -= 1) {
    const step = (rand() - 0.5) * 2 * volatility;
    series[i - 1] = Math.max(1, series[i] / (1 + step));
  }
  return series;
};
