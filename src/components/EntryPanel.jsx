import { useState, useRef, useCallback } from 'react';
import EntrySection from './EntrySection.jsx';
import JournalEditor from './JournalEditor.jsx';
import { T, W } from '../engine/worldgen.js';
import { generateDiscovery } from '../engine/discoveries.js';
import SketchPad from './SketchPad.jsx';
import { downloadEntryCard } from './EntryCard.js';

const CLASSIFICATIONS = ['ilha', 'floresta', 'cidade suspensa', 'deserto', 'montanha', 'arquipelago', 'ruina', 'outro'];
const FIELD_KINDS = [
  { value: 'flora', label: 'Flora', color: '#2EA84A' },
  { value: 'fauna', label: 'Fauna', color: '#FFB830' },
  { value: 'phenomenon', label: 'Fenomeno', color: '#E850E8' },
  { value: 'absence', label: 'Ausencia', color: '#4AD4FF' },
];
const ACCOUNT_KINDS = [
  { value: 'quote', label: 'Citacao' },
  { value: 'legend', label: 'Lenda' },
  { value: 'footnote', label: 'Nota de rodape' },
];

function getBiomeLabel(world, city) {
  const h = world.ht[city.y * W + city.x];
  if (h < T.sea) return 'costa';
  if (h < T.sand) return 'praia';
  if (h < T.low) return 'planicie';
  if (h < T.mid) return 'floresta';
  if (h < T.high) return 'terras altas';
  if (h < T.rock) return 'montanha';
  return 'pico';
}

function KindBadge({ kind }) {
  const fk = FIELD_KINDS.find(k => k.value === kind) || FIELD_KINDS[2];
  return (
    <span style={{
      display: 'inline-block', padding: '3px 9px', borderRadius: '6px', fontSize: '10px',
      fontWeight: 'bold', letterSpacing: '0.5px', textTransform: 'uppercase',
      background: `${fk.color}25`, color: fk.color, border: `2px solid ${fk.color}55`,
    }}>
      {fk.label}
    </span>
  );
}

function resizeImage(dataUrl, maxWidth = 800) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxWidth / img.width);
      const canvas = document.createElement('canvas');
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.8));
    };
    img.src = dataUrl;
  });
}

