import { xorshift, makePerlin, fbm } from './noise.js';
import { W, H, T, biome } from './worldgen.js';

function hashName(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0;
  return h >>> 0;
}

/* ══════════════════════════════════════════
   TERRAIN CANVAS (pre-rendered offscreen)
   Where's Waldo cartoon style — bright & vivid
══════════════════════════════════════════ */
export function buildTerrain(world) {
  const oc = document.createElement('canvas'); oc.width = W; oc.height = H;
  const ctx = oc.getContext('2d'), img = ctx.createImageData(W, H);
  const { ht, sh } = world;

  // Base biome colors — bright, saturated, flat cartoon look
  for (let i = 0; i < W * H; i++) {
    const h = ht[i]; let [r, g, b] = biome(h);
    if (h > T.sand) {
      // Gentle shading but keep it bright (cartoon: mostly flat colors)
      const s = 0.82 + sh[i] * 0.28;
      r = Math.min(255, r * s) | 0; g = Math.min(255, g * s) | 0; b = Math.min(255, b * s) | 0;
    }
    img.data[i * 4] = r; img.data[i * 4 + 1] = g; img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  // No grain texture for cartoon style — clean flat colors
  return oc;
}

/* ══════════════════════════════════════════
   DRAW HELPERS — Where's Waldo cartoon style
══════════════════════════════════════════ */

// Thick black ink coastline
function drawCoastline(ctx, ht) {
  // First pass: collect coast pixels
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const h = ht[y * W + x];
      if (h < T.sand && h > T.sea * 0.7) {
        let hasLand = false;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (ht[(y + dy) * W + (x + dx)] >= T.sand) hasLand = true;
          }
        }
        if (hasLand) {
          ctx.fillStyle = `rgba(25,20,15,${0.55 + (T.sand - h) * 5})`;
          ctx.fillRect(x - 0.5, y - 0.5, 2, 2);
        }
      }
    }
  }
}

// Cartoon wave lines in the ocean — bright blue
function drawWaterWaves(ctx, ht, seed) {
  const rng = xorshift(seed + 777);
  const spacing = 10;
  ctx.lineWidth = 1.2;

  for (let offset = -W; offset < W + H; offset += spacing) {
    ctx.beginPath();
    let started = false;
    const wobble = rng() * 4;
    const waveColor = rng() > 0.5 ? 'rgba(255,255,255,0.25)' : 'rgba(20,70,160,0.15)';
    ctx.strokeStyle = waveColor;
    for (let x = 0; x < W; x += 2) {
      const y = offset - x * 0.3 + Math.sin(x * 0.12 + wobble) * 3;
      if (y < 0 || y >= H) { started = false; continue; }
      const yi = Math.floor(y), xi = x;
      if (yi >= 0 && yi < H && xi >= 0 && xi < W) {
        if (ht[yi * W + xi] < T.sea * 0.95) {
          if (!started) { ctx.moveTo(x, y); started = true; }
          else ctx.lineTo(x, y);
        } else { started = false; }
      }
    }
    ctx.stroke();
  }
}

