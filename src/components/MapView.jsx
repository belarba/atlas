import { useState, useEffect, useRef, useCallback } from 'react';
import { W, H, genWorld } from '../engine/worldgen.js';
import { buildTerrain, render } from '../engine/renderer.js';

function hitTestCity(screenX, screenY, transform, cities) {
  const gx = (screenX - transform.x) / transform.scale;
  const gy = (screenY - transform.y) / transform.scale;
  const hitRadius = Math.max(8, 20 / transform.scale);
  let closest = null, minDist = Infinity;
  for (const city of cities) {
    const d = Math.hypot(gx - city.x, gy - city.y);
    if (d < hitRadius && d < minDist) { closest = city; minDist = d; }
  }
  return closest;
}

const LEGEND = [
  { c: '#8eb2c3', l: 'Oceano' }, { c: '#b6d4dc', l: 'Costa' }, { c: '#a8c378', l: 'Planicie' },
  { c: '#80ac52', l: 'Floresta' }, { c: '#9eaa6c', l: 'Highland' }, { c: '#b2a58e', l: 'Montanha' }, { c: '#ebe4d7', l: 'Neve' }
];

export default function MapView({ onCitySelect, onWorldChange, selectedCity, panelOpen, store }) {
  const canvasRef = useRef(null), terrainRef = useRef(null), worldRef = useRef(null);
  const trRef = useRef({ x: 0, y: 0, scale: 1 }), dragRef = useRef(null), rafRef = useRef(null);
  const mouseDownPos = useRef(null);
  const [wname, setWname] = useState(''), [loading, setLoading] = useState(false), [ready, setReady] = useState(false);
  const [hoveredCity, setHoveredCity] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

  const redraw = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      const w = worldRef.current;
      let entryData = null;
      if (w && store) {
        entryData = {};
        for (const city of w.cities) {
          const e = store.getEntry(w.seed, city.name);
          if (e) {
            entryData[city.name] = {
              hasFlora: e.fieldGuide.items.some(i => i.kind === 'flora'),
              hasFauna: e.fieldGuide.items.some(i => i.kind === 'fauna'),
              hasPhenomenon: e.fieldGuide.items.some(i => i.kind === 'phenomenon'),
              documented: !!(e.dossier.etymology || e.dossier.notes || e.fieldGuide.items.length > 0),
            };
          }
        }
      }
      render(canvasRef.current, terrainRef.current, w, trRef.current, selectedCity, entryData);
    });
  }, [selectedCity, store]);

  const resetView = useCallback(() => {
    const c = canvasRef.current; if (!c) return;
    const s = Math.min(c.offsetWidth / W, c.offsetHeight / H) * 0.88;
    trRef.current = { x: (c.offsetWidth - W * s) / 2, y: (c.offsetHeight - H * s) / 2, scale: s };
  }, []);

  const loadWorld = useCallback((seed) => {
    setLoading(true);
    setTimeout(() => {
      const w = genWorld(seed);
      worldRef.current = w; terrainRef.current = buildTerrain(w);
      setWname(w.name); resetView(); redraw(); setLoading(false); setReady(true);
      onWorldChange?.(w);
    }, 60);
  }, [resetView, redraw, onWorldChange]);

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

  useEffect(() => { redraw(); }, [selectedCity, redraw, store?.version]);

  const zoom = d => {
    const c = canvasRef.current, cx = c.offsetWidth / 2, cy = c.offsetHeight / 2, t = trRef.current;
    const ns = Math.max(0.25, Math.min(12, t.scale * (d > 0 ? 1.28 : 0.78)));
    trRef.current = { x: cx - (cx - t.x) * (ns / t.scale), y: cy - (cy - t.y) * (ns / t.scale), scale: ns }; redraw();
  };

  const handleMouseDown = (e) => {
    mouseDownPos.current = { x: e.clientX, y: e.clientY };
    dragRef.current = { sx: e.clientX, sy: e.clientY, tx: trRef.current.x, ty: trRef.current.y };
  };

  const handleMouseMove = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left, my = e.clientY - rect.top;

    if (dragRef.current) {
      trRef.current = { ...trRef.current, x: dragRef.current.tx + (e.clientX - dragRef.current.sx), y: dragRef.current.ty + (e.clientY - dragRef.current.sy) }; redraw();
      return;
    }

    if (worldRef.current) {
      const hit = hitTestCity(mx, my, trRef.current, worldRef.current.cities);
      setHoveredCity(hit);
      if (hit) setTooltipPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
      canvas.style.cursor = hit ? 'pointer' : 'grab';
    }
  };

  const handleMouseUp = (e) => {
    if (mouseDownPos.current && worldRef.current) {
      const dx = e.clientX - mouseDownPos.current.x;
      const dy = e.clientY - mouseDownPos.current.y;
      if (Math.hypot(dx, dy) < 5) {
        const rect = canvasRef.current.getBoundingClientRect();
        const mx = e.clientX - rect.left, my = e.clientY - rect.top;
        const hit = hitTestCity(mx, my, trRef.current, worldRef.current.cities);
        if (hit) onCitySelect?.(hit);
      }
    }
    dragRef.current = null;
    mouseDownPos.current = null;
  };

  return (
    <div style={{
      width: panelOpen ? '58%' : '100%', height: '100%',
      position: 'relative', overflow: 'hidden',
      transition: 'width 0.3s ease',
      fontFamily: 'Georgia, serif',
    }}>
      {/* Top bar — warm parchment gradient */}
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10, pointerEvents: 'none',
        padding: '22px 26px 72px',
        background: 'linear-gradient(to bottom, rgba(244,237,224,0.95) 0%, rgba(244,237,224,0) 100%)',
        display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between'
      }}>
        <div>
          <div style={{ fontSize: '9.5px', letterSpacing: '4px', textTransform: 'uppercase', color: 'rgba(140,110,70,0.6)', marginBottom: '7px' }}>
            ◆ Atlas dos Locais que (Provavelmente) Nao Existem
          </div>
          <div style={{ fontSize: '28px', color: '#5a3818', fontStyle: 'italic', letterSpacing: '0.5px', minHeight: '36px' }}>
            {loading ? <span style={{ fontSize: '18px', color: 'rgba(140,110,70,0.5)' }}>A preparar a expedicao...</span> : wname}
          </div>
        </div>
        <button
          onClick={() => {
            onCitySelect?.(null);
            loadWorld(Math.floor(Math.random() * 0xFFFFFF));
          }}
          style={{
            pointerEvents: 'all', padding: '11px 22px',
            background: 'rgba(244,237,224,0.9)', border: '1px solid rgba(160,130,80,0.35)',
            borderRadius: '8px', color: '#7a5a30', cursor: 'pointer', fontSize: '11.5px',
            letterSpacing: '1.8px', textTransform: 'uppercase',
            boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
            transition: 'border-color 0.2s, box-shadow 0.2s'
          }}
          onMouseEnter={e => { e.target.style.borderColor = 'rgba(160,130,80,0.6)'; e.target.style.boxShadow = '0 2px 16px rgba(0,0,0,0.12)'; }}
          onMouseLeave={e => { e.target.style.borderColor = 'rgba(160,130,80,0.35)'; e.target.style.boxShadow = '0 2px 12px rgba(0,0,0,0.08)'; }}
        >
          {loading ? '⟳  Preparando...' : '✦  Outra Expedicao'}
        </button>
      </div>

      {/* Map canvas */}
      <canvas
        ref={canvasRef}
        style={{ width: '100%', height: '100%', display: 'block', cursor: 'grab' }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => { dragRef.current = null; mouseDownPos.current = null; setHoveredCity(null); }}
      />

      {/* City tooltip — warm style */}
      {hoveredCity && !dragRef.current && (
        <div style={{
          position: 'absolute',
          left: tooltipPos.x + 14, top: tooltipPos.y - 8,
          background: 'rgba(250,244,232,0.95)', padding: '5px 10px',
          borderRadius: '5px', border: '1px solid rgba(160,130,80,0.3)',
          pointerEvents: 'none', zIndex: 15,
          boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
        }}>
          <span style={{ color: '#5a3818', fontSize: '11px', fontFamily: 'Georgia, serif' }}>
            {hoveredCity.name}
          </span>
          <span style={{ color: 'rgba(140,110,70,0.45)', fontSize: '9px', marginLeft: '6px' }}>
            investigar
          </span>
        </div>
      )}

      {/* Zoom controls — warm */}
      <div style={{ position: 'absolute', right: '22px', bottom: '72px', zIndex: 10, display: 'flex', flexDirection: 'column', gap: '5px' }}>
        {[['+', 1], ['\u2212', -1]].map(([l, d]) => (
          <button key={d} onClick={() => zoom(d)} style={{
            width: '38px', height: '38px', background: 'rgba(250,244,232,0.9)',
            border: '1px solid rgba(160,130,80,0.3)', borderRadius: '8px', color: '#7a5a30',
            fontSize: '20px', lineHeight: '1', cursor: 'pointer',
            boxShadow: '0 2px 8px rgba(0,0,0,0.08)', transition: 'border-color 0.15s'
          }}
            onMouseEnter={e => e.target.style.borderColor = 'rgba(160,130,80,0.55)'}
            onMouseLeave={e => e.target.style.borderColor = 'rgba(160,130,80,0.3)'}
          >{l}</button>
        ))}
      </div>

      {/* Legend — warm */}
      <div style={{
        position: 'absolute', left: '18px', bottom: '18px', zIndex: 10,
        display: 'flex', flexWrap: 'wrap', gap: '7px 13px', alignItems: 'center',
        background: 'rgba(250,244,232,0.9)', padding: '9px 15px', borderRadius: '9px',
        border: '1px solid rgba(160,130,80,0.25)',
        boxShadow: '0 2px 12px rgba(0,0,0,0.08)'
      }}>
        {LEGEND.map(({ c, l }) => (
          <div key={l} style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
            <div style={{ width: '10px', height: '10px', borderRadius: '2px', background: c, border: '1px solid rgba(0,0,0,0.08)', flexShrink: 0 }} />
            <span style={{ color: 'rgba(100,75,45,0.6)', fontSize: '10px' }}>{l}</span>
          </div>
        ))}
      </div>

      {/* Hint */}
      <div style={{ position: 'absolute', right: '22px', bottom: '20px', zIndex: 10, color: 'rgba(140,110,70,0.35)', fontSize: '10px', fontFamily: 'monospace' }}>
        scroll → aproximar · arrastar → navegar · clique → investigar
      </div>

      {/* Loading overlay — warm */}
      {!ready && (
        <div style={{
          position: 'absolute', inset: 0, zIndex: 20, display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: '#f4ede0', flexDirection: 'column', gap: '18px'
        }}>
          <div style={{ fontSize: '11px', letterSpacing: '5px', textTransform: 'uppercase', color: 'rgba(140,110,70,0.5)', animation: 'pulse 1.5s infinite' }}>
            ◆ O explorador prepara o mapa ◆
          </div>
          <style>{`@keyframes pulse{0%,100%{opacity:.4}50%{opacity:1}}`}</style>
        </div>
      )}
    </div>
  );
}
