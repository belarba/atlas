import { xorshift, makePerlin, fbm } from './noise.js';

/* ══════════════════════════════════════════
   WORLD GENERATION
══════════════════════════════════════════ */
export const W = 420, H = 420;
export const T = { sea: 0.355, sand: 0.405, low: 0.515, mid: 0.625, high: 0.725, rock: 0.825, snow: 0.895 };

export const biome = h => {
  if (h < 0.12) return [30, 90, 170];         // deep ocean — vivid blue
  if (h < T.sea) return [50, 130, 200];        // ocean — bright blue
  if (h < T.sand - 0.025) return [80, 180, 215]; // shallow — turquoise
  if (h < T.sand) return [240, 215, 110];      // sand — warm yellow
  if (h < T.low) return [110, 195, 75];        // low grass — bright green
  if (h < T.mid) return [45, 155, 65];         // forest — rich green
  if (h < T.high) return [135, 175, 55];       // highland — lime-olive
  if (h < T.rock) return [175, 135, 95];       // rock — warm brown
  if (h < T.snow) return [195, 170, 140];      // high rock — tan
  return [245, 240, 235];                      // snow/peak — white
};

const SYL_A = ['Val', 'Mor', 'Eth', 'Kar', 'Sel', 'Wyn', 'Tor', 'Ash', 'Bel', 'Eld', 'Fal', 'Gal', 'Har', 'Ith', 'Nir', 'Ost'];
const SYL_B = ['dris', 'mor', 'eth', 'wyn', 'tor', 'bel', 'rath', 'eld', 'fal', 'gal', 'ith', 'nir', 'ost', 'sel', 'kar', 'ash'];
export const mkN = rng => SYL_A[SYL_A.length * rng() | 0] + SYL_B[SYL_B.length * rng() | 0];

export function genWorld(seed) {
  const rng = xorshift(seed), n1 = makePerlin(seed), n2 = makePerlin(seed + 997), n3 = makePerlin(seed + 2003);
  const ht = new Float32Array(W * H);

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const nx = x / W * 5 - 2.5, ny = y / H * 5 - 2.5;
      const wx = (fbm(n2, nx + 1.7, ny + 9.2, 4) - 0.5) * 1.4;
      const wy = (fbm(n3, nx + 8.3, ny + 2.8, 4) - 0.5) * 1.4;
      const h = fbm(n1, nx + wx, ny + wy, 7);
      const dx = (x / W - 0.5) * 2.35, dy = (y / H - 0.5) * 2.35;
      const d = Math.sqrt(dx * dx + dy * dy);
      const edge = (fbm(n2, nx * 0.35 + 3.1, ny * 0.35 + 3.7, 3) - 0.5) * 0.35;
      ht[y * W + x] = Math.max(0, h * Math.max(0, 1 - Math.pow(d + edge, 1.45) * 0.88));
    }
  }

  // Hillshading
  const sh = new Float32Array(W * H);
  const [lx, ly, lz] = [-0.6, -0.42, 0.68];
  const ll = Math.sqrt(lx * lx + ly * ly + lz * lz);
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const nx2 = (ht[y * W + x - 1] - ht[y * W + x + 1]) * 14;
      const ny2 = (ht[(y - 1) * W + x] - ht[(y + 1) * W + x]) * 14;
      const nz2 = 1;
      const len = Math.sqrt(nx2 * nx2 + ny2 * ny2 + nz2 * nz2);
      sh[y * W + x] = Math.max(0, Math.min(1, (nx2 * lx / ll + ny2 * ly / ll + nz2 * lz / ll) / len * 0.5 + 0.5));
    }
  }

  // Cities
  const cities = [], used = new Set(); let tr = 0;
  while (cities.length < 9 && tr++ < 2500) {
    const cx = (rng() * (W - 70) + 35) | 0, cy = (rng() * (H - 70) + 35) | 0;
    const h = ht[cy * W + cx];
    if (h > T.sand + 0.015 && h < T.high && !cities.some(c => Math.hypot(c.x - cx, c.y - cy) < 50)) {
      let name; do { name = mkN(rng); } while (used.has(name));
      used.add(name);
      cities.push({ x: cx, y: cy, name, type: cities.length === 0 ? 'capital' : rng() > 0.52 ? 'city' : 'town' });
    }
  }

  const worldName = mkN(rng);
  return { ht, sh, cities, name: worldName, seed };
}