// Cartoon contour lines — bold black
function drawContours(ctx, ht) {
  const levels = [T.sand, T.low, T.mid, T.high];
  levels.forEach((level, li) => {
    const alpha = 0.06 + li * 0.02;
    for (let y = 1; y < H - 1; y += 2) {
      for (let x = 1; x < W - 1; x += 2) {
        const h = ht[y * W + x];
        if (Math.abs(h - level) < 0.012 && h > T.sand) {
          ctx.fillStyle = `rgba(20,15,10,${alpha})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  });
}

// Cartoon lollipop trees — big, round, colorful with black outlines
function drawTrees(ctx, ht, seed) {
  const rng = xorshift(seed + 42);
  for (let i = 0; i < 600; i++) {
    const x = (rng() * (W - 30) + 15) | 0, y = (rng() * (H - 30) + 15) | 0;
    const h = ht[y * W + x];
    if (h > T.low + 0.02 && h < T.high - 0.03) {
      const t = (h - T.low) / (T.high - T.low);
      const sz = 2.5 + rng() * 2.5;
      const shade = rng();

      // Trunk — brown with black outline
      ctx.beginPath();
      ctx.moveTo(x - 0.6, y + sz * 0.5);
      ctx.lineTo(x + 0.6, y + sz * 0.5);
      ctx.lineTo(x + 0.6, y - sz * 0.2);
      ctx.lineTo(x - 0.6, y - sz * 0.2);
      ctx.closePath();
      ctx.fillStyle = '#8B5E3C';
      ctx.fill();
      ctx.strokeStyle = 'rgba(20,15,10,0.6)';
      ctx.lineWidth = 0.6;
      ctx.stroke();

      // Canopy — bright green circle with black outline
      const green = shade > 0.6 ? '#2EA84A' : shade > 0.3 ? '#38B249' : '#4CC05A';
      ctx.beginPath();
      ctx.arc(x, y - sz, sz * 1.0, 0, Math.PI * 2);
      ctx.fillStyle = green;
      ctx.fill();
      ctx.strokeStyle = 'rgba(20,15,10,0.55)';
      ctx.lineWidth = 0.8;
      ctx.stroke();

      // Highlight dot
      ctx.beginPath();
      ctx.arc(x - sz * 0.25, y - sz * 1.2, sz * 0.25, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fill();
    }
  }
}

// Cartoon mountains with thick outlines and snow
export function drawMountains(ctx, ht, seed) {
  const rng = xorshift(seed + 333);
  const sp = 18;
  for (let y = sp; y < H - sp; y += sp) {
    for (let x = sp; x < W - sp; x += sp) {
      let s = 0, c = 0;
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { s += ht[(y + dy) * W + (x + dx)]; c++; }
      const avg = s / c;
      if (avg > T.high - 0.015 && avg < T.snow + 0.02) {
        const t = Math.max(0, (avg - T.high) / (T.snow - T.high));
        const sz = 6 + t * 11;
        const mx = x + (rng() - 0.5) * 8;
        const my = y + (rng() - 0.5) * 6;
        const w1 = sz * (0.55 + rng() * 0.15);
        const w2 = sz * (0.55 + rng() * 0.15);

        // Mountain fill — warm brown/grey
        ctx.beginPath();
        ctx.moveTo(mx, my - sz);
        ctx.lineTo(mx + w1, my + sz * 0.45);
        ctx.lineTo(mx - w2, my + sz * 0.45);
        ctx.closePath();
        ctx.fillStyle = `rgba(160,130,95,${0.6 + t * 0.35})`;
        ctx.fill();

        // Thick black outline
        ctx.strokeStyle = `rgba(20,15,10,${0.45 + t * 0.3})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Simple shading lines on left face
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(mx, my - sz); ctx.lineTo(mx + w1, my + sz * 0.45); ctx.lineTo(mx - w2, my + sz * 0.45);
        ctx.closePath(); ctx.clip();
        ctx.strokeStyle = `rgba(20,15,10,${0.08 + t * 0.08})`;
        ctx.lineWidth = 0.5;
        for (let ly = my - sz; ly < my + sz * 0.5; ly += 3) {
          ctx.beginPath(); ctx.moveTo(mx - w2, ly); ctx.lineTo(mx, ly - 2); ctx.stroke();
        }
        ctx.restore();

        // Bold snow cap — white
        if (avg > T.snow - 0.04) {
          ctx.beginPath();
          ctx.moveTo(mx, my - sz);
          ctx.lineTo(mx + sz * 0.28, my - sz * 0.22);
          ctx.lineTo(mx - sz * 0.28, my - sz * 0.22);
          ctx.closePath();
          ctx.fillStyle = '#FFFFFF';
          ctx.fill();
          ctx.strokeStyle = 'rgba(20,15,10,0.35)';
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
      }
    }
  }
}

/* ══════════════════════════════════════════
   BUSY SCENE DETAILS — Waldo-style doodles
══════════════════════════════════════════ */

// Sea serpent / whale in deep ocean
function drawSeaCreatures(ctx, ht, seed) {
  const rng = xorshift(seed + 1234);
  const count = 6 + (rng() * 5) | 0;

  for (let i = 0; i < count; i++) {
    let cx, cy, attempts = 0;
    do {
      cx = (rng() * (W - 60) + 30) | 0;
      cy = (rng() * (H - 60) + 30) | 0;
      attempts++;
    } while (attempts < 50 && ht[cy * W + cx] >= T.sea * 0.85);

    if (ht[cy * W + cx] >= T.sea * 0.85) continue;

    const type = rng();

    if (type < 0.35) {
      // Whale — simple cartoon whale
      const size = 6 + rng() * 5;
      const flip = rng() > 0.5 ? 1 : -1;
      ctx.save(); ctx.translate(cx, cy); ctx.scale(flip, 1);

      // Body
      ctx.beginPath();
      ctx.ellipse(0, 0, size, size * 0.45, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#4A6FA0';
      ctx.fill();
      ctx.strokeStyle = 'rgba(20,15,10,0.6)';
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // Tail
      ctx.beginPath();
      ctx.moveTo(-size * 0.85, 0);
      ctx.lineTo(-size * 1.3, -size * 0.4);
      ctx.lineTo(-size * 1.1, 0);
      ctx.lineTo(-size * 1.3, size * 0.4);
      ctx.closePath();
      ctx.fillStyle = '#4A6FA0';
      ctx.fill();
      ctx.stroke();

      // Eye
      ctx.beginPath();
      ctx.arc(size * 0.5, -size * 0.08, 1, 0, Math.PI * 2);
      ctx.fillStyle = '#FFF';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(size * 0.55, -size * 0.08, 0.5, 0, Math.PI * 2);
      ctx.fillStyle = '#111';
      ctx.fill();

      // Water spout
      if (rng() > 0.4) {
        ctx.beginPath();
        ctx.moveTo(size * 0.2, -size * 0.45);
        ctx.lineTo(size * 0.1, -size * 0.9);
        ctx.moveTo(size * 0.2, -size * 0.45);
        ctx.lineTo(size * 0.35, -size * 0.85);
        ctx.strokeStyle = 'rgba(80,170,230,0.6)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }

      ctx.restore();
    } else if (type < 0.6) {
      // Octopus — cartoon style
      const size = 4 + rng() * 3;
      ctx.save(); ctx.translate(cx, cy);

      // Head
      ctx.beginPath();
      ctx.arc(0, -size * 0.3, size * 0.6, 0, Math.PI * 2);
      ctx.fillStyle = '#D45D8E';
      ctx.fill();
      ctx.strokeStyle = 'rgba(20,15,10,0.55)';
      ctx.lineWidth = 0.8;
      ctx.stroke();

      // Tentacles
      for (let t = 0; t < 5; t++) {
        const angle = (t / 5) * Math.PI + Math.PI * 0.1;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * size * 0.3, size * 0.1);
        const ex = Math.cos(angle) * size * 0.9;
        const ey = size * 0.5 + Math.sin(t * 2.1) * size * 0.25;
        ctx.quadraticCurveTo(ex * 0.5, ey * 0.8, ex, ey);
        ctx.strokeStyle = '#D45D8E';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(20,15,10,0.4)';
        ctx.lineWidth = 0.4;
        ctx.stroke();
      }

      // Eyes
      ctx.beginPath();
      ctx.arc(-size * 0.18, -size * 0.35, 1.2, 0, Math.PI * 2);
      ctx.arc(size * 0.18, -size * 0.35, 1.2, 0, Math.PI * 2);
      ctx.fillStyle = '#FFF';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-size * 0.15, -size * 0.35, 0.5, 0, Math.PI * 2);
      ctx.arc(size * 0.21, -size * 0.35, 0.5, 0, Math.PI * 2);
      ctx.fillStyle = '#111';
      ctx.fill();

      ctx.restore();
    } else {
      // Fish — simple cartoon fish
      const size = 3 + rng() * 3;
      const flip = rng() > 0.5 ? 1 : -1;
      const fishColors = ['#FF6B4A', '#FFB830', '#FF4D7A', '#4AD4FF', '#FFE44D'];
      const col = fishColors[(rng() * fishColors.length) | 0];

      ctx.save(); ctx.translate(cx, cy); ctx.scale(flip, 1);

      // Body
      ctx.beginPath();
      ctx.ellipse(0, 0, size, size * 0.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.strokeStyle = 'rgba(20,15,10,0.55)';
      ctx.lineWidth = 0.7;
      ctx.stroke();

      // Tail
      ctx.beginPath();
      ctx.moveTo(-size * 0.7, 0);
      ctx.lineTo(-size * 1.2, -size * 0.4);
      ctx.lineTo(-size * 1.2, size * 0.4);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.fill();
      ctx.stroke();

      // Eye
      ctx.beginPath();
      ctx.arc(size * 0.35, -size * 0.05, 0.8, 0, Math.PI * 2);
      ctx.fillStyle = '#FFF';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(size * 0.4, -size * 0.05, 0.35, 0, Math.PI * 2);
      ctx.fillStyle = '#111';
      ctx.fill();

      ctx.restore();
    }
  }
}

// Little sailing boats on the water
function drawBoats(ctx, ht, seed) {
  const rng = xorshift(seed + 5678);
  const count = 3 + (rng() * 4) | 0;

  for (let i = 0; i < count; i++) {
    let bx, by, attempts = 0;
    do {
      bx = (rng() * (W - 40) + 20) | 0;
      by = (rng() * (H - 40) + 20) | 0;
      attempts++;
    } while (attempts < 40 && (ht[by * W + bx] >= T.sea || ht[by * W + bx] < 0.08));

    if (ht[by * W + bx] >= T.sea || ht[by * W + bx] < 0.08) continue;

    const sz = 4 + rng() * 4;
    ctx.save(); ctx.translate(bx, by);

    // Hull — red/brown boat
    const hullColor = rng() > 0.5 ? '#C44040' : '#8B5E3C';
    ctx.beginPath();
    ctx.moveTo(-sz, 0);
    ctx.lineTo(-sz * 0.7, sz * 0.35);
    ctx.lineTo(sz * 0.7, sz * 0.35);
    ctx.lineTo(sz, 0);
    ctx.closePath();
    ctx.fillStyle = hullColor;
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,15,10,0.6)';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // Mast
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -sz * 1.2);
    ctx.strokeStyle = 'rgba(20,15,10,0.65)';
    ctx.lineWidth = 0.7;
    ctx.stroke();

    // Sail — white/cream triangle
    ctx.beginPath();
    ctx.moveTo(0, -sz * 1.15);
    ctx.lineTo(sz * 0.7, -sz * 0.15);
    ctx.lineTo(0, -sz * 0.1);
    ctx.closePath();
    ctx.fillStyle = '#FFF8E8';
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,15,10,0.45)';
    ctx.lineWidth = 0.6;
    ctx.stroke();

    ctx.restore();
  }
}

// Flying birds near coastlines
function drawBirds(ctx, ht, seed) {
  const rng = xorshift(seed + 9012);
  const count = 12 + (rng() * 10) | 0;

  for (let i = 0; i < count; i++) {
    const bx = (rng() * (W - 20) + 10) | 0;
    const by = (rng() * (H - 20) + 10) | 0;
    const h = ht[by * W + bx];

    // Birds near coast or over ocean
    if (h > T.low) continue;

    const sz = 1.5 + rng() * 2;
    ctx.save(); ctx.translate(bx, by);
    ctx.strokeStyle = 'rgba(20,15,10,0.5)';
    ctx.lineWidth = 0.7;

    // Simple "V" bird
    ctx.beginPath();
    ctx.moveTo(-sz, sz * 0.3);
    ctx.quadraticCurveTo(-sz * 0.3, -sz * 0.4, 0, 0);
    ctx.quadraticCurveTo(sz * 0.3, -sz * 0.4, sz, sz * 0.3);
    ctx.stroke();

    ctx.restore();
  }
}

// Flowers and mushrooms on land
function drawGroundDetails(ctx, ht, seed) {
  const rng = xorshift(seed + 3456);
  const count = 80 + (rng() * 60) | 0;

  for (let i = 0; i < count; i++) {
    const fx = (rng() * (W - 20) + 10) | 0;
    const fy = (rng() * (H - 20) + 10) | 0;
    const h = ht[fy * W + fx];

    if (h < T.sand + 0.01 || h > T.mid + 0.05) continue;

    const type = rng();

    if (type < 0.45) {
      // Flower — tiny colorful dot with stem
      const flowerColors = ['#FF4D7A', '#FF6B4A', '#FFE44D', '#FF85A2', '#FFB830', '#E850E8'];
      const col = flowerColors[(rng() * flowerColors.length) | 0];
      const sz = 1 + rng() * 1.2;

      // Stem
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx, fy + sz * 2);
      ctx.strokeStyle = 'rgba(40,120,50,0.5)';
      ctx.lineWidth = 0.4;
      ctx.stroke();

      // Petals
      ctx.beginPath();
      ctx.arc(fx, fy, sz, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.strokeStyle = 'rgba(20,15,10,0.3)';
      ctx.lineWidth = 0.3;
      ctx.stroke();
    } else if (type < 0.65) {
      // Mushroom — red cap with white spots
      const sz = 1.2 + rng() * 1;

      // Stem
      ctx.fillStyle = '#F5F0E0';
      ctx.fillRect(fx - sz * 0.25, fy, sz * 0.5, sz * 1.2);

      // Cap
      ctx.beginPath();
      ctx.arc(fx, fy, sz * 0.8, Math.PI, 0);
      ctx.fillStyle = '#E03030';
      ctx.fill();
      ctx.strokeStyle = 'rgba(20,15,10,0.4)';
      ctx.lineWidth = 0.4;
      ctx.stroke();

      // White dot
      ctx.beginPath();
      ctx.arc(fx + sz * 0.15, fy - sz * 0.25, sz * 0.2, 0, Math.PI * 2);
      ctx.fillStyle = '#FFF';
      ctx.fill();
    } else {
      // Grass tuft
      const sz = 1 + rng() * 1.5;
      ctx.strokeStyle = 'rgba(30,110,45,0.3)';
      ctx.lineWidth = 0.4;
      for (let g = -1; g <= 1; g++) {
        ctx.beginPath();
        ctx.moveTo(fx + g * sz * 0.3, fy + sz);
        ctx.quadraticCurveTo(fx + g * sz * 0.5, fy - sz * 0.3, fx + g * sz * 0.7, fy - sz * 0.5);
        ctx.stroke();
      }
    }
  }
}

/* ══════════════════════════════════════════
   DOODLE ICONS — field guide annotations
══════════════════════════════════════════ */
function drawLeafDoodle(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.beginPath(); ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(5, -7, 0, -14);
  ctx.quadraticCurveTo(-5, -7, 0, 0);
  ctx.fillStyle = '#2EA84A'; ctx.fill();
  ctx.strokeStyle = 'rgba(20,15,10,0.5)'; ctx.lineWidth = 0.8; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -1); ctx.lineTo(0, -12); ctx.stroke();
  ctx.restore();
}

