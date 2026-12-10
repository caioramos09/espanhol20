// Converte o conteúdo da v1 (index.html + lessons*.js + vocab.js) para v2/content/*.json
// Uso: node tools/convert.mjs
import fs from 'node:fs';
import vm from 'node:vm';

const root = new URL('..', import.meta.url).pathname;
const read = f => fs.readFileSync(root + f, 'utf8');
const html = read('index.html');
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext('var RAW=' + html.match(/const RAW=(\[[\s\S]*?\n\]);/)[1], ctx);
for (const f of ['lessons21.js', 'lessons41.js', 'lessons61.js', 'vocab.js']) vm.runInContext(read(f), ctx);
vm.runInContext('var FF=' + html.match(/const FF=(\[[\s\S]*?\]\]);/)[1], ctx);

const raw = ctx.RAW.concat(ctx.window.RAW2);
const units = raw.map((r, u) => ({
  id: 'u' + (u + 1),
  n: u + 1,
  title: r.t,
  items: r.c.trim().split('\n').map((x, i) => {
    const [es, pt, note] = x.split('|');
    return { id: `u${u + 1}.${i}`, es: es.trim(), pt: pt.trim(), note: (note || '').trim() };
  }),
  dialog: r.d.trim().split('\n').map(x => { const [w, es, pt] = x.split('|'); return { w, es, pt }; }),
  quiz: r.q.map(([q, a, b, c, k]) => ({ q, opts: [a, b, c], k })),
  speak: r.s.map(([prompt, model]) => ({ prompt, model })),
  reading: r.r ? { es: r.r.split('|')[0], pt: r.r.split('|')[1] } : null,
}));
const vocab = ctx.window.VOC.map((d, k) => ({
  id: 'd' + k, unlock: d.u, title: d.n,
  words: d.w.map(([img, es, pt], i) => ({ id: `v${k}.${i}`, img, es, pt })),
}));
fs.writeFileSync(root + 'v2/content/units.json', JSON.stringify(units));
fs.writeFileSync(root + 'v2/content/vocab.json', JSON.stringify(vocab));
fs.writeFileSync(root + 'v2/content/falsos.json', JSON.stringify(ctx.FF));
console.log(units.length, 'unidades,', units.reduce((a, u) => a + u.items.length, 0), 'frases,', vocab.reduce((a, d) => a + d.words.length, 0), 'palavras');
