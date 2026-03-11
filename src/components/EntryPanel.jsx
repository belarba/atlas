import { useState, useRef, useCallback } from 'react';
import EntrySection from './EntrySection.jsx';
import JournalEditor from './JournalEditor.jsx';
import { T, W } from '../engine/worldgen.js';
import { generateDiscovery } from '../engine/discoveries.js';
import SketchPad from './SketchPad.jsx';
import { downloadEntryCard } from './EntryCard.js';

const CLASSIFICATIONS = ['ilha', 'floresta', 'cidade suspensa', 'deserto', 'montanha', 'arquipelago', 'ruina', 'outro'];
const FIELD_KINDS = [
  { value: 'flora', label: 'Flora', color: '#4a8c5c' },
  { value: 'fauna', label: 'Fauna', color: '#c49a3c' },
  { value: 'phenomenon', label: 'Fenomeno', color: '#7a5cb8' },
  { value: 'absence', label: 'Ausencia', color: '#6a7a8a' },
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
      display: 'inline-block', padding: '2px 7px', borderRadius: '3px', fontSize: '9px',
      letterSpacing: '1px', textTransform: 'uppercase',
      background: `${fk.color}22`, color: fk.color, border: `1px solid ${fk.color}44`,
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
      background: '#faf8f2', borderLeft: '1px solid rgba(160,130,80,0.2)',
      zIndex: 20, overflowY: 'auto', overflowX: 'hidden',
      fontFamily: 'Georgia, serif',
      animation: 'slideIn 0.3s ease-out',
    }}>
      <style>{`
        @keyframes slideIn { from { transform: translateX(100%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
        .entry-panel::-webkit-scrollbar { width: 6px; }
        .entry-panel::-webkit-scrollbar-track { background: transparent; }
        .entry-panel::-webkit-scrollbar-thumb { background: rgba(160,130,80,0.2); border-radius: 3px; }
      `}</style>

      <div style={{ padding: '24px 28px' }} className="entry-panel">
        {/* Close button */}
        <button
          onClick={onClose}
          style={{
            position: 'absolute', top: '16px', right: '16px',
            background: 'none', border: 'none', color: 'rgba(140,110,70,0.4)',
            fontSize: '18px', cursor: 'pointer', padding: '4px 8px',
          }}
        >
          ✕
        </button>

        {/* Header */}
        <div style={{ marginBottom: '24px' }}>
          <div style={{ fontSize: '9px', letterSpacing: '3px', textTransform: 'uppercase', color: 'rgba(140,110,70,0.5)', marginBottom: '8px' }}>
            {typeLabels[city.type]} · {biomeLabel}
          </div>
          <h2 style={{ fontSize: '26px', color: '#3a2510', fontStyle: 'italic', margin: 0, letterSpacing: '0.5px' }}>
            {city.name}
          </h2>
          <div style={{ fontSize: '10px', color: 'rgba(140,110,70,0.35)', fontFamily: 'monospace', marginTop: '6px' }}>
            {city.x}, {city.y} (coordenadas aproximadas)
          </div>
        </div>

        {/* Empty state */}
        {isEmpty && (
          <div style={{
            padding: '20px', marginBottom: '20px',
            background: 'rgba(160,130,80,0.05)', borderRadius: '6px',
            border: '1px dashed rgba(160,130,80,0.2)',
            color: 'rgba(100,75,45,0.55)', fontSize: '12.5px', fontStyle: 'italic', lineHeight: '1.7',
          }}>
            Cheguei aqui ha pouco. Ainda nao tive tempo de anotar nada — mas tenho um pressentimento sobre este lugar.
          </div>
        )}

        {/* Dossier */}
        <EntrySection title="Dossie do Explorador" icon="◈" defaultOpen={true}>
          <div style={{ marginBottom: '14px' }}>
            <label style={{ fontSize: '10px', color: 'rgba(140,110,70,0.45)', letterSpacing: '1px', textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>
              Etimologia
            </label>
            <JournalEditor
              value={entry.dossier.etymology}
              onChange={v => handleDossierChange('etymology', v)}
              placeholder="Origem do nome (segundo os locais, pelo menos)"
              multiline={false}
              style={{ fontStyle: 'italic', fontSize: '14px' }}
            />
          </div>

          <div style={{ marginBottom: '14px' }}>
            <label style={{ fontSize: '10px', color: 'rgba(140,110,70,0.45)', letterSpacing: '1px', textTransform: 'uppercase', display: 'block', marginBottom: '8px' }}>
              Classificacao
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {CLASSIFICATIONS.map(c => (
                <button
                  key={c}
                  onClick={() => handleDossierChange('classification', c)}
                  style={{
                    padding: '4px 10px', borderRadius: '4px', fontSize: '11px', cursor: 'pointer',
                    border: '1px solid',
                    background: entry.dossier.classification === c ? 'rgba(160,120,50,0.1)' : 'transparent',
                    borderColor: entry.dossier.classification === c ? 'rgba(160,120,50,0.35)' : 'rgba(160,130,80,0.2)',
                    color: entry.dossier.classification === c ? 'rgba(120,80,25,0.85)' : 'rgba(100,75,45,0.4)',
                    transition: 'all 0.15s',
                  }}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label style={{ fontSize: '10px', color: 'rgba(140,110,70,0.45)', letterSpacing: '1px', textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>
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
        <EntrySection title="Guia de Campo (Nao Oficial)" icon="❧" defaultOpen={entry.fieldGuide.items.length > 0} count={entry.fieldGuide.items.length}>
          {entry.fieldGuide.items.map(item => (
            <div key={item.id} style={{
              marginBottom: '14px', padding: '12px',
              background: 'rgba(160,130,80,0.04)', borderRadius: '6px',
              border: '1px solid rgba(160,130,80,0.1)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <KindBadge kind={item.kind} />
                  <div style={{ display: 'flex', gap: '4px' }}>
                    {FIELD_KINDS.map(fk => (
                      <button
                        key={fk.value}
                        onClick={() => store.updateFieldGuideItem(world.seed, world.name, city.name, item.id, { kind: fk.value })}
                        style={{
                          width: '8px', height: '8px', borderRadius: '50%', border: 'none', cursor: 'pointer', padding: 0,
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
                  style={{ background: 'none', border: 'none', color: 'rgba(180,80,60,0.35)', cursor: 'pointer', fontSize: '12px', padding: '2px 6px' }}
                >
                  ✕
                </button>
              </div>
              <JournalEditor
                value={item.title}
                onChange={v => store.updateFieldGuideItem(world.seed, world.name, city.name, item.id, { title: v })}
                placeholder="Como decidi chamar isto..."
                multiline={false}
                style={{ fontSize: '14px', fontWeight: '600', marginBottom: '4px' }}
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
              padding: '10px 14px', borderRadius: '5px', fontSize: '11px', cursor: 'pointer',
              background: 'rgba(122,92,184,0.08)', border: '1px solid rgba(122,92,184,0.2)',
              color: 'rgba(90,60,150,0.7)', fontFamily: 'Georgia, serif', fontStyle: 'italic',
              width: '100%', textAlign: 'left', marginBottom: '8px',
            }}
          >
            Explorar os arredores...
          </button>

          {editingNewFG ? (
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {FIELD_KINDS.map(fk => (
                <button
                  key={fk.value}
                  onClick={() => handleAddFieldGuideItem(fk.value)}
                  style={{
                    padding: '6px 12px', borderRadius: '4px', fontSize: '11px', cursor: 'pointer',
                    background: `${fk.color}15`, border: `1px solid ${fk.color}44`, color: fk.color,
                  }}
                >
                  + {fk.label}
                </button>
              ))}
              <button
                onClick={() => setEditingNewFG(false)}
                style={{ padding: '6px 12px', borderRadius: '4px', fontSize: '11px', cursor: 'pointer', background: 'none', border: '1px solid rgba(160,130,80,0.15)', color: 'rgba(100,75,45,0.4)' }}
              >
                pensando melhor, nao
              </button>
            </div>
          ) : (
            <button
              onClick={() => setEditingNewFG(true)}
              style={{
                padding: '8px 14px', borderRadius: '5px', fontSize: '11px', cursor: 'pointer',
                background: 'rgba(160,130,80,0.06)', border: '1px dashed rgba(160,130,80,0.2)',
                color: 'rgba(100,75,45,0.5)', fontFamily: 'Georgia, serif', fontStyle: 'italic',
                width: '100%', textAlign: 'left',
              }}
            >
              juro que vi isto
            </button>
          )}
        </EntrySection>

        {/* Illustrations */}
        <EntrySection title="Esbocos & Provas" icon="✎" count={entry.illustrations.length}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: entry.illustrations.length > 0 ? '12px' : 0 }}>
            {entry.illustrations.map(ill => (
              <div key={ill.id} style={{ position: 'relative', width: '100%' }}>
                <img
                  src={ill.dataUrl}
                  alt={ill.caption || 'Ilustracao'}
                  style={{
                    width: '100%', borderRadius: '6px',
                    border: '1px solid rgba(160,130,80,0.15)',
                    filter: 'sepia(0.1) contrast(1.02)',
                  }}
                />
                <button
                  onClick={() => store.removeItem(world.seed, world.name, city.name, 'illustrations', ill.id)}
                  style={{
                    position: 'absolute', top: '6px', right: '6px',
                    background: 'rgba(255,255,255,0.8)', border: 'none', color: 'rgba(180,80,60,0.5)',
                    cursor: 'pointer', fontSize: '11px', padding: '2px 6px', borderRadius: '3px',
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
                  style={{ fontSize: '11px', fontStyle: 'italic', color: 'rgba(100,75,45,0.5)' }}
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
                  flex: 1, padding: '8px 14px', borderRadius: '5px', fontSize: '11px', cursor: 'pointer',
                  background: 'rgba(160,130,80,0.06)', border: '1px dashed rgba(160,130,80,0.2)',
                  color: 'rgba(100,75,45,0.5)', fontFamily: 'Georgia, serif', fontStyle: 'italic',
                  textAlign: 'left',
                }}
              >
                desenhar algo
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                style={{
                  flex: 1, padding: '8px 14px', borderRadius: '5px', fontSize: '11px', cursor: 'pointer',
                  background: 'rgba(160,130,80,0.06)', border: '1px dashed rgba(160,130,80,0.2)',
                  color: 'rgba(100,75,45,0.5)', fontFamily: 'Georgia, serif', fontStyle: 'italic',
                  textAlign: 'left',
                }}
              >
                + juntar prova visual
              </button>
            </div>
          )}
        </EntrySection>

        {/* Accounts */}
        <EntrySection title="Relatos (Credibilidade Variavel)" icon="❝" count={entry.accounts.length}>
          {entry.accounts.map(acc => (
            <div key={acc.id} style={{
              marginBottom: '14px', padding: '12px',
              background: 'rgba(160,130,80,0.04)', borderRadius: '6px',
              border: '1px solid rgba(160,130,80,0.1)',
              borderLeft: '3px solid rgba(160,120,50,0.2)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                <div style={{ display: 'flex', gap: '6px' }}>
                  {ACCOUNT_KINDS.map(ak => (
                    <button
                      key={ak.value}
                      onClick={() => store.updateAccount(world.seed, world.name, city.name, acc.id, { kind: ak.value })}
                      style={{
                        padding: '2px 8px', borderRadius: '3px', fontSize: '9px', cursor: 'pointer',
                        letterSpacing: '0.5px', textTransform: 'uppercase',
                        background: acc.kind === ak.value ? 'rgba(160,120,50,0.08)' : 'transparent',
                        border: `1px solid ${acc.kind === ak.value ? 'rgba(160,120,50,0.25)' : 'rgba(160,130,80,0.12)'}`,
                        color: acc.kind === ak.value ? 'rgba(120,80,25,0.7)' : 'rgba(100,75,45,0.35)',
                      }}
                    >
                      {ak.label}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => store.removeItem(world.seed, world.name, city.name, 'accounts', acc.id)}
                  style={{ background: 'none', border: 'none', color: 'rgba(180,80,60,0.35)', cursor: 'pointer', fontSize: '12px', padding: '2px 6px' }}
                >
                  ✕
                </button>
              </div>
              <JournalEditor
                value={acc.attribution}
                onChange={v => store.updateAccount(world.seed, world.name, city.name, acc.id, { attribution: v })}
                placeholder="Alguem que pareceu saber do que falava..."
                multiline={false}
                style={{ fontStyle: 'italic', fontSize: '11px', color: 'rgba(140,110,70,0.5)', marginBottom: '4px' }}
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
                    padding: '6px 12px', borderRadius: '4px', fontSize: '11px', cursor: 'pointer',
                    background: 'rgba(160,120,50,0.05)', border: '1px solid rgba(160,120,50,0.15)', color: 'rgba(120,80,25,0.55)',
                  }}
                >
                  + {ak.label}
                </button>
              ))}
              <button
                onClick={() => setEditingNewAcc(false)}
                style={{ padding: '6px 12px', borderRadius: '4px', fontSize: '11px', cursor: 'pointer', background: 'none', border: '1px solid rgba(160,130,80,0.15)', color: 'rgba(100,75,45,0.4)' }}
              >
                pensando melhor, nao
              </button>
            </div>
          ) : (
            <button
              onClick={() => setEditingNewAcc(true)}
              style={{
                padding: '8px 14px', borderRadius: '5px', fontSize: '11px', cursor: 'pointer',
                background: 'rgba(160,130,80,0.06)', border: '1px dashed rgba(160,130,80,0.2)',
                color: 'rgba(100,75,45,0.5)', fontFamily: 'Georgia, serif', fontStyle: 'italic',
                width: '100%', textAlign: 'left',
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
                padding: '8px 18px', borderRadius: '5px', fontSize: '11px', cursor: 'pointer',
                background: 'rgba(160,130,80,0.08)', border: '1px solid rgba(160,130,80,0.25)',
                color: 'rgba(100,75,45,0.6)', fontFamily: 'Georgia, serif', fontStyle: 'italic',
              }}
            >
              Gerar postal de campo
            </button>
          )}
          <span style={{ fontSize: '9px', color: 'rgba(140,110,70,0.25)', fontFamily: 'monospace' }}>
            SEED: {world.seed.toString(16).toUpperCase().padStart(6, '0')} · {city.name}
          </span>
        </div>
      </div>
    </div>
  );
}
