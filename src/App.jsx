import { useState, useEffect, useCallback } from 'react';
import MapView from './components/MapView.jsx';
import EntryPanel from './components/EntryPanel.jsx';
import useWorldStore from './hooks/useWorldStore.js';

export default function Atlas() {
  const [selectedCity, setSelectedCity] = useState(null);
  const [world, setWorld] = useState(null);
  const store = useWorldStore();

  // Escape closes panel
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape' && selectedCity) setSelectedCity(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [selectedCity]);

  const handleCitySelect = useCallback((city) => {
    setSelectedCity(city);
  }, []);

  const handleWorldChange = useCallback((w) => {
    setWorld(w);
  }, []);

  return (
    <div style={{ width: '100vw', height: '100vh', background: '#F0F5FA', position: 'relative', overflow: 'hidden', fontFamily: "'Comic Sans MS', cursive, sans-serif" }}>
      <MapView
        onCitySelect={handleCitySelect}
        onWorldChange={handleWorldChange}
        selectedCity={selectedCity}
        panelOpen={!!selectedCity}
        store={store}
      />
      {selectedCity && world && (
        <EntryPanel
          city={selectedCity}
          world={world}
          store={store}
          onClose={() => setSelectedCity(null)}
        />
      )}
    </div>
  );
}
