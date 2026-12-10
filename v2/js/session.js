// Planejador da sessão: a aula dura um tempo fixo (padrão 20 min) e nunca fica sem atividade.
// Fases (fração acumulada do tempo): revisão 30%, novo 55%, prática 80%, fala 100%.
// Se uma fase fica sem material, a seguinte começa antes e herda o tempo.
import { review, DAY } from './fsrs.js';
import { pick, shuffle, numberEx, timeEx, conjEx, dictationEx, produceEx, orderEx, clozeEx, shadowEx } from './gen.js';

export const PHASES = [
  { k: 'review', n: 'Revisão', end: 0.30 },
  { k: 'new', n: 'Novo', end: 0.55 },
  { k: 'practice', n: 'Prática', end: 0.80 },
  { k: 'speak', n: 'Fala', end: 1 },
];
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const blankState = () => ({
  v: 2, cards: {}, unit: { i: 0, pos: 0, stage: 'items' }, log: {}, recent: [],
  settings: { minutes: 20, rate: 0.95, accent: 'es-MX', dialogVoices: 'auto' }, created: Date.now(), updated: 0,
});

/** Nível de desafio pelo acerto recente: 0 fácil, 1 normal, 2 difícil. */
export function level(state) {
  const r = state.recent.slice(-20);
  if (r.length < 8) return 1;
  const acc = r.reduce((a, b) => a + b, 0) / r.length;
  return acc < 0.75 ? 0 : acc > 0.9 ? 2 : 1;
}
const NEW_CAP = [12, 24, 45];
const unitNumber = state => state.unit.i + 1;
const learned = state => Object.keys(state.cards);

export function createSession(state, now = Date.now()) {
  return { t0: now, T: state.settings.minutes * 60e3, phase: 0, n: 0, ok: 0, newCount: 0, retry: [], since: 0, seen: new Set(), lastKinds: [], logged: now };
}
export const elapsed = (ses, now) => now - ses.t0;
export const phaseOf = ses => PHASES[ses.phase];

/** Próximo exercício, ou {type:'end'} quando o tempo acabou. */
export function next(ses, state, content, now = Date.now(), rnd = Math.random) {
  if (elapsed(ses, now) >= ses.T) return { type: 'end' };
  // Erros voltam depois de 3 outras atividades, em qualquer fase.
  if (ses.retry.length && ses.since >= 3) {
    const id = ses.retry.shift(); ses.since = 0;
    const it = itemById(content, id);
    if (it) return tag(ses, produceEx(it), true);
  }
  for (;;) {
    const ph = PHASES[ses.phase];
    const late = elapsed(ses, now) >= ph.end * ses.T;
    const ex = late && ses.phase < PHASES.length - 1 ? null : fromPhase(ph.k, ses, state, content, now, rnd);
    if (ex) return tag(ses, ex);
    if (ses.phase === PHASES.length - 1) return { type: 'end' };
    ses.phase++;
  }
}
const tag = (ses, ex, retry = false) => { ex.phase = PHASES[ses.phase].k; ex.retry = retry; ses.since++; return ex; };

function fromPhase(k, ses, state, content, now, rnd) {
  const lv = level(state);
  if (k === 'review') {
    const due = Object.entries(state.cards).filter(([id, c]) => c.due <= now && !ses.seen.has(id)).sort((a, b) => a[1].due - b[1].due);
    if (!due.length) return null;
    const [id, c] = due[0]; ses.seen.add(id);
    const it = itemById(content, id); if (!it) return fromPhase(k, ses, state, content, now, rnd);
    const hard = (c.s || 0) + lv * 3; // nível alto → exercício mais exigente
    return hard < 3 ? (rnd() < 0.5 ? orderEx(it, rnd) : dictationEx(it)) : hard < 8 ? (rnd() < 0.5 ? clozeEx(it, rnd) : dictationEx(it)) : produceEx(it);
  }
  if (k === 'new') {
    if (ses.newCount >= NEW_CAP[lv]) return null;
    return newStep(ses, state, content, rnd);
  }
  if (k === 'practice') {
    const kinds = ['item', 'conj', 'item', 'num', 'item', 'conj'];
    const kind = kinds[ses.n % kinds.length];
    const n = unitNumber(state);
    if (kind === 'conj') { const e = conjEx(n, rnd); if (e) return e; }
    if (kind === 'num' && n >= 5) return rnd() < 0.5 ? numberEx(n, rnd) : timeEx(rnd);
    const ids = weakest(state, now, 12);
    if (!ids.length) return n >= 5 ? numberEx(n, rnd) : conjEx(Math.max(n, 4), rnd);
    const it = itemById(content, pick(ids, rnd));
    return lv === 0 ? (rnd() < 0.5 ? orderEx(it, rnd) : clozeEx(it, rnd)) : pick([dictationEx, produceEx, x => clozeEx(x, rnd)], rnd)(it);
  }
  if (k === 'speak') {
    const doneUnits = content.units.slice(0, Math.max(1, state.unit.i));
    const u = pick(doneUnits, rnd);
    if (ses.n % 2 === 0 && u.speak?.length) { const s = pick(u.speak, rnd); return { type: 'speak', kind: 'conversa', prompt: s.prompt, model: s.model }; }
    const ids = learned(state);
    if (ids.length && rnd() < 0.6) return shadowEx(itemById(content, pick(ids, rnd)));
    const line = pick(u.dialog, rnd);
    return shadowEx({ es: line.es, pt: line.pt }, line.w);
  }
}