function drawPawDoodle(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = '#FFB830';
  ctx.beginPath(); ctx.ellipse(0, 0, 3.5, 2.8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(20,15,10,0.45)'; ctx.lineWidth = 0.6; ctx.stroke();
  [[-2.8, -3.5], [0, -4.5], [2.8, -3.5]].forEach(([tx, ty]) => {
    ctx.beginPath(); ctx.arc(tx, ty, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.stroke();
  });
  ctx.restore();
}

function drawSparkDoodle(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.strokeStyle = '#E850E8'; ctx.lineWidth = 1.0;
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 4 + Math.PI / 8;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 1.5, Math.sin(a) * 1.5);
    ctx.lineTo(Math.cos(a) * 6, Math.sin(a) * 6);
    ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(0, 0, 1.5, 0, Math.PI * 2);
  ctx.fillStyle = '#FFE44D'; ctx.fill();
  ctx.strokeStyle = 'rgba(20,15,10,0.3)'; ctx.lineWidth = 0.5; ctx.stroke();
  ctx.restore();
}

// Bright cartoon compass rose
export function drawCompass(ctx, x, y, r) {
  ctx.save(); ctx.translate(x, y);

  // Background circle — white
  ctx.beginPath(); ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF'; ctx.fill();
  ctx.strokeStyle = 'rgba(20,15,10,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();

  // Inner ring
  ctx.beginPath(); ctx.arc(0, 0, r - 2, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(20,15,10,0.2)'; ctx.lineWidth = 0.7; ctx.stroke();

  // Tick marks
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8;
    const r0 = i % 4 === 0 ? r * 0.45 : i % 2 === 0 ? r * 0.6 : r * 0.72;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * (r - 2), Math.sin(a) * (r - 2));
    ctx.strokeStyle = `rgba(20,15,10,${i % 4 === 0 ? 0.5 : 0.2})`; ctx.lineWidth = i % 4 === 0 ? 1.0 : 0.5; ctx.stroke();
  }

  // Labels
  [['N', 0, '#CC3333'], ['L', 90, '#333'], ['S', 180, '#333'], ['O', 270, '#333']].forEach(([l, deg, col]) => {
    const a = (deg - 90) * Math.PI / 180;
    ctx.font = `bold ${deg === 0 ? 11 : 8}px 'Comic Sans MS',cursive,sans-serif`; ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(l, Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.58);
  });

  // Compass needle
  ctx.beginPath(); ctx.moveTo(0, -r * 0.35); ctx.lineTo(5.5, 2); ctx.lineTo(-5.5, 2); ctx.closePath();
  ctx.fillStyle = '#CC3333'; ctx.fill();
  ctx.strokeStyle = 'rgba(20,15,10,0.4)'; ctx.lineWidth = 0.6; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, r * 0.35); ctx.lineTo(5.5, 2); ctx.lineTo(-5.5, 2); ctx.closePath();
  ctx.fillStyle = '#4466AA'; ctx.fill();
  ctx.strokeStyle = 'rgba(20,15,10,0.3)'; ctx.lineWidth = 0.6; ctx.stroke();

  ctx.restore();
}

