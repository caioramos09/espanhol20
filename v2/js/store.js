// Armazenamento: IndexedDB (principal) + cópia em localStorage (reserva) + pedido de armazenamento persistente.
import { blankState } from './session.js';
import { DAY } from './fsrs.js';

const DB = 'espanhol20', OS = 'kv', KEY = 'state', LS = 'espanhol20.v2';
let dbp = null;
const open = () => dbp || (dbp = new Promise((res, rej) => {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(OS);
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
}));
const tx = async (mode, fn) => {
  const db = await open();
  return new Promise((res, rej) => { const t = db.transaction(OS, mode); const q = fn(t.objectStore(OS)); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); });
};

export async function load() {
  let s = null;
  try { s = await tx('readonly', o => o.get(KEY)); } catch (e) { /* sem IndexedDB */ }
  if (!s) try { s = JSON.parse(localStorage.getItem(LS)); } catch (e) { /* vazio */ }
  const b = blankState();
  return s ? { ...b, ...s, settings: { ...b.settings, ...s.settings }, unit: { ...b.unit, ...s.unit } } : b;
}
let pending = null;
export async function save(state) {
  state.updated = Date.now();
  const copy = JSON.parse(JSON.stringify(state));
  try { localStorage.setItem(LS, JSON.stringify(copy)); } catch (e) { /* cheio */ }
  pending = (pending || Promise.resolve()).then(() => tx('readwrite', o => o.put(copy, KEY))).catch(() => {});
  return pending;
}
/** Pede ao navegador para não apagar os dados (no iPhone vale para o app instalado na tela inicial). */
export async function persist() {
  try { return navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; } catch (e) { return false; }
}

/* ---------- Backup ---------- */
export const toCode = s => btoa(unescape(encodeURIComponent(JSON.stringify(s))));
export const fromCode = c => JSON.parse(decodeURIComponent(escape(atob(c.trim()))));

/** Aceita backup da v2 ou código da v1 (converte o progresso). */
export function importBackup(code) {
  const o = fromCode(code);
  if (o.v === 2) return { ...blankState(), ...o };
  // v1: {lesson, cards:{'l-c':{due,ease,ivl,lapses,reps}}, days, acc, set}
  const s = blankState();
  s.unit = { i: o.lesson || 0, pos: 0, stage: 'items' };
  for (const [id, c] of Object.entries(o.cards || {})) {
    const [l, i] = id.split('-').map(Number);
    const ivl = Math.max(1, c.ivl || 1);
    s.cards[`u${l + 1}.${i}`] = { s: ivl, d: Math.min(10, Math.max(1, 10 - ((c.ease || 2.5) - 1.3) * 4.5)), reps: c.reps || 1, lapses: c.lapses || 0, due: c.due, last: c.due - ivl * DAY };
  }
  for (const [d, m] of Object.entries(o.days || {})) s.log[d] = { ms: m * 60e3, n: o.acc?.[d]?.n || 0, ok: o.acc?.[d]?.ok || 0 };
  if (o.set) s.settings = { ...s.settings, rate: o.set.rate || s.settings.rate, accent: o.set.accent || s.settings.accent };
  s.doneUnits = Array.from({ length: s.unit.i }, (_, k) => k + 1);
  return s;
}