export default function EntryPanel({ city, world, store, onClose }) {
  const entry = store.getEntry(world.seed, city.name) || {
    dossier: { etymology: '', classification: '', notes: '' },
    fieldGuide: { items: [] },
    illustrations: [],
    accounts: [],
  };

  const fileInputRef = useRef(null);
  const [editingNewFG, setEditingNewFG] = useState(false);
  const [editingNewAcc, setEditingNewAcc] = useState(false);
  const [showSketchPad, setShowSketchPad] = useState(false);

  const biomeLabel = getBiomeLabel(world, city);
  const typeLabels = { capital: 'Capital', city: 'Cidade', town: 'Vila' };

  const handleDossierChange = useCallback((field, value) => {
    store.saveDossier(world.seed, world.name, city.name, { [field]: value });
  }, [store, world, city]);

  const handleAddFieldGuideItem = useCallback((kind) => {
    store.addFieldGuideItem(world.seed, world.name, city.name, { kind });
    setEditingNewFG(false);
  }, [store, world, city]);

  const handleImageUpload = useCallback(async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const resized = await resizeImage(ev.target.result);
      store.addIllustration(world.seed, world.name, city.name, { dataUrl: resized });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }, [store, world, city]);

  const handleAddAccount = useCallback((kind) => {
    store.addAccount(world.seed, world.name, city.name, { kind });
    setEditingNewAcc(false);
  }, [store, world, city]);

  const handleDiscover = useCallback(() => {
    const biome = getBiomeLabel(world, city);
    const discovery = generateDiscovery(world.seed, city.name, biome, entry.fieldGuide.items.length);
    store.addFieldGuideItem(world.seed, world.name, city.name, {
      kind: discovery.kind,
      title: discovery.title,
      body: discovery.body,
    });
  }, [world, city, entry, store]);

  const isEmpty = !entry.dossier.etymology && !entry.dossier.notes && !entry.dossier.classification
    && entry.fieldGuide.items.length === 0 && entry.illustrations.length === 0 && entry.accounts.length === 0;

  return (
    <div style={{
      position: 'absolute', top: 0, right: 0, bottom: 0, width: '42%', minWidth: '340px',
      background: '#FFFFFF', borderLeft: '3px solid #222',
      zIndex: 20, overflowY: 'auto', overflowX: 'hidden',
      fontFamily: "'Comic Sans MS', cursive, sans-serif",
      animation: 'slideIn 0.3s ease-out',
    }}>
      <style>{`
        @keyframes slideIn { from { transform: translateX(100%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
        .entry-panel::-webkit-scrollbar { width: 6px; }
        .entry-panel::-webkit-scrollbar-track { background: transparent; }
        .entry-panel::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.15); border-radius: 3px; }
      `}</style>

      <div style={{ padding: '24px 28px' }} className="entry-panel">
        {/* Close button */}
        <button
          onClick={onClose}
          style={{
            position: 'absolute', top: '14px', right: '14px',
            background: '#FF4D4D', border: '2px solid #CC3333', borderRadius: '8px',
            color: '#FFF', fontSize: '14px', fontWeight: 'bold', cursor: 'pointer', padding: '4px 10px',
            boxShadow: '2px 2px 0 rgba(0,0,0,0.15)',
          }}
        >
          ✕
        </button>

        {/* Header */}
        <div style={{ marginBottom: '24px' }}>
          <div style={{
            display: 'inline-block', padding: '3px 10px', borderRadius: '6px', fontSize: '10px',
            fontWeight: 'bold', letterSpacing: '2px', textTransform: 'uppercase',
            background: '#FFE44D', color: '#8B6800', border: '2px solid #E0C030',
            marginBottom: '10px',
          }}>
            {typeLabels[city.type]} · {biomeLabel}
          </div>
          <h2 style={{
            fontSize: '28px', color: '#222', fontWeight: 'bold', margin: 0,
            textShadow: '1px 1px 0 rgba(0,0,0,0.05)',
          }}>
            {city.name}
          </h2>
          <div style={{ fontSize: '10px', color: '#888', fontFamily: 'monospace', fontWeight: 'bold', marginTop: '6px' }}>
            {city.x}, {city.y} (coordenadas aproximadas)
          </div>
        </div>

        {/* Empty state */}
        {isEmpty && (
          <div style={{
            padding: '20px', marginBottom: '20px',
            background: '#FFF8E8', borderRadius: '10px',
            border: '2px dashed #FFB830',
            color: '#8B6800', fontSize: '13px', fontWeight: 'bold', lineHeight: '1.7',
          }}>
            Cheguei aqui ha pouco. Ainda nao tive tempo de anotar nada — mas tenho um pressentimento sobre este lugar.
          </div>
        )}

        {/* Dossier */}
        <EntrySection title="Dossie do Explorador" icon="📋" color="#FF4D4D" defaultOpen={true}>
          <div style={{ marginBottom: '14px' }}>
            <label style={{
              fontSize: '10px', color: '#CC3333', fontWeight: 'bold', letterSpacing: '1px',
              textTransform: 'uppercase', display: 'block', marginBottom: '4px',
            }}>
              Etimologia
            </label>
            <JournalEditor
              value={entry.dossier.etymology}
              onChange={v => handleDossierChange('etymology', v)}
              placeholder="Origem do nome (segundo os locais, pelo menos)"
              multiline={false}
              style={{ fontWeight: 'bold', fontSize: '14px' }}
            />
          </div>

          <div style={{ marginBottom: '14px' }}>
            <label style={{
              fontSize: '10px', color: '#CC3333', fontWeight: 'bold', letterSpacing: '1px',
              textTransform: 'uppercase', display: 'block', marginBottom: '8px',
            }}>
              Classificacao
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {CLASSIFICATIONS.map(c => (
                <button
                  key={c}
                  onClick={() => handleDossierChange('classification', c)}
                  style={{
                    padding: '5px 12px', borderRadius: '8px', fontSize: '11px', fontWeight: 'bold', cursor: 'pointer',
                    border: '2px solid',
                    background: entry.dossier.classification === c ? '#FFE44D' : '#FFF',
                    borderColor: entry.dossier.classification === c ? '#E0C030' : '#DDD',
                    color: entry.dossier.classification === c ? '#8B6800' : '#888',
                    transition: 'all 0.15s',
                    fontFamily: "'Comic Sans MS', cursive",
                  }}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label style={{
              fontSize: '10px', color: '#CC3333', fontWeight: 'bold', letterSpacing: '1px',
              textTransform: 'uppercase', display: 'block', marginBottom: '4px',
            }}>
              Notas
            </label>
            <JournalEditor
              value={entry.dossier.notes}
              onChange={v => handleDossierChange('notes', v)}
              placeholder="Anotacoes de campo (escritas com pressa)"
            />
          </div>
        </EntrySection>

        {/* Field Guide */}
        <EntrySection title="Guia de Campo (Nao Oficial)" icon="🔍" color="#2EA84A" defaultOpen={entry.fieldGuide.items.length > 0} count={entry.fieldGuide.items.length}>
          {entry.fieldGuide.items.map(item => (
            <div key={item.id} style={{
              marginBottom: '14px', padding: '12px',
              background: '#F8FFF8', borderRadius: '10px',
              border: '2px solid #C0E8C0',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <KindBadge kind={item.kind} />
                  <div style={{ display: 'flex', gap: '5px' }}>
                    {FIELD_KINDS.map(fk => (
                      <button
                        key={fk.value}
                        onClick={() => store.updateFieldGuideItem(world.seed, world.name, city.name, item.id, { kind: fk.value })}
                        style={{
                          width: '10px', height: '10px', borderRadius: '50%', border: '1.5px solid #222', cursor: 'pointer', padding: 0,
                          background: item.kind === fk.value ? fk.color : `${fk.color}33`,
                          transition: 'background 0.15s',
                        }}
                        title={fk.label}
                      />
                    ))}
                  </div>
                </div>
                <button
                  onClick={() => store.removeItem(world.seed, world.name, city.name, 'fieldGuide', item.id)}
                  style={{
                    background: '#FF4D4D', border: '1.5px solid #CC3333', borderRadius: '5px',
                    color: '#FFF', cursor: 'pointer', fontSize: '10px', fontWeight: 'bold',
                    padding: '2px 7px',
                  }}
                >
                  ✕
                </button>
              </div>
              <JournalEditor
                value={item.title}
                onChange={v => store.updateFieldGuideItem(world.seed, world.name, city.name, item.id, { title: v })}
                placeholder="Como decidi chamar isto..."
                multiline={false}
                style={{ fontSize: '14px', fontWeight: 'bold', marginBottom: '4px' }}
              />
              <JournalEditor
                value={item.body}
                onChange={v => store.updateFieldGuideItem(world.seed, world.name, city.name, item.id, { body: v })}
                placeholder="O que vi... ou penso ter visto"
              />
            </div>
          ))}

          <button
            onClick={handleDiscover}
            style={{
              padding: '10px 14px', borderRadius: '8px', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer',
              background: '#E850E8', border: '2px solid #C040C0',
              color: '#FFF', fontFamily: "'Comic Sans MS', cursive",
              width: '100%', textAlign: 'center', marginBottom: '8px',
              boxShadow: '2px 2px 0 rgba(0,0,0,0.12)',
              transition: 'transform 0.1s',
            }}
            onMouseEnter={e => e.target.style.transform = 'scale(1.02)'}
            onMouseLeave={e => e.target.style.transform = 'scale(1)'}
          >
            ★ Explorar os arredores...
          </button>

          {editingNewFG ? (
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {FIELD_KINDS.map(fk => (
                <button
                  key={fk.value}
                  onClick={() => handleAddFieldGuideItem(fk.value)}
                  style={{
                    padding: '7px 14px', borderRadius: '8px', fontSize: '11px', fontWeight: 'bold', cursor: 'pointer',
                    background: `${fk.color}20`, border: `2px solid ${fk.color}55`, color: fk.color,
                    fontFamily: "'Comic Sans MS', cursive",
                  }}
                >
                  + {fk.label}
                </button>
              ))}
              <button
                onClick={() => setEditingNewFG(false)}
                style={{
                  padding: '7px 14px', borderRadius: '8px', fontSize: '11px', fontWeight: 'bold', cursor: 'pointer',
                  background: '#F5F5F5', border: '2px solid #DDD', color: '#888',
                  fontFamily: "'Comic Sans MS', cursive",
                }}
              >
                pensando melhor, nao
              </button>
            </div>
          ) : (
            <button
              onClick={() => setEditingNewFG(true)}
              style={{
                padding: '9px 14px', borderRadius: '8px', fontSize: '11px', fontWeight: 'bold', cursor: 'pointer',
                background: '#FFF', border: '2px dashed #2EA84A',
                color: '#2EA84A', fontFamily: "'Comic Sans MS', cursive",
                width: '100%', textAlign: 'center',
              }}
            >
              + juro que vi isto
            </button>
          )}
        </EntrySection>

        {/* Illustrations */}
        <EntrySection title="Esbocos & Provas" icon="✏️" color="#4466AA" count={entry.illustrations.length}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: entry.illustrations.length > 0 ? '12px' : 0 }}>
            {entry.illustrations.map(ill => (
              <div key={ill.id} style={{ position: 'relative', width: '100%' }}>
                <img
                  src={ill.dataUrl}
                  alt={ill.caption || 'Ilustracao'}
                  style={{
                    width: '100%', borderRadius: '10px',
                    border: '3px solid #222',
                    boxShadow: '3px 3px 0 rgba(0,0,0,0.1)',
                  }}
                />
                <button
                  onClick={() => store.removeItem(world.seed, world.name, city.name, 'illustrations', ill.id)}
                  style={{
                    position: 'absolute', top: '8px', right: '8px',
                    background: '#FF4D4D', border: '2px solid #CC3333', borderRadius: '6px',
                    color: '#FFF', cursor: 'pointer', fontSize: '11px', fontWeight: 'bold',
                    padding: '3px 8px',
                  }}
                >
                  ✕
                </button>
                <JournalEditor
                  value={ill.caption}
                  onChange={v => {
                    const updated = entry.illustrations.map(i => i.id === ill.id ? { ...i, caption: v } : i);
                    store.saveEntry(world.seed, world.name, city.name, { illustrations: updated });
                  }}
                  placeholder="O que isto supostamente mostra..."
                  multiline={false}
                  style={{ fontSize: '11px', color: '#666' }}
                />
              </div>
            ))}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleImageUpload}
            style={{ display: 'none' }}
          />
          {showSketchPad ? (
            <SketchPad
              onSave={(dataUrl) => {
                store.addIllustration(world.seed, world.name, city.name, { dataUrl });
                setShowSketchPad(false);
              }}
              onCancel={() => setShowSketchPad(false)}
            />
          ) : (
            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                onClick={() => setShowSketchPad(true)}
                style={{
                  flex: 1, padding: '9px 14px', borderRadius: '8px', fontSize: '11px', fontWeight: 'bold', cursor: 'pointer',
                  background: '#FFF', border: '2px dashed #4466AA',
                  color: '#4466AA', fontFamily: "'Comic Sans MS', cursive",
                  textAlign: 'center',
                }}
              >
                desenhar algo
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                style={{
                  flex: 1, padding: '9px 14px', borderRadius: '8px', fontSize: '11px', fontWeight: 'bold', cursor: 'pointer',
                  background: '#FFF', border: '2px dashed #4466AA',
                  color: '#4466AA', fontFamily: "'Comic Sans MS', cursive",
                  textAlign: 'center',
                }}
              >
                + juntar prova visual
              </button>
            </div>
          )}
        </EntrySection>

        {/* Accounts */}
        <EntrySection title="Relatos (Credibilidade Variavel)" icon="💬" color="#FFB830" count={entry.accounts.length}>
          {entry.accounts.map(acc => (
            <div key={acc.id} style={{
              marginBottom: '14px', padding: '12px',
              background: '#FFF8E8', borderRadius: '10px',
              border: '2px solid #FFE0A0',
              borderLeft: '5px solid #FFB830',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                <div style={{ display: 'flex', gap: '6px' }}>
                  {ACCOUNT_KINDS.map(ak => (
                    <button
                      key={ak.value}
                      onClick={() => store.updateAccount(world.seed, world.name, city.name, acc.id, { kind: ak.value })}
                      style={{
                        padding: '3px 10px', borderRadius: '6px', fontSize: '9px', fontWeight: 'bold', cursor: 'pointer',
                        letterSpacing: '0.5px', textTransform: 'uppercase',
                        background: acc.kind === ak.value ? '#FFE44D' : '#FFF',
                        border: `2px solid ${acc.kind === ak.value ? '#E0C030' : '#DDD'}`,
                        color: acc.kind === ak.value ? '#8B6800' : '#AAA',
                        fontFamily: "'Comic Sans MS', cursive",
                      }}
                    >
                      {ak.label}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => store.removeItem(world.seed, world.name, city.name, 'accounts', acc.id)}
                  style={{
                    background: '#FF4D4D', border: '1.5px solid #CC3333', borderRadius: '5px',
                    color: '#FFF', cursor: 'pointer', fontSize: '10px', fontWeight: 'bold',
                    padding: '2px 7px',
                  }}
                >
                  ✕
                </button>
              </div>
              <JournalEditor
                value={acc.attribution}
                onChange={v => store.updateAccount(world.seed, world.name, city.name, acc.id, { attribution: v })}
                placeholder="Alguem que pareceu saber do que falava..."
                multiline={false}
                style={{ fontSize: '11px', color: '#999', marginBottom: '4px' }}
              />
              <JournalEditor
                value={acc.body}
                onChange={v => store.updateAccount(world.seed, world.name, city.name, acc.id, { body: v })}
                placeholder={acc.kind === 'quote' ? 'Juro que foram estas as palavras exatas...' : acc.kind === 'legend' ? 'Contaram-me (talvez em tom de brincadeira)...' : 'Nota mental: investigar isto melhor...'}
              />
            </div>
          ))}

          {editingNewAcc ? (
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {ACCOUNT_KINDS.map(ak => (
                <button
                  key={ak.value}
                  onClick={() => handleAddAccount(ak.value)}
                  style={{
                    padding: '7px 14px', borderRadius: '8px', fontSize: '11px', fontWeight: 'bold', cursor: 'pointer',
                    background: '#FFF8E8', border: '2px solid #FFE0A0', color: '#B08000',
                    fontFamily: "'Comic Sans MS', cursive",
                  }}
                >
                  + {ak.label}
                </button>
              ))}
              <button
                onClick={() => setEditingNewAcc(false)}
                style={{
                  padding: '7px 14px', borderRadius: '8px', fontSize: '11px', fontWeight: 'bold', cursor: 'pointer',
                  background: '#F5F5F5', border: '2px solid #DDD', color: '#888',
                  fontFamily: "'Comic Sans MS', cursive",
                }}
              >
                pensando melhor, nao
              </button>
            </div>
          ) : (
            <button
              onClick={() => setEditingNewAcc(true)}
              style={{
                padding: '9px 14px', borderRadius: '8px', fontSize: '11px', fontWeight: 'bold', cursor: 'pointer',
                background: '#FFF', border: '2px dashed #FFB830',
                color: '#B08000', fontFamily: "'Comic Sans MS', cursive",
                width: '100%', textAlign: 'center',
              }}
            >
              + alguem me disse que...
            </button>
          )}
        </EntrySection>

        {/* Footer */}
        <div style={{ padding: '20px 0 8px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
          {!isEmpty && (
            <button
              onClick={() => downloadEntryCard({
                cityName: city.name, cityType: city.type, biome: biomeLabel,
                entry, worldSeed: world.seed, worldName: world.name,
              })}
              style={{
                padding: '10px 22px', borderRadius: '10px', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer',
                background: '#4466AA', border: '2px solid #3355AA',
                color: '#FFF', fontFamily: "'Comic Sans MS', cursive",
                boxShadow: '2px 2px 0 rgba(0,0,0,0.12)',
                transition: 'transform 0.1s',
              }}
              onMouseEnter={e => e.target.style.transform = 'scale(1.03)'}
              onMouseLeave={e => e.target.style.transform = 'scale(1)'}
            >
              Gerar postal de campo
            </button>
          )}
          <span style={{ fontSize: '9px', color: '#BBB', fontFamily: 'monospace', fontWeight: 'bold' }}>
            SEED: {world.seed.toString(16).toUpperCase().padStart(6, '0')} · {city.name}
          </span>
        </div>
      </div>
    </div>
  );
}
