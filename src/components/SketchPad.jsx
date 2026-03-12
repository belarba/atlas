import { useState, useRef, useEffect, useCallback } from 'react';

const COLORS = [
  '#222222', '#CC3333', '#2EA84A', '#FFB830', '#4466AA', '#E850E8',
];
const WIDTHS = [1, 3, 6];
const BG = '#FFFFFF';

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
          borderRadius: '10px', border: '3px solid #222',
          cursor: isErasing ? 'cell' : 'crosshair',
          boxShadow: '3px 3px 0 rgba(0,0,0,0.1)',
        }}
        onMouseDown={startDraw}
        onMouseMove={draw}
        onMouseUp={stopDraw}
        onMouseLeave={stopDraw}
      />

      {/* Toolbar */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap',
        padding: '10px 0 6px', borderBottom: '2px solid #EEE',
      }}>
        {/* Colors */}
        <div style={{ display: 'flex', gap: '5px' }}>
          {COLORS.map(c => (
            <button
              key={c}
              onClick={() => { setColor(c); setIsErasing(false); }}
              style={{
                width: '22px', height: '22px', borderRadius: '50%',
                border: !isErasing && color === c ? '3px solid #222' : '2px solid #CCC',
                cursor: 'pointer', background: c, padding: 0,
                boxShadow: !isErasing && color === c ? '0 0 0 2px #FFE44D' : 'none',
              }}
            />
          ))}
        </div>

        <div style={{ width: '2px', height: '18px', background: '#DDD' }} />

        {/* Widths */}
        <div style={{ display: 'flex', gap: '5px', alignItems: 'center' }}>
          {WIDTHS.map(w => (
            <button
              key={w}
              onClick={() => setLineWidth(w)}
              style={{
                width: `${12 + w * 3}px`, height: `${12 + w * 3}px`,
                borderRadius: '50%', border: '2px solid #222', cursor: 'pointer', padding: 0,
                background: !isErasing && lineWidth === w ? '#FFE44D' : '#F5F5F5',
              }}
            />
          ))}
        </div>

        <div style={{ width: '2px', height: '18px', background: '#DDD' }} />

        {/* Eraser */}
        <button
          onClick={() => setIsErasing(!isErasing)}
          style={{
            padding: '4px 10px', borderRadius: '6px', fontSize: '10px', fontWeight: 'bold', cursor: 'pointer',
            background: isErasing ? '#FFE44D' : '#FFF',
            border: `2px solid ${isErasing ? '#E0C030' : '#DDD'}`,
            color: isErasing ? '#8B6800' : '#888',
            fontFamily: "'Comic Sans MS', cursive",
          }}
        >
          borracha
        </button>

        {/* Clear */}
        <button
          onClick={clearCanvas}
          style={{
            padding: '4px 10px', borderRadius: '6px', fontSize: '10px', fontWeight: 'bold', cursor: 'pointer',
            background: '#FFF', border: '2px solid #FF8888', color: '#CC3333',
            fontFamily: "'Comic Sans MS', cursive",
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
            flex: 1, padding: '9px', borderRadius: '8px', fontSize: '11px', fontWeight: 'bold', cursor: 'pointer',
            background: '#F5F5F5', border: '2px solid #DDD',
            color: '#888', fontFamily: "'Comic Sans MS', cursive",
          }}
        >
          pensando melhor, nao
        </button>
        <button
          onClick={handleSave}
          style={{
            flex: 1, padding: '9px', borderRadius: '8px', fontSize: '11px', fontWeight: 'bold', cursor: 'pointer',
            background: '#2EA84A', border: '2px solid #228B3A',
            color: '#FFF', fontFamily: "'Comic Sans MS', cursive",
            boxShadow: '2px 2px 0 rgba(0,0,0,0.1)',
          }}
        >
          guardar esboco
        </button>
      </div>
    </div>
  );
}
