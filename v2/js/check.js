// Correção de respostas: normaliza, compara palavra a palavra e classifica.
export const norm = s => (s || '').toLowerCase()
  .replace(/[¿?¡!.,;:"“”'‘’«»…()\-–—]/g, ' ').replace(/\s+/g, ' ').trim();
export const strip = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '');

export function lev(a, b) {
  const m = a.length, n = b.length;
  let p = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const c = [i];
    for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    p = c;
  }
  return p[n];
}

/**
 * Classifica a resposta: ok | acento | quase | erro | vazio.
 * Mais rígido que a v1: "quase" só com no máximo 1 erro de digitação a cada 12 letras,
 * e nunca quando falta ou sobra palavra.
 */
export function check(answer, target) {
  const a = norm(answer), t = norm(target);
  if (!a) return { k: 'vazio', diff: diff(a, t) };
  if (a === t) return { k: 'ok', diff: [] };
  if (strip(a) === strip(t)) return { k: 'acento', diff: diff(a, t) };
  const aw = strip(a).split(' '), tw = strip(t).split(' ');
  const typos = lev(strip(a), strip(t));
  const k = aw.length === tw.length && typos <= Math.max(1, Math.floor(t.length / 12)) ? 'quase' : 'erro';
  return { k, diff: diff(a, t) };
}

/** Palavras da resposta certa que o aluno errou ou omitiu (para destacar). */
export function diff(a, t) {
  const aw = new Set(strip(a).split(' '));
  return norm(t).split(' ').map((w, i) => ({ w, i, miss: !aw.has(strip(w)) })).filter(x => x.miss).map(x => x.i);
}

/** Aceita variantes separadas por " / " na resposta-modelo. */
export function checkAny(answer, targets) {
  const order = ['ok', 'acento', 'quase', 'erro', 'vazio'];
  let best = null;
  for (const t of String(targets).split(' / ')) {
    const r = { ...check(answer, t), target: t };
    if (!best || order.indexOf(r.k) < order.indexOf(best.k)) best = r;
  }
  return best;
}