/* ══════════════════════════════════════════
   MAIN RENDER — bright cartoon background
══════════════════════════════════════════ */
export function render(canvas, terrain, world, tr, selectedCity, entryData) {
  if (!canvas || !terrain || !world) return;
  const ctx = canvas.getContext('2d'), cw = canvas.width, ch = canvas.height;
  const { x, y, scale } = tr;

  // Clean white/very light background
  ctx.fillStyle = '#F0F5FA'; ctx.fillRect(0, 0, cw, ch);
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);

  ctx.drawImage(terrain, 0, 0);
  drawWaterWaves(ctx, world.ht, world.seed);
  drawCoastline(ctx, world.ht);
  drawContours(ctx, world.ht);
  drawGroundDetails(ctx, world.ht, world.seed);
  drawTrees(ctx, world.ht, world.seed);
  drawMountains(ctx, world.ht, world.seed);
  drawSeaCreatures(ctx, world.ht, world.seed);
  drawBoats(ctx, world.ht, world.seed);
  drawBirds(ctx, world.ht, world.seed);

  // Cities — bright, bold cartoon markers
  world.cities.forEach(({ x: cx, y: cy, name, type }) => {
    const isSelected = selectedCity && selectedCity.name === name;
    const cap = type === 'capital', city = type === 'city';
    const r = cap ? 5.5 : city ? 4 : 2.5;
    const ed = entryData && entryData[name];

    // Explored stamp — bold dashed ring
    if (ed && ed.documented) {
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
      ctx.strokeStyle = '#E0A030';
      ctx.setLineDash([3, 2]); ctx.lineWidth = 1.2; ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Selection rings
    if (isSelected) {
      ctx.beginPath(); ctx.arc(cx, cy, r + 7, 0, Math.PI * 2);
      ctx.strokeStyle = '#FF4D7A'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, r + 11, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,77,122,0.3)'; ctx.lineWidth = 1.2; ctx.stroke();
    }

    // City marker — bright with thick black outline
    const cityColors = cap ? '#FF4D4D' : city ? '#FFB830' : '#4AD4FF';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = cityColors; ctx.fill();
    ctx.strokeStyle = 'rgba(20,15,10,0.65)'; ctx.lineWidth = 1.2; ctx.stroke();

    // Star on capitals
    if (cap) {
      ctx.font = 'bold 7px sans-serif'; ctx.fillStyle = '#FFF'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('★', cx, cy + 0.5);
    }

    // Bold hand-written label
    const nameHash = hashName(name);
    const labelRng = xorshift(nameHash);
    const tilt = (labelRng() - 0.45) * 0.08;
    const fsSeed = labelRng();
    const fs = (cap ? 12 : city ? 10 : 8.5) + (fsSeed - 0.5) * 0.8;
    ctx.font = `${cap ? 'bold' : '600'} ${fs}px 'Comic Sans MS',cursive,sans-serif`;
    const lx2 = cx + r + 5, ly2 = cy + fs * 0.35;

    ctx.save(); ctx.translate(lx2, ly2); ctx.rotate(tilt);
    // White outline for readability
    ctx.strokeStyle = '#FFF'; ctx.lineWidth = 3.5; ctx.strokeText(name, 0, 0);
    // Black text for cartoon boldness
    ctx.fillStyle = isSelected ? '#CC2244' : '#222';
    ctx.fillText(name, 0, 0);
    ctx.restore();

    // Doodle icons for field guide entries
    if (ed) {
      let doodleY = cy + r + 12;
      const doodleX = cx + 2;
      if (ed.hasFlora) { drawLeafDoodle(ctx, doodleX, doodleY, 0.8); doodleY += 12; }
      if (ed.hasFauna) { drawPawDoodle(ctx, doodleX, doodleY, 0.8); doodleY += 12; }
      if (ed.hasPhenomenon) { drawSparkDoodle(ctx, doodleX, doodleY, 0.8); }
    }
  });

  ctx.restore();

  // Subtle vignette — very light
  const vig = ctx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.4, cw / 2, ch / 2, Math.max(cw, ch) * 0.78);
  vig.addColorStop(0, 'rgba(240,245,250,0)'); vig.addColorStop(1, 'rgba(200,210,220,0.3)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, cw, ch);

  drawCompass(ctx, cw - 58, 58, 32);

  // Seed label — bold and playful
  ctx.font = 'bold 10px monospace'; ctx.fillStyle = 'rgba(40,40,60,0.35)';
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(`SEED: ${world.seed.toString(16).toUpperCase().padStart(6, '0')}`, 18, ch - 18);
}
