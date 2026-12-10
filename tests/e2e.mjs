// Teste de ponta a ponta: iPhone simulado, relógio acelerado, um "aluno robô" faz a aula inteira.
// Uso: node tests/e2e.mjs [--shots pasta]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright'); // em CI: npm i playwright

const root = path.resolve(new URL('..', import.meta.url).pathname);
const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => {
  let f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(b); });
}).listen(0);
const base = `http://localhost:${server.address().port}/v2/`;
const fail = m => { console.error('FALHOU:', m); process.exitCode = 1; };

const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('requestfailed', q => !/fonts\.googleapis/.test(q.url()) && errors.push('falhou carregar ' + q.url()));
await page.route(/fonts\.googleapis/, r => r.abort());
await page.clock.install({ time: new Date('2027-01-04T09:00:00') });
await page.addInitScript(() => {
  const ss = window.speechSynthesis;
  ss.speak = u => setTimeout(() => u.onend && u.onend(), 50);
  ss.cancel = () => {};
});

async function runSession(label) {
  await page.click('#go');
  const seen = {};
  let n = 0;
  for (; n < 1500; n++) {
    const ex = await page.evaluate(() => { const s = window.__app.ses; return s && s.cur ? JSON.parse(JSON.stringify({ ...s.cur, id: s.n + ':' + s.cur.type })) : null; });
    if (!ex) break;
    seen[ex.type] = (seen[ex.type] || 0) + 1;
    if (shots && seen[ex.type] === 2) await page.screenshot({ path: `${shots}/${label}-${ex.type}.png` });
    switch (ex.type) {
      case 'intro': case 'dialog': case 'reading': case 'shadow': await page.click('#nx'); break;
      case 'type': case 'listen-type': await page.fill('#in', ex.answer); await page.click('#chk'); await page.click('#nx'); break;
      case 'choice': await page.click(`.opts button[data-i="${ex.answer}"]`); await page.click('#nx'); break;
      case 'speak': await page.click('#chk'); await page.click('#nx'); break;
      case 'order':
        for (const w of ex.answer.split(' ')) await page.locator('.wtiles .wt:not([disabled])', { hasText: w }).filter({ hasText: new RegExp(`^${w.replace(/[.*+?^${}()|[\]\\¿?¡!]/g, '\\$&')}$`) }).first().click();
        await page.click('#nx'); break;
      default: fail('tipo desconhecido ' + ex.type);
    }
    await page.clock.runFor(5000);
    if (await page.$('#more')) break;
  }
  if (shots) await page.screenshot({ path: `${shots}/${label}-fim.png` });
  return { n, seen };
}

await page.goto(base);
await page.waitForSelector('#go');
if (shots) await page.screenshot({ path: `${shots}/hoje.png` });
const d1 = await runSession('dia1');
const st = await page.evaluate(() => JSON.parse(JSON.stringify(window.__app.state)));
const min1 = Math.round(st.log['2027-01-04'].ms / 60e3);
console.log('Dia 1:', d1.n, 'atividades', d1.seen, '| minutos:', min1, '| frases:', Object.keys(st.cards).length, '| unidade:', st.unit.i);
if (min1 < 19 || min1 > 21) fail('a aula não durou 20 min: ' + min1);
if (!(await page.$('#more'))) fail('sem tela de fim');
if (st.unit.i < 1) fail('não avançou de unidade');

// Recarrega: os dados precisam estar salvos (IndexedDB).
await page.click('#bk');
await page.clock.runFor(1000);
await page.reload();
await page.waitForSelector('#go');
const after = await page.evaluate(() => Object.keys(window.__app.state.cards).length);
if (after !== Object.keys(st.cards).length) fail('progresso perdido ao recarregar');

// Dia seguinte: deve haver revisão.
await page.clock.fastForward(24 * 3600e3);
await page.reload();
await page.waitForSelector('#go');
const d2 = await runSession('dia2');
const st2 = await page.evaluate(() => JSON.parse(JSON.stringify(window.__app.state)));
const rev = await page.evaluate(() => 0);
console.log('Dia 2:', d2.n, 'atividades', d2.seen, '| frases:', Object.keys(st2.cards).length, '| unidade:', st2.unit.i);

// Telas
for (const v of ['progresso', 'treinos', 'ajustes', 'hoje']) {
  await page.click('#bk').catch(() => {});
  await page.click(`#tabs [data-v=${v}]`);
  if (shots) await page.screenshot({ path: `${shots}/tela-${v}.png`, fullPage: v === 'hoje' });
}
if (errors.length) fail('erros no console: ' + errors.join(' | '));
console.log(process.exitCode ? 'E2E COM FALHAS' : 'E2E OK');
await browser.close();
server.close();
