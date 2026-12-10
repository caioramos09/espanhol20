import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { blankState, createSession, next, record, minutesToday } from '../v2/js/session.js';
import { numEs, timeEs } from '../v2/js/gen.js';
import { check } from '../v2/js/check.js';
import { review } from '../v2/js/fsrs.js';

const content = { units: JSON.parse(fs.readFileSync(new URL('../v2/content/units.json', import.meta.url))) };
function rng(seed = 1) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }

// Simula um aluno: cada atividade leva `secs` segundos e acerta com probabilidade `p`.
function simulate(state, { secs = 6, p = 1, start = Date.UTC(2027, 0, 4, 9) } = {}) {
  const r = rng(7), ses = createSession(state, start);
  let now = start, kinds = {}, count = 0;
  for (;;) {
    const ex = next(ses, state, content, now, r);
    if (ex.type === 'end') break;
    kinds[ex.phase + ':' + ex.type] = (kinds[ex.phase + ':' + ex.type] || 0) + 1;
    now += (ex.type === 'dialog' || ex.type === 'reading' ? 40 : secs) * 1000;
    const graded = !['intro', 'dialog', 'reading'].includes(ex.type);
    record(ses, state, ex, graded ? (r() < p ? 3 : 1) : null, now);
    if (++count > 2000) throw new Error('loop');
  }
  return { ses, kinds, count, minutes: (now - start) / 60e3 };
}

test('aluno rápido: a sessão preenche 20 min e avança várias unidades', () => {
  const st = blankState();
  const r = simulate(st, { secs: 4, p: 1 });
  assert.ok(r.minutes >= 20 && r.minutes < 21.5, 'durou ' + r.minutes);
  assert.ok(st.unit.i >= 2, 'unidades: ' + st.unit.i);
  assert.ok(r.kinds['practice:type'] || r.kinds['practice:listen-type'], 'teve prática');
  assert.ok(Object.keys(r.kinds).some(k => k.startsWith('speak')), 'teve fala');
  assert.equal(minutesToday(st, Date.UTC(2027, 0, 4, 9, 30)), 20);
});

test('aluno com dificuldade: menos frases novas, a sessão ainda dura 20 min', () => {
  const fast = blankState(), slow = blankState();
  simulate(fast, { secs: 5, p: 1 });
  simulate(slow, { secs: 5, p: 0.55 });
  assert.ok(Object.keys(slow.cards).length < Object.keys(fast.cards).length);
});

test('conteúdo esgotado: a sessão continua com prática e fala', () => {
  const st = blankState();
  st.unit = { i: content.units.length, pos: 0, stage: 'items' };
  for (const u of content.units.slice(0, 5)) for (const it of u.items) st.cards[it.id] = review(undefined, 3, Date.UTC(2026, 11, 1));
  const r = simulate(st, { secs: 8 });
  assert.ok(r.minutes >= 20);
  assert.equal(r.kinds['new:intro'] || 0, 0);
});

test('dias seguidos: as revisões aparecem no dia seguinte', () => {
  const st = blankState();
  simulate(st, { secs: 5, start: Date.UTC(2027, 0, 4, 9) });
  const r = simulate(st, { secs: 5, start: Date.UTC(2027, 0, 5, 9) });
  assert.ok((r.kinds['review:order'] || 0) + (r.kinds['review:listen-type'] || 0) + (r.kinds['review:type'] || 0) > 10);
});

test('números e horas por extenso', () => {
  assert.equal(numEs(21), 'veintiuno');
  assert.equal(numEs(100), 'cien');
  assert.equal(numEs(115), 'ciento quince');
  assert.equal(numEs(1000), 'mil');
  assert.equal(numEs(21500), 'veintiún mil quinientos');
  assert.equal(numEs(31000), 'treinta y un mil');
  assert.equal(numEs(745), 'setecientos cuarenta y cinco');
  assert.equal(timeEs(1, 0), 'Es la una en punto');
  assert.equal(timeEs(3, 15), 'Son las tres y cuarto');
  assert.equal(timeEs(12, 50), 'Es la una menos diez');
  assert.equal(timeEs(7, 30), 'Son las siete y media');
});

test('correção', () => {
  assert.equal(check('Me llamo Ana', 'Me llamo Ana.').k, 'ok');
  assert.equal(check('Cuantos anos tienes', '¿Cuántos años tienes?').k, 'acento');
  assert.equal(check('Me lamo Ana', 'Me llamo Ana.').k, 'quase');
  assert.equal(check('Me llamo', 'Me llamo Ana.').k, 'erro');
  assert.equal(check('', 'Hola').k, 'vazio');
});