// Fluxo de uma unidade nova: apresentar 3 frases → praticar as 3 → ... → diálogo + perguntas → leitura.
function newStep(ses, state, content, rnd) {
  const U = state.unit, unit = content.units[U.i];
  if (!unit) return null; // acabou o conteúdo: a prática assume
  if (U.stage === 'items') {
    if (U.check?.length) { const id = U.check.shift(); ses.newCount++; return orderEx(itemById(content, id), rnd); }
    if (U.pos < unit.items.length) {
      const it = unit.items[U.pos++];
      (U.chunk = U.chunk || []).push(it.id);
      if (U.chunk.length === 3 || U.pos === unit.items.length) { U.check = shuffle(U.chunk, rnd); U.chunk = []; }
      return { type: 'intro', kind: 'nova frase', item: it.id, es: it.es, pt: it.pt, note: it.note, audio: it.es, unit: unit.n, title: unit.title };
    }
    U.stage = 'dialog';
  }
  if (U.stage === 'dialog') { U.stage = 'quiz'; U.q = 0; return { type: 'dialog', kind: 'diálogo', lines: unit.dialog, title: unit.title }; }
  if (U.stage === 'quiz') {
    if (U.q < unit.quiz.length) { const q = unit.quiz[U.q++]; return { type: 'choice', kind: 'compreensão', prompt: q.q, opts: q.opts, answer: q.k }; }
    U.stage = 'reading';
  }
  if (U.stage === 'reading') {
    U.stage = 'done';
    if (unit.reading) return { type: 'reading', kind: 'leitura', es: unit.reading.es, pt: unit.reading.pt, title: unit.title };
  }
  // Unidade concluída: avança para a próxima.
  state.unit = { i: U.i + 1, pos: 0, stage: 'items', doneAt: Date.now() };
  (state.doneUnits = state.doneUnits || []).push(unit.n);
  return newStep(ses, state, content, rnd);
}

/** Frases mais frágeis (menor estabilidade), para a prática. */
function weakest(state, now, n) {
  return Object.entries(state.cards).sort((a, b) => (a[1].s || 0) - (b[1].s || 0) || b[1].lapses - a[1].lapses).slice(0, n).map(([id]) => id);
}

let index = null;
export function itemById(content, id) {
  if (!index || index.c !== content) {
    index = { c: content, m: new Map() };
    for (const u of content.units) for (const it of u.items) index.m.set(it.id, it);
  }
  return index.m.get(id);
}

/**
 * Registra o resultado. grade: 1 errei, 2 difícil, 3 bom, 4 fácil (ou null para atividades sem nota).
 * Só a revisão e o primeiro contato mexem na agenda; na prática, só o erro conta.
 */
export function record(ses, state, ex, grade, now = Date.now()) {
  // tempo de estudo: acumula a cada atividade (não se perde se o app fechar)
  const d = today(new Date(now)), L = (state.log[d] = state.log[d] || { ms: 0, n: 0, ok: 0 });
  L.ms += Math.min(now - ses.logged, 3 * 60e3); ses.logged = now;
  if (grade == null) return;
  const ok = grade >= 3 ? 1 : 0;
  ses.n++; ses.ok += ok; L.n++; L.ok += ok;
  state.recent.push(ok); if (state.recent.length > 50) state.recent.shift();
  if (!ex.item) return;
  const c = state.cards[ex.item];
  const counts = !c || ex.phase === 'review' || grade === 1;
  // Primeiro contato (ordenar logo após ver a frase) é reconhecimento: nota máxima 2 → volta amanhã.
  const g = !c && ex.phase === 'new' ? Math.min(grade, 2) : grade;
  if (counts && !(ex.retry && c && c.last > ses.t0)) state.cards[ex.item] = review(c, g, now);
  if (grade === 1) ses.retry.push(ex.item);
}
export const minutesToday = (state, now = Date.now()) => Math.round((state.log[today(new Date(now))]?.ms || 0) / 60e3);
export { DAY };
