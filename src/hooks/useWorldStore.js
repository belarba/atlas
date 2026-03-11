import { useRef, useState, useCallback } from 'react';

const STORAGE_KEY = 'atlas:worlds';

function loadStore() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; }
  catch { return {}; }
}

function persistStore(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function seedKey(seed) {
  return seed.toString(16).toUpperCase().padStart(6, '0');
}

function uid(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export default function useWorldStore() {
  const dataRef = useRef(loadStore());
  const [version, setVersion] = useState(0);
  const bump = () => setVersion(v => v + 1);

  const ensureWorld = useCallback((seed, worldName) => {
    const key = seedKey(seed);
    if (!dataRef.current[key]) {
      dataRef.current[key] = { worldName, createdAt: new Date().toISOString(), entries: {} };
      persistStore(dataRef.current);
    }
    return key;
  }, []);

  const getEntry = useCallback((seed, cityName) => {
    const key = seedKey(seed);
    return dataRef.current[key]?.entries?.[cityName] || null;
  }, []);

  const saveEntry = useCallback((seed, worldName, cityName, patch) => {
    const key = ensureWorld(seed, worldName);
    const entries = dataRef.current[key].entries;
    const existing = entries[cityName] || {
      dossier: { etymology: '', classification: '', notes: '' },
      fieldGuide: { items: [] },
      illustrations: [],
      accounts: [],
    };
    entries[cityName] = { ...existing, ...patch, updatedAt: new Date().toISOString() };
    persistStore(dataRef.current);
    bump();
  }, [ensureWorld]);

  const saveDossier = useCallback((seed, worldName, cityName, dossier) => {
    const key = ensureWorld(seed, worldName);
    const entries = dataRef.current[key].entries;
    const existing = entries[cityName] || {
      dossier: { etymology: '', classification: '', notes: '' },
      fieldGuide: { items: [] },
      illustrations: [],
      accounts: [],
    };
    entries[cityName] = { ...existing, dossier: { ...existing.dossier, ...dossier }, updatedAt: new Date().toISOString() };
    persistStore(dataRef.current);
    bump();
  }, [ensureWorld]);

  const addFieldGuideItem = useCallback((seed, worldName, cityName, item) => {
    const key = ensureWorld(seed, worldName);
    const entries = dataRef.current[key].entries;
    const existing = entries[cityName] || {
      dossier: { etymology: '', classification: '', notes: '' },
      fieldGuide: { items: [] },
      illustrations: [],
      accounts: [],
    };
    const newItem = { id: uid('fg'), kind: 'phenomenon', title: '', body: '', ...item };
    existing.fieldGuide = { items: [...(existing.fieldGuide?.items || []), newItem] };
    entries[cityName] = { ...existing, updatedAt: new Date().toISOString() };
    persistStore(dataRef.current);
    bump();
    return newItem.id;
  }, [ensureWorld]);

  const updateFieldGuideItem = useCallback((seed, worldName, cityName, itemId, patch) => {
    const key = ensureWorld(seed, worldName);
    const entry = dataRef.current[key]?.entries?.[cityName];
    if (!entry) return;
    entry.fieldGuide.items = entry.fieldGuide.items.map(it =>
      it.id === itemId ? { ...it, ...patch } : it
    );
    entry.updatedAt = new Date().toISOString();
    persistStore(dataRef.current);
    bump();
  }, [ensureWorld]);

  const addIllustration = useCallback((seed, worldName, cityName, illustration) => {
    const key = ensureWorld(seed, worldName);
    const entries = dataRef.current[key].entries;
    const existing = entries[cityName] || {
      dossier: { etymology: '', classification: '', notes: '' },
      fieldGuide: { items: [] },
      illustrations: [],
      accounts: [],
    };
    const newIll = { id: uid('ill'), caption: '', addedAt: new Date().toISOString(), ...illustration };
    existing.illustrations = [...(existing.illustrations || []), newIll];
    entries[cityName] = { ...existing, updatedAt: new Date().toISOString() };
    persistStore(dataRef.current);
    bump();
    return newIll.id;
  }, [ensureWorld]);

  const addAccount = useCallback((seed, worldName, cityName, account) => {
    const key = ensureWorld(seed, worldName);
    const entries = dataRef.current[key].entries;
    const existing = entries[cityName] || {
      dossier: { etymology: '', classification: '', notes: '' },
      fieldGuide: { items: [] },
      illustrations: [],
      accounts: [],
    };
    const newAcc = { id: uid('acc'), kind: 'quote', attribution: '', body: '', addedAt: new Date().toISOString(), ...account };
    existing.accounts = [...(existing.accounts || []), newAcc];
    entries[cityName] = { ...existing, updatedAt: new Date().toISOString() };
    persistStore(dataRef.current);
    bump();
    return newAcc.id;
  }, [ensureWorld]);

  const updateAccount = useCallback((seed, worldName, cityName, accountId, patch) => {
    const key = ensureWorld(seed, worldName);
    const entry = dataRef.current[key]?.entries?.[cityName];
    if (!entry) return;
    entry.accounts = entry.accounts.map(a =>
      a.id === accountId ? { ...a, ...patch } : a
    );
    entry.updatedAt = new Date().toISOString();
    persistStore(dataRef.current);
    bump();
  }, [ensureWorld]);

  const removeItem = useCallback((seed, worldName, cityName, section, itemId) => {
    const key = ensureWorld(seed, worldName);
    const entry = dataRef.current[key]?.entries?.[cityName];
    if (!entry) return;
    if (section === 'fieldGuide') {
      entry.fieldGuide.items = entry.fieldGuide.items.filter(it => it.id !== itemId);
    } else if (section === 'illustrations') {
      entry.illustrations = entry.illustrations.filter(it => it.id !== itemId);
    } else if (section === 'accounts') {
      entry.accounts = entry.accounts.filter(it => it.id !== itemId);
    }
    entry.updatedAt = new Date().toISOString();
    persistStore(dataRef.current);
    bump();
  }, [ensureWorld]);

  return { getEntry, saveEntry, saveDossier, addFieldGuideItem, updateFieldGuideItem, addIllustration, addAccount, updateAccount, removeItem, version };
}
