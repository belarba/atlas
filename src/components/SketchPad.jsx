import { useState, useRef, useEffect, useCallback } from 'react';

const COLORS = [
  '#3a2510', '#8a5a30', '#4a8c5c', '#c49a3c', '#7a5cb8', '#b04040',
];
const WIDTHS = [1, 3, 6];
const BG = '#faf8f0';

export default function SketchPad({ onSave, onCancel }) {
  const canvasRef = useRef(null);
  const isDrawing = useRef(false);
  const lastPoint = useRef(null);
  const [color, setColor] = useState(COLORS[0]);
  const [lineWidth, setLineWidth] = useState(3);
  const [isErasing, setIsErasing] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }, []);

  const getPoint = useCallback((e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (canvasRef.current.width / rect.width),
      y: (e.clientY - rect.top) * (canvasRef.current.height / rect.height),
    };
  }, []);

  const startDraw = useCallback((e) => {
    isDrawing.current = true;
    lastPoint.current = getPoint(e);
    const ctx = canvasRef.current.getContext('2d');
    const p = lastPoint.current;
    ctx.beginPath();
    ctx.arc(p.x, p.y, (isErasing ? lineWidth * 3 : lineWidth) / 2, 0, Math.PI * 2);
    ctx.fillStyle = isErasing ? BG : color;
    ctx.fill();
  }, [getPoint, color, lineWidth, isErasing]);

  const draw = useCallback((e) => {
    if (!isDrawing.current) return;
    const ctx = canvasRef.current.getContext('2d');
    const point = getPoint(e);
    ctx.beginPath();
    ctx.moveTo(lastPoint.current.x, lastPoint.current.y);
    ctx.lineTo(point.x, point.y);
    ctx.strokeStyle = isErasing ? BG : color;
    ctx.lineWidth = isErasing ? lineWidth * 3 : lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    lastPoint.current = point;
  }, [getPoint, color, lineWidth, isErasing]);

  const stopDraw = useCallback(() => {
    isDrawing.current = false;
    lastPoint.current = null;
  }, []);

  const clearCanvas = useCallback(() => {
    const ctx = canvasRef.current.getContext('2d');
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, canvasRef.current.width, canvasRef.current.height);
  }, []);

  const handleSave = useCallback(() => {
    onSave(canvasRef.current.toDataURL('image/jpeg', 0.85));
  }, [onSave]);

  return (
    <div style={{ marginBottom: '12px' }}>
      <canvas
        ref={canvasRef}
        width={600}
        height={400}
        style={{
          width: '100%', aspectRatio: '3/2', display: 'block',
          borderRadius: '6px', border: '1px solid rgba(160,130,80,0.2)',
          cursor: isErasing ? 'cell' : 'crosshair',
        }}
        onMouseDown={startDraw}
        onMouseMove={draw}
        onMouseUp={stopDraw}
        onMouseLeave={stopDraw}
      />

      {/* Toolbar */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap',
        padding: '10px 0 6px', borderBottom: '1px solid rgba(160,130,80,0.1)',
      }}>
        {/* Colors */}
        <div style={{ display: 'flex', gap: '4px' }}>
          {COLORS.map(c => (
            <button
              key={c}
              onClick={() => { setColor(c); setIsErasing(false); }}
              style={{
                width: '18px', height: '18px', borderRadius: '50%', border: 'none', cursor: 'pointer',
                background: c, outline: !isErasing && color === c ? '2px solid rgba(160,130,80,0.5)' : 'none',
                outlineOffset: '2px',
              }}
            />
          ))}
        </div>

        <div style={{ width: '1px', height: '16px', background: 'rgba(160,130,80,0.15)' }} />

        {/* Widths */}
        <div style={{ display: 'flex', gap: '5px', alignItems: 'center' }}>
          {WIDTHS.map(w => (
            <button
              key={w}
              onClick={() => setLineWidth(w)}
              style={{
                width: `${10 + w * 3}px`, height: `${10 + w * 3}px`,
                borderRadius: '50%', border: 'none', cursor: 'pointer', padding: 0,
                background: !isErasing && lineWidth === w ? 'rgba(160,130,80,0.4)' : 'rgba(160,130,80,0.15)',
              }}
            />
          ))}
        </div>

        <div style={{ width: '1px', height: '16px', background: 'rgba(160,130,80,0.15)' }} />

        {/* Eraser */}
        <button
          onClick={() => setIsErasing(!isErasing)}
          style={{
            padding: '3px 8px', borderRadius: '4px', fontSize: '10px', cursor: 'pointer',
            background: isErasing ? 'rgba(160,130,80,0.15)' : 'transparent',
            border: '1px solid rgba(160,130,80,0.2)', color: 'rgba(100,75,45,0.5)',
          }}
        >
          borracha
        </button>

        {/* Clear */}
        <button
          onClick={clearCanvas}
          style={{
            padding: '3px 8px', borderRadius: '4px', fontSize: '10px', cursor: 'pointer',
            background: 'transparent', border: '1px solid rgba(180,80,60,0.2)', color: 'rgba(180,80,60,0.4)',
          }}
        >
          limpar
        </button>
      </div>

      {/* Actions */}
      <div style={{ display: 'flex', gap: '8px', paddingTop: '10px' }}>
        <button
          onClick={onCancel}
          style={{
            flex: 1, padding: '8px', borderRadius: '5px', fontSize: '11px', cursor: 'pointer',
            background: 'transparent', border: '1px solid rgba(160,130,80,0.2)',
            color: 'rgba(100,75,45,0.5)', fontFamily: 'Georgia, serif', fontStyle: 'italic',
          }}
        >
          pensando melhor, nao
        </button>
        <button
          onClick={handleSave}
          style={{
            flex: 1, padding: '8px', borderRadius: '5px', fontSize: '11px', cursor: 'pointer',
            background: 'rgba(74,140,92,0.1)', border: '1px solid rgba(74,140,92,0.3)',
            color: 'rgba(50,100,60,0.7)', fontFamily: 'Georgia, serif', fontStyle: 'italic',
          }}
        >
          guardar esboço
        </button>
      </div>
    </div>
  );
}
