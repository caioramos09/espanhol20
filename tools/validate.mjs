// Validação do conteúdo: formato, tamanho, pontuação, repetição. Usada pelo gerador e pelos testes.
export const normES = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zñ ]/g, ' ').replace(/\s+/g, ' ').trim();
const words = s => s.trim().split(/\s+/).length;

export function validateUnit(u, seen = new Set()) {
  const e = [];
  if (u.items.length < 12 || u.items.length > 16) e.push(`items: ${u.items.length} (esperado 15)`);
  const mine = new Set();
  u.items.forEach((it, i) => {
    const n = normES(it.es);
    if (words(it.es) < 2 || words(it.es) > 18) e.push(`item ${i}: ${words(it.es)} palavras`);
    if (!/[.!?…]$/.test(it.es.trim())) e.push(`item ${i}: sem pontuação final`);
    if (/\?$/.test(it.es.trim()) && !it.es.includes('¿')) e.push(`item ${i}: falta ¿`);
    if (!it.pt.trim()) e.push(`item ${i}: sem tradução`);
    if (it.note.length > 160) e.push(`item ${i}: nota longa`);
    if (seen.has(n)) e.push(`item ${i}: frase repetida do curso ("${it.es}")`);
    if (mine.has(n)) e.push(`item ${i}: repetida na unidade`);
    mine.add(n);
  });
  if (u.dialog.length < 6 || u.dialog.length > 14) e.push(`dialog: ${u.dialog.length} falas`);
  if (new Set(u.dialog.map(l => l.w)).size < 2) e.push('dialog: precisa de pelo menos 2 personagens');
  u.dialog.forEach((l, i) => { if (!l.es.trim() || !l.pt.trim()) e.push(`fala ${i} vazia`); });
  if (u.quiz.length < 2 || u.quiz.length > 4) e.push(`quiz: ${u.quiz.length}`);
  u.quiz.forEach((q, i) => { if (q.opts.length !== 3) e.push(`quiz ${i}: ${q.opts.length} opções`); if (!(q.k >= 0 && q.k <= 2)) e.push(`quiz ${i}: k=${q.k}`); });
  if (u.speak.length < 2) e.push(`speak: ${u.speak.length}`);
  const rw = words(u.reading?.es || '');
  if (rw < 80 || rw > 230) e.push(`reading: ${rw} palavras`);
  return e;
}
