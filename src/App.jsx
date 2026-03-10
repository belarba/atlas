import { useState, useEffect, useRef } from "react";

/* ══════════════════════════════════════════
   NOISE ENGINE — Perlin + fBm + Domain Warp
══════════════════════════════════════════ */
const lerp = (a, b, t) => a + (b - a) * t;
const fade = t => t * t * t * (t * (t * 6 - 15) + 10);

function xorshift(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
}

function makePerlin(seed) {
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

function fbm(n, x, y, oct = 7) {
  let v = 0, a = 0.5, f = 1, nm = 0;
  for (let i = 0; i < oct; i++) { v += n(x * f, y * f) * a; nm += a; a *= 0.5; f *= 2.01; }
  return (v / nm + 1) * 0.5;
}

/* ══════════════════════════════════════════
   WORLD GENERATION
══════════════════════════════════════════ */
const W = 420, H = 420;
const T = { sea: 0.355, sand: 0.405, low: 0.515, mid: 0.625, high: 0.725, rock: 0.825, snow: 0.895 };

const biome = h => {
  if (h < 0.12) return [6, 13, 28];
  if (h < T.sea) return [9, 26, 50];
  if (h < T.sand - 0.025) return [13, 40, 70];
  if (h < T.sand) return [152, 128, 80];
  if (h < T.low) return [28, 54, 18];
  if (h < T.mid) return [36, 64, 24];
  if (h < T.high) return [50, 70, 36];
  if (h < T.rock) return [85, 82, 70];
  if (h < T.snow) return [135, 130, 120];
  return [210, 207, 202];
};

const SYL_A = ['Val', 'Mor', 'Eth', 'Kar', 'Sel', 'Wyn', 'Tor', 'Ash', 'Bel', 'Eld', 'Fal', 'Gal', 'Har', 'Ith', 'Nir', 'Ost'];
const SYL_B = ['dris', 'mor', 'eth', 'wyn', 'tor', 'bel', 'rath', 'eld', 'fal', 'gal', 'ith', 'nir', 'ost', 'sel', 'kar', 'ash'];
const mkN = rng => SYL_A[SYL_A.length * rng() | 0] + SYL_B[SYL_B.length * rng() | 0];

function genWorld(seed) {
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

/* ══════════════════════════════════════════
   TERRAIN CANVAS (pre-rendered offscreen)
══════════════════════════════════════════ */
function buildTerrain(world) {
  const oc = document.createElement('canvas'); oc.width = W; oc.height = H;
  const ctx = oc.getContext('2d'), img = ctx.createImageData(W, H);
  const { ht, sh } = world;
  for (let i = 0; i < W * H; i++) {
    const h = ht[i]; let [r, g, b] = biome(h);
    if (h > T.sand) { const s = 0.42 + sh[i] * 0.9; r = Math.min(255, r * s) | 0; g = Math.min(255, g * s) | 0; b = Math.min(255, b * s) | 0; }
    img.data[i * 4] = r; img.data[i * 4 + 1] = g; img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  // Subtle coast glow
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.06;
  ctx.filter = 'blur(3px)';
  ctx.drawImage(oc, 0, 0);
  ctx.restore();
  return oc;
}

/* ══════════════════════════════════════════
   DRAW HELPERS
══════════════════════════════════════════ */
function drawMountains(ctx, ht) {
  const sp = 20;
  for (let y = sp; y < H - sp; y += sp) {
    for (let x = sp; x < W - sp; x += sp) {
      let s = 0, c = 0;
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { s += ht[(y + dy) * W + (x + dx)]; c++; }
      const avg = s / c;
      if (avg > T.high - 0.015 && avg < T.snow + 0.02) {
        const t = Math.max(0, (avg - T.high) / (T.snow - T.high));
        const sz = 4.5 + t * 8;
        const mx = x + ((Math.sin(x * 17.3 + y * 7.1) * 5) | 0);
        const my = y + ((Math.cos(x * 11.7 + y * 13.5) * 5) | 0);
        ctx.beginPath(); ctx.moveTo(mx, my - sz); ctx.lineTo(mx + sz * 0.65, my + sz * 0.5); ctx.lineTo(mx - sz * 0.65, my + sz * 0.5); ctx.closePath();
        ctx.fillStyle = `rgba(182,175,160,${0.32 + t * 0.32})`; ctx.fill();
        ctx.strokeStyle = `rgba(218,212,200,${0.38 + t * 0.28})`; ctx.lineWidth = 0.7; ctx.stroke();
        if (avg > T.snow - 0.035) {
          ctx.beginPath(); ctx.moveTo(mx, my - sz); ctx.lineTo(mx + sz * 0.28, my - sz * 0.22); ctx.lineTo(mx - sz * 0.28, my - sz * 0.22); ctx.closePath();
          ctx.fillStyle = 'rgba(228,225,220,0.75)'; ctx.fill();
        }
      }
    }
  }
}

function drawForestDots(ctx, ht) {
  const rng2 = xorshift(42);
  for (let i = 0; i < 800; i++) {
    const x = (rng2() * (W - 20) + 10) | 0, y = (rng2() * (H - 20) + 10) | 0;
    const h = ht[y * W + x];
    if (h > T.low && h < T.high) {
      ctx.beginPath(); ctx.arc(x, y, 1.2, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(28,58,18,${0.5 + (h - T.low) / (T.high - T.low) * 0.3})`; ctx.fill();
    }
  }
}

function drawCompass(ctx, x, y, r) {
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(4,9,20,0.82)'; ctx.fill();
  ctx.strokeStyle = 'rgba(45,85,145,0.38)'; ctx.lineWidth = 1.2; ctx.stroke();
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8;
    const r0 = i % 4 === 0 ? r * 0.5 : i % 2 === 0 ? r * 0.6 : r * 0.7;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * (r - 2), Math.sin(a) * (r - 2));
    ctx.strokeStyle = `rgba(90,140,195,${i % 4 === 0 ? 0.5 : 0.2})`; ctx.lineWidth = i % 4 === 0 ? 1 : 0.5; ctx.stroke();
  }
  [['N', 0, '#e06868'], ['L', 90, 'rgba(110,148,192,0.7)'], ['S', 180, 'rgba(110,148,192,0.7)'], ['O', 270, 'rgba(110,148,192,0.7)']].forEach(([l, deg, col]) => {
    const a = (deg - 90) * Math.PI / 180;
    ctx.font = `bold ${deg === 0 ? 10 : 8}px Georgia,serif`; ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(l, Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6);
  });
  ctx.beginPath(); ctx.moveTo(0, -r * 0.32); ctx.lineTo(6, 3); ctx.lineTo(-6, 3); ctx.closePath(); ctx.fillStyle = '#dd5050'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, r * 0.32); ctx.lineTo(6, 3); ctx.lineTo(-6, 3); ctx.closePath(); ctx.fillStyle = 'rgba(165,180,198,0.5)'; ctx.fill();
  ctx.restore();
}

/* ══════════════════════════════════════════
   MAIN RENDER FUNCTION
══════════════════════════════════════════ */
function render(canvas, terrain, world, tr) {
  if (!canvas || !terrain || !world) return;
  const ctx = canvas.getContext('2d'), cw = canvas.width, ch = canvas.height;
  const { x, y, scale } = tr;

  ctx.fillStyle = '#040c19'; ctx.fillRect(0, 0, cw, ch);
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);

  ctx.drawImage(terrain, 0, 0);
  drawForestDots(ctx, world.ht);
  drawMountains(ctx, world.ht);

  // Cities
  world.cities.forEach(({ x: cx, y: cy, name, type }) => {
    const cap = type === 'capital', city = type === 'city';
    const r = cap ? 5.5 : city ? 3.8 : 2.5;
    const gc = cap ? [255, 208, 75] : [115, 178, 255];
    const grd = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 5.5);
    grd.addColorStop(0, `rgba(${gc},0.38)`); grd.addColorStop(1, `rgba(${gc},0)`);
    ctx.beginPath(); ctx.arc(cx, cy, r * 5.5, 0, Math.PI * 2); ctx.fillStyle = grd; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = cap ? '#ffd060' : city ? '#daeeff' : '#aacce8'; ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.65)'; ctx.lineWidth = 1.2; ctx.stroke();
    const fs = cap ? 11.5 : city ? 9.5 : 7.8;
    ctx.font = `${cap ? '600' : '400'} ${fs}px Georgia,serif`;
    const lx2 = cx + r + 4.5, ly2 = cy + fs * 0.38;
    ctx.strokeStyle = 'rgba(3,7,16,0.96)'; ctx.lineWidth = 3.5; ctx.strokeText(name, lx2, ly2);
    ctx.fillStyle = cap ? '#ffe87a' : '#c5dff5'; ctx.fillText(name, lx2, ly2);
  });

  ctx.restore();

  // Vignette
  const vig = ctx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.22, cw / 2, ch / 2, Math.max(cw, ch) * 0.88);
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.7)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, cw, ch);

  drawCompass(ctx, cw - 58, 58, 32);

  ctx.font = '10px monospace'; ctx.fillStyle = 'rgba(75,115,158,0.45)';
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(`SEED: ${world.seed.toString(16).toUpperCase().padStart(6, '0')}`, 18, ch - 18);
}

/* ══════════════════════════════════════════
   COMPONENT
══════════════════════════════════════════ */
export default function Atlas() {
  const canvasRef = useRef(null), terrainRef = useRef(null), worldRef = useRef(null);
  const trRef = useRef({ x: 0, y: 0, scale: 1 }), dragRef = useRef(null), rafRef = useRef(null);
  const [wname, setWname] = useState(''), [loading, setLoading] = useState(false), [ready, setReady] = useState(false);

  const redraw = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => render(canvasRef.current, terrainRef.current, worldRef.current, trRef.current));
  };

  const resetView = () => {
    const c = canvasRef.current; if (!c) return;
    const s = Math.min(c.offsetWidth / W, c.offsetHeight / H) * 0.88;
    trRef.current = { x: (c.offsetWidth - W * s) / 2, y: (c.offsetHeight - H * s) / 2, scale: s };
  };

  const loadWorld = (seed) => {
    setLoading(true);
    setTimeout(() => {
      const w = genWorld(seed);
      worldRef.current = w; terrainRef.current = buildTerrain(w);
      setWname(w.name); resetView(); redraw(); setLoading(false); setReady(true);
    }, 60);
  };

  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const init = () => { canvas.width = canvas.offsetWidth; canvas.height = canvas.offsetHeight; };
    init();
    const ro = new ResizeObserver(() => { init(); resetView(); redraw(); }); ro.observe(canvas);
    loadWorld(12345);
    const wheel = e => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect(), mx = e.clientX - rect.left, my = e.clientY - rect.top;
      const t = trRef.current, ns = Math.max(0.25, Math.min(12, t.scale * (e.deltaY < 0 ? 1.13 : 0.9)));
      trRef.current = { x: mx - (mx - t.x) * (ns / t.scale), y: my - (my - t.y) * (ns / t.scale), scale: ns }; redraw();
    };
    canvas.addEventListener('wheel', wheel, { passive: false });
    return () => { ro.disconnect(); canvas.removeEventListener('wheel', wheel); };
  }, []);

  const zoom = d => {
    const c = canvasRef.current, cx = c.offsetWidth / 2, cy = c.offsetHeight / 2, t = trRef.current;
    const ns = Math.max(0.25, Math.min(12, t.scale * (d > 0 ? 1.28 : 0.78)));
    trRef.current = { x: cx - (cx - t.x) * (ns / t.scale), y: cy - (cy - t.y) * (ns / t.scale), scale: ns }; redraw();
  };

  const LEGEND = [
    { c: '#091A32', l: 'Oceano Prof.' }, { c: '#0D2846', l: 'Oceano' }, { c: '#1C3812', l: 'Planície' },
    { c: '#324E20', l: 'Floresta' }, { c: '#465231', l: 'Highland' }, { c: '#555148', l: 'Montanha' }, { c: '#D2CFCA', l: 'Neve' }
  ];

  return (
    <div style={{ width: '100vw', height: '100vh', background: '#040c19', position: 'relative', overflow: 'hidden', fontFamily: 'Georgia, serif' }}>

      {/* Top gradient bar */}
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10, pointerEvents: 'none',
        padding: '22px 26px 72px',
        background: 'linear-gradient(to bottom, rgba(3,10,22,0.95) 0%, transparent 100%)',
        display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between'
      }}>
        <div>
          <div style={{ fontSize: '9.5px', letterSpacing: '4px', textTransform: 'uppercase', color: 'rgba(70,120,185,0.72)', marginBottom: '7px' }}>
            ◆ Atlas dos Locais que Não Existem
          </div>
          <div style={{ fontSize: '28px', color: '#b5d2ed', fontStyle: 'italic', letterSpacing: '0.5px', textShadow: '0 2px 24px rgba(50,110,200,0.45)', minHeight: '36px' }}>
            {loading ? <span style={{ fontSize: '18px', color: 'rgba(100,148,200,0.6)' }}>Gerando mundo...</span> : wname}
          </div>
        </div>
        <button
          onClick={() => loadWorld(Math.floor(Math.random() * 0xFFFFFF))}
          style={{
            pointerEvents: 'all', padding: '11px 22px',
            background: 'rgba(12,30,62,0.88)', border: '1px solid rgba(55,105,175,0.48)',
            borderRadius: '8px', color: '#72aedd', cursor: 'pointer', fontSize: '11.5px',
            letterSpacing: '1.8px', textTransform: 'uppercase', backdropFilter: 'blur(14px)',
            boxShadow: '0 4px 22px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.04)',
            transition: 'border-color 0.2s, box-shadow 0.2s'
          }}
          onMouseEnter={e => { e.target.style.borderColor = 'rgba(95,155,235,0.7)'; e.target.style.boxShadow = '0 4px 28px rgba(0,0,0,0.5), 0 0 20px rgba(60,110,200,0.2)'; }}
          onMouseLeave={e => { e.target.style.borderColor = 'rgba(55,105,175,0.48)'; e.target.style.boxShadow = '0 4px 22px rgba(0,0,0,0.45)'; }}
        >
          {loading ? '⟳  Gerando...' : '✦  Novo Mundo'}
        </button>
      </div>

      {/* Map canvas */}
      <canvas
        ref={canvasRef}
        style={{ width: '100%', height: '100%', display: 'block', cursor: 'grab' }}
        onMouseDown={e => { dragRef.current = { sx: e.clientX, sy: e.clientY, tx: trRef.current.x, ty: trRef.current.y }; }}
        onMouseMove={e => {
          if (!dragRef.current) return;
          trRef.current = { ...trRef.current, x: dragRef.current.tx + (e.clientX - dragRef.current.sx), y: dragRef.current.ty + (e.clientY - dragRef.current.sy) }; redraw();
        }}
        onMouseUp={() => dragRef.current = null}
        onMouseLeave={() => dragRef.current = null}
      />

      {/* Zoom controls */}
      <div style={{ position: 'absolute', right: '22px', bottom: '72px', zIndex: 10, display: 'flex', flexDirection: 'column', gap: '5px' }}>
        {[['+', 1], ['−', -1]].map(([l, d]) => (
          <button key={d} onClick={() => zoom(d)} style={{
            width: '38px', height: '38px', background: 'rgba(7,16,30,0.88)',
            border: '1px solid rgba(45,85,140,0.42)', borderRadius: '8px', color: '#628db8',
            fontSize: '20px', lineHeight: '1', cursor: 'pointer', backdropFilter: 'blur(12px)',
            boxShadow: '0 2px 12px rgba(0,0,0,0.35)', transition: 'border-color 0.15s'
          }}
            onMouseEnter={e => e.target.style.borderColor = 'rgba(80,135,210,0.65)'}
            onMouseLeave={e => e.target.style.borderColor = 'rgba(45,85,140,0.42)'}
          >{l}</button>
        ))}
      </div>

      {/* Legend */}
      <div style={{
        position: 'absolute', left: '18px', bottom: '18px', zIndex: 10,
        display: 'flex', flexWrap: 'wrap', gap: '7px 13px', alignItems: 'center',
        background: 'rgba(4,9,20,0.84)', padding: '9px 15px', borderRadius: '9px',
        border: '1px solid rgba(28,56,98,0.38)', backdropFilter: 'blur(14px)',
        boxShadow: '0 4px 20px rgba(0,0,0,0.4)'
      }}>
        {LEGEND.map(({ c, l }) => (
          <div key={l} style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
            <div style={{ width: '10px', height: '10px', borderRadius: '2px', background: c, border: '1px solid rgba(255,255,255,0.08)', flexShrink: 0 }} />
            <span style={{ color: 'rgba(105,142,182,0.65)', fontSize: '10px' }}>{l}</span>
          </div>
        ))}
      </div>

      {/* Hint */}
      <div style={{ position: 'absolute', right: '22px', bottom: '20px', zIndex: 10, color: 'rgba(65,105,148,0.42)', fontSize: '10px', fontFamily: 'monospace' }}>
        scroll → zoom · arrastar → mover
      </div>

      {/* Loading overlay */}
      {!ready && (
        <div style={{
          position: 'absolute', inset: 0, zIndex: 20, display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: '#040c19', flexDirection: 'column', gap: '18px'
        }}>
          <div style={{ fontSize: '11px', letterSpacing: '5px', textTransform: 'uppercase', color: 'rgba(70,120,185,0.6)', animation: 'pulse 1.5s infinite' }}>
            ◆ Gerando Mundo ◆
          </div>
          <style>{`@keyframes pulse{0%,100%{opacity:.4}50%{opacity:1}}`}</style>
        </div>
      )}
    </div>
  );
}