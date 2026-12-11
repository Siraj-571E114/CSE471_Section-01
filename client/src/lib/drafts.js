// Save and resume half-finished forms (faculty suggestion, Module 3).
//  - Typed answers: saved on the server for logged-in members (any device), and in localStorage for
//    the public membership form (plus a 6-letter resume code to continue on another device).
//  - Photos and documents: kept only on this device, in IndexedDB (never sent until the form is submitted).
//  - Passwords and PINs are never saved (the server strips them too).
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';

// ---------- localStorage (typed answers) ----------
const LS = 'kisti.draft.';
const SECRET = /pass|pin|otp|secret|token/i;
export const stripSecrets = (data) => Object.fromEntries(Object.entries(data || {}).filter(([k]) => !SECRET.test(k)));

export const localDraft = {
  get(key) {
    try { const v = JSON.parse(localStorage.getItem(LS + key)); return v && v.data ? v : null; } catch { return null; }
  },
  set(key, value) {
    try { localStorage.setItem(LS + key, JSON.stringify({ ...value, data: stripSecrets(value.data), savedAt: new Date().toISOString() })); } catch { /* storage full or private mode */ }
  },
  clear(key) {
    try { localStorage.removeItem(LS + key); } catch { /* ignore */ }
  }
};

// ---------- IndexedDB (photos and documents, this device only) ----------
const DB = 'kisti-drafts';
function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('No IndexedDB')); return; }
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('files');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function tx(mode, fn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction('files', mode);
    const out = fn(t.objectStore('files'));
    t.oncomplete = () => { db.close(); resolve(out && 'result' in out ? out.result : undefined); };
    t.onerror = () => { db.close(); reject(t.error); };
  });
}
// value: { name: File | File[] | null } — Files are stored as Blobs with their name and type.
export const draftFiles = {
  async put(key, value) {
    try {
      const pack = (f) => (f ? { blob: f, name: f.name, type: f.type } : null);
      const packed = Object.fromEntries(Object.entries(value).map(([k, v]) => [k, Array.isArray(v) ? v.map(pack) : pack(v)]));
      await tx('readwrite', (s) => s.put(packed, key));
    } catch { /* not available: the photos simply are not kept */ }
  },
  async get(key) {
    try {
      const packed = await tx('readonly', (s) => s.get(key));
      if (!packed) return null;
      const unpack = (p) => (p ? new File([p.blob], p.name, { type: p.type }) : null);
      return Object.fromEntries(Object.entries(packed).map(([k, v]) => [k, Array.isArray(v) ? v.map(unpack) : unpack(v)]));
    } catch { return null; }
  },
  async clear(key) {
    try { await tx('readwrite', (s) => s.delete(key)); } catch { /* ignore */ }
  }
};

// ---------- Server drafts for logged-in members ----------
// const d = useServerDraft('loan_application', { enabled })
//   d.loaded, d.draft ({ step, data, savedAt } | null), d.save(step, data) (debounced), d.clear(), d.status
export function useServerDraft(kind, { enabled = true, delay = 900 } = {}) {
  const [draft, setDraft] = useState(null);
  const [loaded, setLoaded] = useState(!enabled);
  const [status, setStatus] = useState({ state: 'idle', at: null });
  const timer = useRef(null);
  const latest = useRef(null);

  useEffect(() => {
    if (!enabled) return undefined;
    let live = true;
    api('/drafts/' + kind).then((r) => { if (live) { setDraft(r.data); setLoaded(true); } }).catch(() => { if (live) setLoaded(true); });
    return () => { live = false; };
  }, [kind, enabled]);

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    const body = latest.current;
    if (!body) return;
    latest.current = null;
    setStatus({ state: 'saving', at: null });
    try {
      const r = await api('/drafts/' + kind, { method: 'PUT', body });
      setStatus({ state: 'saved', at: r.data ? r.data.savedAt : new Date().toISOString() });
    } catch {
      setStatus({ state: 'error', at: null });
    }
  }, [kind]);

  const save = useCallback((step, data) => {
    if (!enabled) return;
    latest.current = { step, data: stripSecrets(data) };
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, delay);
  }, [enabled, delay, flush]);

  const clear = useCallback(async () => {
    clearTimeout(timer.current);
    latest.current = null;
    setDraft(null);
    setStatus({ state: 'idle', at: null });
    try { await api('/drafts/' + kind, { method: 'DELETE' }); } catch { /* nothing saved */ }
  }, [kind]);

  // Save straight away when the member leaves the page or closes the tab.
  useEffect(() => {
    const onHide = () => { if (latest.current) flush(); };
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onHide);
      if (latest.current) flush();
    };
  }, [flush]);

  return { draft, loaded, save, clear, status, setStatus };
}
