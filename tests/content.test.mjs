// Todas as unidades publicadas passam no validador (as antigas, 1–70, com regras mais frouxas).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { validateUnit, normES } from '../tools/validate.mjs';

const units = JSON.parse(fs.readFileSync(new URL('../v2/content/units.json', import.meta.url)));

test('unidades numeradas em sequência, ids únicos', () => {
  units.forEach((u, i) => assert.equal(u.n, i + 1));
  const ids = units.flatMap(u => u.items.map(i => i.id));
  assert.equal(new Set(ids).size, ids.length);
});

test('unidades geradas (71+) passam na validação completa', () => {
  const seen = new Set();
  for (const u of units) {
    if (u.n > 70) assert.deepEqual(validateUnit(u, seen), [], `unidade ${u.n}`);
    for (const it of u.items) seen.add(normES(it.es));
  }
});

test('todas as unidades têm o mínimo para a sessão funcionar', () => {
  for (const u of units) {
    assert.ok(u.items.length >= 5, `unidade ${u.n}: poucas frases`);
    assert.ok(u.dialog.length >= 4, `unidade ${u.n}: diálogo curto`);
    for (const q of u.quiz) assert.ok(q.k >= 0 && q.k < q.opts.length, `unidade ${u.n}: quiz inválido`);
  }
});
