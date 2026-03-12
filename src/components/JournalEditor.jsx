import { useRef, useCallback } from 'react';

export default function JournalEditor({ value, onChange, placeholder, multiline = true, style = {} }) {
  const timerRef = useRef(null);

  const handleChange = useCallback((e) => {
    const val = e.target.value;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => onChange(val), 300);
  }, [onChange]);

  const baseStyle = {
    width: '100%',
    background: 'transparent',
    border: 'none',
    borderBottom: multiline ? 'none' : '2px solid #EEE',
    color: '#333',
    fontFamily: "'Comic Sans MS', cursive, sans-serif",
    fontSize: '13px',
    lineHeight: '1.75',
    padding: multiline ? '8px 0' : '6px 0',
    resize: 'none',
    outline: 'none',
    ...(multiline ? {
      backgroundImage: 'repeating-linear-gradient(transparent, transparent 25px, rgba(100,150,220,0.12) 25px, rgba(100,150,220,0.12) 26px)',
      backgroundSize: '100% 26px',
      backgroundPosition: '0 8px',
      minHeight: '80px',
      fieldSizing: 'content',
    } : {}),
    ...style,
  };

  if (!multiline) {
    return (
      <input
        type="text"
        defaultValue={value}
        onChange={handleChange}
        placeholder={placeholder}
        style={baseStyle}
      />
    );
  }

  return (
    <textarea
      defaultValue={value}
      onChange={handleChange}
      placeholder={placeholder}
      rows={3}
      style={baseStyle}
    />
  );
}
