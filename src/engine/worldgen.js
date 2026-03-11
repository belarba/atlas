import { xorshift, makePerlin, fbm } from './noise.js';

/* ══════════════════════════════════════════
   WORLD GENERATION
══════════════════════════════════════════ */
export const W = 420, H = 420;
export const T = { sea: 0.355, sand: 0.405, low: 0.515, mid: 0.625, high: 0.725, rock: 0.825, snow: 0.895 };

export const biome = h => {
  if (h < 0.12) return [142, 178, 195];      // deep ocean — soft blue
  if (h < T.sea) return [162, 198, 212];      // ocean — watercolor blue
  if (h < T.sand - 0.025) return [182, 212, 220]; // shallow — pale aqua
  if (h < T.sand) return [225, 210, 170];     // sand — warm golden
  if (h < T.low) return [168, 195, 120];      // low grass — spring green
  if (h < T.mid) return [128, 172, 82];       // forest — leaf green
  if (h < T.high) return [158, 170, 108];     // highland — warm olive
  if (h < T.rock) return [178, 165, 142];     // rock — sandstone
  if (h < T.snow) return [205, 195, 178];     // high rock — pale stone
  return [235, 228, 215];                     // snow/peak — cream white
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
