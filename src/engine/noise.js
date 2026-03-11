/* ══════════════════════════════════════════
   NOISE ENGINE — Perlin + fBm + Domain Warp
══════════════════════════════════════════ */
export const lerp = (a, b, t) => a + (b - a) * t;
export const fade = t => t * t * t * (t * (t * 6 - 15) + 10);

export function xorshift(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
}

export function makePerlin(seed) {
  const rng = xorshift(seed);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  const P = [...p, ...p];
  const dot = (h, x, y) => { switch (h & 3) { case 0: return x + y; case 1: return -x + y; case 2: return x - y; default: return -x - y; } };
  return (x, y) => {
    const xi = Math.floor(x) & 255, yi = Math.floor(y) & 255, xf = x - Math.floor(x), yf = y - Math.floor(y);
    const u = fade(xf), v = fade(yf);
    return lerp(lerp(dot(P[P[xi] + yi], xf, yf), dot(P[P[xi + 1] + yi], xf - 1, yf), u),
      lerp(dot(P[P[xi] + yi + 1], xf, yf - 1), dot(P[P[xi + 1] + yi + 1], xf - 1, yf - 1), u), v);
  };
}

export function fbm(n, x, y, oct = 7) {
  let v = 0, a = 0.5, f = 1, nm = 0;
  for (let i = 0; i < oct; i++) { v += n(x * f, y * f) * a; nm += a; a *= 0.5; f *= 2.01; }
  return (v / nm + 1) * 0.5;
}
