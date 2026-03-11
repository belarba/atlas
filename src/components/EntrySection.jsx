import { useState } from 'react';

export default function EntrySection({ title, icon, defaultOpen = false, count = 0, children }) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section style={{ borderBottom: '1px solid rgba(160,130,80,0.12)', marginBottom: 0 }}>
      <header
        onClick={() => setOpen(!open)}
        style={{
          display: 'flex', alignItems: 'center', gap: '8px',
          padding: '14px 0', cursor: 'pointer', userSelect: 'none',
        }}
      >
        <span style={{ color: 'rgba(160,100,30,0.4)', fontSize: '10px', transition: 'transform 0.2s', transform: open ? 'rotate(90deg)' : 'none' }}>
          ▶
        </span>
        <span style={{ color: 'rgba(130,85,30,0.7)', fontSize: '10px', letterSpacing: '2.5px', textTransform: 'uppercase' }}>
          {icon} {title}
        </span>
        {count > 0 && (
          <span style={{ color: 'rgba(140,110,70,0.4)', fontSize: '10px', fontFamily: 'monospace' }}>
            ({count})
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
