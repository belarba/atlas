import { useState } from 'react';

export default function EntrySection({ title, icon, color = '#CC3333', defaultOpen = false, count = 0, children }) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section style={{ borderBottom: '2px solid #EEE', marginBottom: 0 }}>
      <header
        onClick={() => setOpen(!open)}
        style={{
          display: 'flex', alignItems: 'center', gap: '8px',
          padding: '14px 0', cursor: 'pointer', userSelect: 'none',
        }}
      >
        <span style={{
          color: color, fontSize: '12px', fontWeight: 'bold',
          transition: 'transform 0.2s', transform: open ? 'rotate(90deg)' : 'none',
          display: 'inline-block',
        }}>
          ▶
        </span>
        <span style={{
          color: color, fontSize: '11px', fontWeight: 'bold',
          letterSpacing: '2px', textTransform: 'uppercase',
        }}>
          {icon} {title}
        </span>
        {count > 0 && (
          <span style={{
            background: color, color: '#FFF', fontSize: '10px', fontWeight: 'bold',
            borderRadius: '10px', padding: '1px 7px', minWidth: '18px', textAlign: 'center',
          }}>
            {count}
          </span>
        )}
      </header>
      {open && (
        <div style={{ paddingBottom: '16px', paddingLeft: '4px' }}>
          {children}
        </div>
      )}
    </section>
  );
}
