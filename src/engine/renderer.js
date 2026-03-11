import { xorshift, makePerlin, fbm } from './noise.js';
import { W, H, T, biome } from './worldgen.js';

function hashName(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0;
  return h >>> 0;
}

/* ══════════════════════════════════════════
   TERRAIN CANVAS (pre-rendered offscreen)
   Botanical illustration style — light, warm
══════════════════════════════════════════ */
export function buildTerrain(world) {
  const oc = document.createElement('canvas'); oc.width = W; oc.height = H;
  const ctx = oc.getContext('2d'), img = ctx.createImageData(W, H);
  const { ht, sh } = world;

  // Base biome colors with gentle watercolor shading
  for (let i = 0; i < W * H; i++) {
    const h = ht[i]; let [r, g, b] = biome(h);
    if (h > T.sand) {
      const s = 0.7 + sh[i] * 0.42; // gentle shading — light range
      r = Math.min(255, r * s) | 0; g = Math.min(255, g * s) | 0; b = Math.min(255, b * s) | 0;
    }
    img.data[i * 4] = r; img.data[i * 4 + 1] = g; img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  // Paper grain texture — subtle warm grain
  const grain = makePerlin(world.seed + 5000);
  const grainCanvas = document.createElement('canvas'); grainCanvas.width = W; grainCanvas.height = H;
  const gCtx = grainCanvas.getContext('2d');
  const grainImg = gCtx.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const n = (grain(x * 0.15, y * 0.15) + 1) * 0.5;
      const v = (n - 0.5) * 20;
      grainImg.data[i] = 128 + v; grainImg.data[i + 1] = 128 + v; grainImg.data[i + 2] = 128 + v;
      grainImg.data[i + 3] = 12;
    }
  }
  gCtx.putImageData(grainImg, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  ctx.drawImage(grainCanvas, 0, 0);
  ctx.restore();

  return oc;
}

/* ══════════════════════════════════════════
   DRAW HELPERS — Botanical illustration
══════════════════════════════════════════ */

// Ink coastline — sepia ink outline where land meets water
function drawCoastline(ctx, ht) {
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const h = ht[y * W + x];
      if (h < T.sand && h > T.sea * 0.8) {
        let hasLand = false;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (ht[(y + dy) * W + (x + dx)] >= T.sand) hasLand = true;
          }
        }
        if (hasLand) {
          ctx.fillStyle = `rgba(80,55,30,${0.35 + (T.sand - h) * 4})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  }
}

// Delicate water hatching — fine ink lines
function drawWaterHatching(ctx, ht, seed) {
  const rng = xorshift(seed + 777);
  const spacing = 6;
  ctx.strokeStyle = 'rgba(100,130,155,0.12)';
  ctx.lineWidth = 0.4;

  for (let offset = -W; offset < W + H; offset += spacing) {
    ctx.beginPath();
    let started = false;
    const wobble = rng() * 2;
    for (let x = 0; x < W; x += 2) {
      const y = offset - x + Math.sin(x * 0.07 + wobble) * 1.8;
      if (y < 0 || y >= H) { started = false; continue; }
      const yi = Math.floor(y), xi = x;
      if (yi >= 0 && yi < H && xi >= 0 && xi < W) {
        if (ht[yi * W + xi] < T.sea) {
          if (!started) { ctx.moveTo(x, y); started = true; }
          else ctx.lineTo(x, y);
        } else { started = false; }
      }
    }
    ctx.stroke();
  }
}

// Subtle contour lines in sepia
function drawContours(ctx, ht) {
  const levels = [T.sand, T.low, T.mid, T.high];
  levels.forEach((level, li) => {
    const alpha = 0.06 + li * 0.015;
    for (let y = 1; y < H - 1; y += 2) {
      for (let x = 1; x < W - 1; x += 2) {
        const h = ht[y * W + x];
        if (Math.abs(h - level) < 0.012 && h > T.sand) {
          ctx.fillStyle = `rgba(90,65,35,${alpha})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  });
}

