// Geradores de exercícios que nunca se esgotam: números, horas, conjugação e
// variações (ditado, lacuna, ordenar) das frases que o aluno já aprendeu.
import { conj, PERSONS, TENSES, unlockedTenses, unlockedVerbs } from './verbs.js';
import { norm } from './check.js';

export const pick = (a, rnd = Math.random) => a[Math.floor(rnd() * a.length)];
export const shuffle = (a, rnd = Math.random) => {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

const U = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince',
  'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis',
  'veintisiete', 'veintiocho', 'veintinueve'];
const T = { 30: 'treinta', 40: 'cuarenta', 50: 'cincuenta', 60: 'sesenta', 70: 'setenta', 80: 'ochenta', 90: 'noventa' };
const C = { 1: 'ciento', 2: 'doscientos', 3: 'trescientos', 4: 'cuatrocientos', 5: 'quinientos', 6: 'seiscientos', 7: 'setecientos', 8: 'ochocientos', 9: 'novecientos' };
function under1000(n) {
  if (n < 30) return U[n];
  if (n < 100) return T[n - n % 10] + (n % 10 ? ' y ' + U[n % 10] : '');
  if (n === 100) return 'cien';
  return C[Math.floor(n / 100)] + (n % 100 ? ' ' + under1000(n % 100) : '');
}
/** Número por extenso (0–999.999). "uno" vira "un" antes de "mil". */
export function numEs(n) {
  if (n < 1000) return under1000(n);
  const k = Math.floor(n / 1000), r = n % 1000;
  const ks = k === 1 ? 'mil' : under1000(k).replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un') + ' mil';
  return ks + (r ? ' ' + under1000(r) : '');
}
/** Horas faladas: "Son las tres y cuarto", "Es la una menos diez". */
export function timeEs(h, m) {
  let hh = h % 12 || 12, mm = m, menos = false;
  if (m > 30) { hh = (hh % 12) + 1; mm = 60 - m; menos = true; }
  const hs = hh === 1 ? 'Es la una' : 'Son las ' + under1000(hh);
  if (mm === 0) return hs + ' en punto';
  const ms = mm === 15 ? 'cuarto' : mm === 30 ? 'media' : under1000(mm);
  return hs + (menos ? ' menos ' : ' y ') + ms;
}

/* ---------- Exercícios ---------- */
// Cada exercício: {type, prompt, answer, audio?, item?, meta}
export function numberEx(level, rnd = Math.random) {
  const max = level < 10 ? 100 : level < 39 ? 1000 : 100000;
  const n = Math.floor(rnd() * max);
  return { type: 'listen-type', kind: 'número', prompt: 'Escreva o número que você ouvir (em algarismos).', audio: numEs(n), answer: String(n), reveal: numEs(n), digits: true };
}
export function timeEx(rnd = Math.random) {
  const h = 1 + Math.floor(rnd() * 12), m = pick([0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55], rnd);
  const s = timeEs(h, m);
  return { type: 'listen-type', kind: 'horas', prompt: 'Que horas são? Escreva no formato 3:15.', audio: s + '.', answer: `${h}:${String(m).padStart(2, '0')}`, reveal: s, digits: true };
}
export function conjEx(level, rnd = Math.random) {
  const ts = unlockedTenses(level), vs = unlockedVerbs(level);
  if (!ts.length || !vs.length) return null;
  const t = pick(ts, rnd), v = pick(vs, rnd), p = Math.floor(rnd() * 5);
  const a = conj(v.v, t, p);
  return { type: 'type', kind: 'conjugação', prompt: `${v.v} · ${PERSONS[p]}`, sub: `${TENSES[t].n} — ${v.pt}`, answer: a, audio: a, short: true };
}

/** Ditado: ouvir a frase e escrever. */
export const dictationEx = it => ({ type: 'listen-type', kind: 'ditado', prompt: 'Escreva o que você ouvir.', audio: it.es, answer: it.es, item: it.id, pt: it.pt });
/** Produção: ler em português, dizer/escrever em espanhol. */
export const produceEx = it => ({ type: 'type', kind: 'tradução', prompt: it.pt, sub: 'Diga ou escreva em espanhol', answer: it.es, audio: it.es, item: it.id, note: it.note, speak: true });
/** Ordenar palavras. */
export function orderEx(it, rnd = Math.random) {
  const words = it.es.split(' ');
  if (words.length < 3) return produceEx(it);
  let tiles = shuffle(words, rnd);
  if (tiles.join(' ') === words.join(' ')) tiles = tiles.reverse();
  return { type: 'order', kind: 'ordenar', prompt: it.pt, tiles, answer: it.es, audio: it.es, item: it.id };
}
/** Lacuna: esconde a palavra mais "difícil" (a mais longa que não é artigo). */
export function clozeEx(it, rnd = Math.random) {
  const words = it.es.split(' ');
  const cands = words.map((w, i) => ({ w, i, n: norm(w) })).filter(x => x.n.length > 3);
  if (!cands.length) return produceEx(it);
  const c = pick(cands, rnd);
  const shown = words.map((w, i) => i === c.i ? w.replace(/[\p{L}]+/u, '____') : w).join(' ');
  return { type: 'type', kind: 'lacuna', prompt: shown, sub: it.pt, answer: norm(c.w), full: it.es, audio: it.es, item: it.id, short: true };
}
export const shadowEx = (it, w) => ({ type: 'shadow', kind: 'repetir', prompt: it.es, pt: it.pt, answer: it.es, audio: it.es, voice: w || 'A', item: it.id });