// Botanical-style trees — small delicate shapes
function drawTrees(ctx, ht, seed) {
  const rng = xorshift(seed + 42);
  for (let i = 0; i < 550; i++) {
    const x = (rng() * (W - 30) + 15) | 0, y = (rng() * (H - 30) + 15) | 0;
    const h = ht[y * W + x];
    if (h > T.low + 0.02 && h < T.high - 0.03) {
      const t = (h - T.low) / (T.high - T.low);
      const sz = 1.8 + rng() * 1.8;
      const alpha = 0.3 + t * 0.25;

      // Small round canopy
      ctx.beginPath();
      ctx.arc(x, y - sz, sz * 0.8, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(65,105,45,${alpha})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(45,75,28,${alpha * 0.5})`;
      ctx.lineWidth = 0.4;
      ctx.stroke();

      // Trunk
      ctx.beginPath();
      ctx.moveTo(x, y - sz * 0.3);
      ctx.lineTo(x, y + sz * 0.5);
      ctx.strokeStyle = `rgba(100,72,40,${alpha * 0.5})`;
      ctx.lineWidth = 0.5;
      ctx.stroke();
    }
  }
}

// Hand-drawn mountains with sepia ink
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
        const sz = 5 + t * 9;
        const mx = x + (rng() - 0.5) * 8;
        const my = y + (rng() - 0.5) * 6;
        const w1 = sz * (0.55 + rng() * 0.15);
        const w2 = sz * (0.55 + rng() * 0.15);

        // Mountain fill — light warm tone
        ctx.beginPath();
        ctx.moveTo(mx, my - sz);
        ctx.lineTo(mx + w1, my + sz * 0.45);
        ctx.lineTo(mx - w2, my + sz * 0.45);
        ctx.closePath();
        ctx.fillStyle = `rgba(185,170,145,${0.3 + t * 0.35})`;
        ctx.fill();

        // Ink outline — sepia
        ctx.strokeStyle = `rgba(90,65,35,${0.3 + t * 0.3})`;
        ctx.lineWidth = 0.7;
        ctx.stroke();

        // Hatching on left face
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(mx, my - sz); ctx.lineTo(mx + w1, my + sz * 0.45); ctx.lineTo(mx - w2, my + sz * 0.45);
        ctx.closePath(); ctx.clip();
        ctx.strokeStyle = `rgba(90,65,35,${0.08 + t * 0.08})`;
        ctx.lineWidth = 0.4;
        for (let ly = my - sz; ly < my + sz * 0.5; ly += 2.5) {
          ctx.beginPath(); ctx.moveTo(mx - w2, ly); ctx.lineTo(mx, ly - 2); ctx.stroke();
        }
        ctx.restore();

        // Snow cap — cream
        if (avg > T.snow - 0.04) {
          ctx.beginPath();
          ctx.moveTo(mx, my - sz);
          ctx.lineTo(mx + sz * 0.22, my - sz * 0.28);
          ctx.lineTo(mx - sz * 0.22, my - sz * 0.28);
          ctx.closePath();
          ctx.fillStyle = `rgba(245,238,225,${0.6 + t * 0.25})`;
          ctx.fill();
        }
      }
    }
  }
}

// Compass — warm botanical tones
export function drawCompass(ctx, x, y, r) {
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(245,238,225,0.92)'; ctx.fill();
  ctx.strokeStyle = 'rgba(140,110,70,0.4)'; ctx.lineWidth = 1; ctx.stroke();

  ctx.beginPath(); ctx.arc(0, 0, r - 2, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(140,110,70,0.2)'; ctx.lineWidth = 0.5; ctx.stroke();

  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8;
    const r0 = i % 4 === 0 ? r * 0.5 : i % 2 === 0 ? r * 0.6 : r * 0.7;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * (r - 2), Math.sin(a) * (r - 2));
    ctx.strokeStyle = `rgba(140,110,70,${i % 4 === 0 ? 0.45 : 0.15})`; ctx.lineWidth = i % 4 === 0 ? 0.8 : 0.4; ctx.stroke();
  }

  [['N', 0, '#b04040'], ['L', 90, 'rgba(120,90,55,0.6)'], ['S', 180, 'rgba(120,90,55,0.6)'], ['O', 270, 'rgba(120,90,55,0.6)']].forEach(([l, deg, col]) => {
    const a = (deg - 90) * Math.PI / 180;
    ctx.font = `bold ${deg === 0 ? 10 : 7.5}px Georgia,serif`; ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(l, Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6);
  });

  ctx.beginPath(); ctx.moveTo(0, -r * 0.32); ctx.lineTo(5, 2); ctx.lineTo(-5, 2); ctx.closePath();
  ctx.fillStyle = '#b04040'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, r * 0.32); ctx.lineTo(5, 2); ctx.lineTo(-5, 2); ctx.closePath();
  ctx.fillStyle = 'rgba(140,110,70,0.4)'; ctx.fill();
  ctx.restore();
}

/* ══════════════════════════════════════════
   DOODLE ICONS — field guide annotations
══════════════════════════════════════════ */
function drawLeafDoodle(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.beginPath(); ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(4, -6, 0, -12);
  ctx.quadraticCurveTo(-4, -6, 0, 0);
  ctx.fillStyle = 'rgba(74,140,92,0.5)'; ctx.fill();
  ctx.strokeStyle = 'rgba(45,90,40,0.4)'; ctx.lineWidth = 0.5; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -1); ctx.lineTo(0, -10); ctx.stroke();
  ctx.restore();
}

function drawPawDoodle(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(196,154,60,0.45)';
  ctx.beginPath(); ctx.ellipse(0, 0, 3, 2.5, 0, 0, Math.PI * 2); ctx.fill();
  [[-2.5, -3], [0, -4], [2.5, -3]].forEach(([tx, ty]) => {
    ctx.beginPath(); ctx.arc(tx, ty, 1.3, 0, Math.PI * 2); ctx.fill();
  });
  ctx.restore();
}

function drawSparkDoodle(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.strokeStyle = 'rgba(122,92,184,0.5)'; ctx.lineWidth = 0.7;
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 1.5, Math.sin(a) * 1.5);
    ctx.lineTo(Math.cos(a) * 5, Math.sin(a) * 5);
    ctx.stroke();
  }
  ctx.restore();
}

/* ══════════════════════════════════════════
   MAIN RENDER — light parchment background
══════════════════════════════════════════ */
export function render(canvas, terrain, world, tr, selectedCity, entryData) {
  if (!canvas || !terrain || !world) return;
  const ctx = canvas.getContext('2d'), cw = canvas.width, ch = canvas.height;
  const { x, y, scale } = tr;

  // Warm parchment background
  ctx.fillStyle = '#f4ede0'; ctx.fillRect(0, 0, cw, ch);
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);

  ctx.drawImage(terrain, 0, 0);
  drawWaterHatching(ctx, world.ht, world.seed);
  drawCoastline(ctx, world.ht);
  drawContours(ctx, world.ht);
  drawTrees(ctx, world.ht, world.seed);
  drawMountains(ctx, world.ht, world.seed);

  // Cities — hand-drawn annotation style
  world.cities.forEach(({ x: cx, y: cy, name, type }) => {
    const isSelected = selectedCity && selectedCity.name === name;
    const cap = type === 'capital', city = type === 'city';
    const r = cap ? 4.5 : city ? 3.2 : 2;
    const ed = entryData && entryData[name];

    // Explored stamp — dashed ring on documented cities
    if (ed && ed.documented) {
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(160,100,30,0.25)';
      ctx.setLineDash([2, 2]); ctx.lineWidth = 0.8; ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    if (isSelected) {
      ctx.beginPath(); ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(160,100,30,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, r + 10, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(160,100,30,0.18)'; ctx.lineWidth = 0.8; ctx.stroke();
    }

    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = cap ? '#c08830' : city ? '#8a7560' : '#a09080'; ctx.fill();
    ctx.strokeStyle = 'rgba(60,42,20,0.5)'; ctx.lineWidth = 0.7; ctx.stroke();

    // Tilted hand-written label
    const nameHash = hashName(name);
    const labelRng = xorshift(nameHash);
    const tilt = (labelRng() - 0.45) * 0.1;
    const fsSeed = labelRng();
    const fs = (cap ? 11 : city ? 9 : 7.5) + (fsSeed - 0.5) * 0.8;
    ctx.font = `${cap ? '600 italic' : '400'} ${fs}px Georgia,serif`;
    const lx2 = cx + r + 4, ly2 = cy + fs * 0.35;

    ctx.save(); ctx.translate(lx2, ly2); ctx.rotate(tilt);
    ctx.strokeStyle = 'rgba(244,237,224,0.8)'; ctx.lineWidth = 2.5; ctx.strokeText(name, 0, 0);
    ctx.fillStyle = isSelected ? '#6a4420' : (cap ? '#5a3818' : '#6a5a48');
    ctx.fillText(name, 0, 0);
    ctx.restore();

    // Doodle icons for field guide entries
    if (ed) {
      let doodleY = cy + r + 10;
      const doodleX = cx + 2;
      if (ed.hasFlora) { drawLeafDoodle(ctx, doodleX, doodleY, 0.7); doodleY += 10; }
      if (ed.hasFauna) { drawPawDoodle(ctx, doodleX, doodleY, 0.7); doodleY += 10; }
      if (ed.hasPhenomenon) { drawSparkDoodle(ctx, doodleX, doodleY, 0.7); }
    }
  });

  ctx.restore();

  // Soft edge vignette — very subtle
  const vig = ctx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.35, cw / 2, ch / 2, Math.max(cw, ch) * 0.78);
  vig.addColorStop(0, 'rgba(244,237,224,0)'); vig.addColorStop(1, 'rgba(220,210,190,0.5)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, cw, ch);

  drawCompass(ctx, cw - 58, 58, 32);

  ctx.font = '10px monospace'; ctx.fillStyle = 'rgba(140,110,70,0.35)';
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(`SEED: ${world.seed.toString(16).toUpperCase().padStart(6, '0')}`, 18, ch - 18);
}
