// Interface: telas, sessão e exercícios.
import * as store from './store.js';
import * as voice from './speech.js';
import { checkAny, check, norm } from './check.js';
import { PHASES, createSession, next, record, minutesToday, today, level, itemById } from './session.js';
import { gradeFrom } from './fsrs.js';
import { conjEx, numberEx, timeEx } from './gen.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ICON = {
  spk: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 10v4h4l5 4V6L8 10H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>',
  slow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 16c0-4 4-7 8-7s7 3 7 6H3zM18 15l3-2"/><circle cx="19" cy="9" r="2"/></svg>',
  mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg>',
};
const app = $('#app');
let S, C, view = 'hoje', Ses = null, clock = null;

/* ---------- Início ---------- */
async function boot() {
  const [units, vocab, falsos] = await Promise.all(['units', 'vocab', 'falsos'].map(f => fetch(`content/${f}.json`).then(r => r.json())));
  C = { units, vocab, falsos };
  S = await store.load();
  applyVoice();
  store.persist();
  $$('#tabs button').forEach(b => b.onclick = () => { if (Ses) return; view = b.dataset.v; render(); });
  render();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
const applyVoice = () => { voice.settings.rate = S.settings.rate; voice.settings.accent = S.settings.accent; };
const save = () => store.save(S);

function render() {
  document.body.classList.toggle('ses', !!Ses);
  $$('#tabs button').forEach(b => b.setAttribute('aria-current', b.dataset.v === view));
  ({ hoje: vHoje, progresso: vProgresso, treinos: vTreinos, ajustes: vAjustes })[view]();
  window.scrollTo(0, 0);
}

/* ---------- Hoje ---------- */
function streak() {
  let n = 0; const d = new Date();
  if (!S.log[today(d)]?.ms) d.setDate(d.getDate() - 1);
  while (S.log[today(d)]?.ms >= 60e3) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function acc7() {
  let n = 0, ok = 0; const d = new Date();
  for (let i = 0; i < 7; i++) { const l = S.log[today(d)]; if (l) { n += l.n; ok += l.ok; } d.setDate(d.getDate() - 1); }
  return n ? Math.round(ok / n * 100) : null;
}
function ring(min, goal) {
  const r = 52, c = 2 * Math.PI * r, f = Math.min(1, min / goal);
  return `<svg viewBox="0 0 120 120" role="img" aria-label="${min} de ${goal} minutos hoje"><circle cx="60" cy="60" r="${r}" fill="none" stroke="rgba(255,255,255,.2)" stroke-width="12"/>
  <circle class="seg" cx="60" cy="60" r="${r}" fill="none" stroke="var(--saf)" stroke-width="12" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - f)}" transform="rotate(-90 60 60)"/>
  <text x="60" y="58" text-anchor="middle" fill="#fff" font-family="Archivo,Inter,sans-serif" font-weight="800" font-size="30">${min}</text><text x="60" y="78" text-anchor="middle" fill="#fff" opacity=".8" font-size="11">de ${goal} min</text></svg>`;
}
function heat() {
  const d = new Date(); d.setDate(d.getDate() - 7 * 12 + 1 - ((d.getDay() + 6) % 7) + 6);
  let h = '';
  for (let i = 0; i < 84; i++) {
    const k = today(d), m = (S.log[k]?.ms || 0) / 60e3;
    h += `<i class="${m >= 20 ? 'l3' : m >= 10 ? 'l2' : m > 0 ? 'l1' : ''} ${k === today() ? 't' : ''}" title="${k}: ${Math.round(m)} min"></i>`;
    d.setDate(d.getDate() + 1);
  }
  return h;
}
function vHoje() {
  const min = minutesToday(S), goal = S.settings.minutes, unit = C.units[S.unit.i];
  const due = Object.values(S.cards).filter(c => c.due <= Date.now()).length;
  const done = min >= goal;
  app.innerHTML = `<section class="band hero"><div class="wrap">
  <h1>Español en 20</h1>
  <ul class="plan">${PHASES.map((p, i) => `<li style="--c:${['var(--sky)', 'var(--saf)', '#fff', 'var(--cor)'][i]}"><b></b>${p.n}<span>${[
    due ? `${due} frases` : 'nada vencido', unit ? `unidade ${unit.n}` : 'conteúdo concluído', 'ditado, verbos, números', 'repetir e responder'][i]}</span></li>`).join('')}</ul>
  <button class="cta go" id="go">${done ? 'Mais 10 minutos' : min ? `Continuar · faltam ${goal - min} min` : `Começar · ${goal} min`}</button>
  <div class="ring">${ring(min, goal)}</div></div></section>
  <section class="band"><div class="wrap">
  <p class="lesson">${unit ? `Próxima unidade: <b>${unit.n}. ${esc(unit.title)}</b>` : 'Você concluiu todas as unidades disponíveis. A sessão segue com revisão e prática.'}</p>
  <div class="stats"><div class="stat"><b>${streak()}</b><span>dias seguidos</span></div><div class="stat"><b>${Object.keys(S.cards).length}</b><span>frases aprendidas</span></div>
  <div class="stat"><b>${S.unit.i}/${C.units.length}</b><span>unidades</span></div><div class="stat"><b>${acc7() ?? '–'}${acc7() != null ? '%' : ''}</b><span>acerto em 7 dias</span></div></div>
  <h2>Últimas 12 semanas</h2><div class="heat">${heat()}</div>
  <p class="legend">A aula dura ${goal} minutos e se ajusta ao seu ritmo: acertando muito, vem mais conteúdo novo e exercícios mais difíceis.</p>
  </div></section>`;
  $('#go').onclick = () => start(done ? 10 : Math.max(5, goal - min));
}

/* ---------- Sessão ---------- */
function start(minutes) {
  voice.stop();
  Ses = createSession(S); Ses.T = minutes * 60e3;
  render0(); step();
}
function render0() {
  document.body.classList.add('ses');
  app.innerHTML = `<div class="shead"><div class="row"><button class="x" id="quit" aria-label="Sair">${ICON.x}</button>
  <div class="segs">${PHASES.map((p, i) => `<div data-p="${i}">${p.n}</div>`).join('')}</div><span class="clock" id="clock"></span></div></div><div class="stage" id="stage"></div>`;
  $('#quit').onclick = quit;
  clearInterval(clock); clock = setInterval(tick, 1000); tick();
}
function tick() {
  if (!Ses) return;
  const left = Math.max(0, Ses.T - (Date.now() - Ses.t0)), s = Math.ceil(left / 1000);
  $('#clock') && ($('#clock').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
  $$('.segs div').forEach((d, i) => { d.classList.toggle('on', i === Ses.phase); d.classList.toggle('done', i < Ses.phase); });
}
function quit() {
  voice.stop();
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div><h3>Sair da aula?</h3><p>O tempo e tudo o que você já fez ficam salvos.</p><div class="row"><button class="ghost" id="st">Continuar</button><button class="cta" id="ex">Sair</button></div></div>`;
  document.body.append(m);
  m.querySelector('#st').onclick = () => m.remove();
  m.querySelector('#ex').onclick = () => { m.remove(); record(Ses, S, {}, null); save(); end(); };
}
function end(summary) {
  clearInterval(clock); voice.stop();
  const ses = Ses; Ses = null;
  if (!summary) { view = 'hoje'; return render(); }
  const min = Math.round((Date.now() - ses.t0) / 60e3);
  document.body.classList.add('ses');
  app.innerHTML = `<div class="stage"><div class="qcard"><h1>¡Muy bien!</h1>
  <div class="sum"><div class="stat"><b>${min}</b><span>minutos</span></div><div class="stat"><b>${ses.n ? Math.round(ses.ok / ses.n * 100) : 0}%</b><span>de acertos</span></div><div class="stat"><b>${ses.newCount}</b><span>frases novas</span></div></div>
  <p class="hint">${['Hoje foi puxado: amanhã a aula vem com mais revisão.', 'Bom ritmo. Amanhã tem revisão do que entrou hoje.', 'Você está voando: amanhã a aula vem mais difícil.'][level(S)]}</p></div>
  <div class="act"><button class="cta" id="more">Mais 10 minutos</button><button class="ghost" id="bk" style="width:100%">Encerrar</button></div></div>`;
  $('#more').onclick = () => start(10);
  $('#bk').onclick = () => { document.body.classList.remove('ses'); view = 'hoje'; render(); };
}
function step() {
  const ex = next(Ses, S, C);
  save();
  if (ex.type === 'end') return end(true);
  Ses.cur = ex;
  show(ex, (grade, extra) => {
    record(Ses, S, ex, grade);
    save();
    step();
  }, $('#stage'));
  tick();
}

/* ---------- Exercícios ---------- */
const kindTag = ex => `<span class="kind">${esc(ex.kind)}</span>`;
const btns = ex => `<div class="row2"><button class="ghost" data-say>${ICON.spk} Ouvir</button><button class="ghost" data-slow aria-label="Ouvir devagar">${ICON.slow}</button></div>`;
function bindSay(root, text, who) {
  root.querySelector('[data-say]')?.addEventListener('click', () => voice.speak(text, { who }));
  root.querySelector('[data-slow]')?.addEventListener('click', () => voice.speak(text, { who, slow: true }));
}
function fbHTML(r, ex) {
  const m = { ok: ['ok', 'Perfeito.'], acento: ['mid', 'Quase: confira os acentos.'], quase: ['mid', 'Quase. A forma certa:'], erro: ['bad', 'Ainda não. A resposta:'], vazio: ['bad', 'A resposta:'] }[r.k];
  const target = ex.full || r.target || ex.answer;
  const words = norm(ex.full ? ex.answer : target) === norm(target) ? target.split(' ').map((w, i) => r.diff?.includes(i) ? `<span class="miss">${esc(w)}</span>` : esc(w)).join(' ') : esc(target);
  return `<div class="fb ${m[0]}"><strong>${m[1]}</strong>${r.k !== 'ok' ? `<span class="tg">${ex.full ? esc(ex.full) : words}</span>` : ''}${ex.reveal ? `<span class="hint">${esc(ex.reveal)}</span>` : ''}</div>${ex.note ? `<p class="note">${esc(ex.note)}</p>` : ''}${ex.pt && ex.type === 'listen-type' ? `<p class="hint">${esc(ex.pt)}</p>` : ''}`;
}
/** Botão "Continuar"; com acerto avança sozinho (modo rápido). */
function cont(root, done, grade, auto) {
  const a = root.querySelector('.act');
  a.innerHTML = '<button class="cta" id="nx">Continuar</button>';
  let gone = false;
  const go = () => { if (gone) return; gone = true; done(grade); };
  a.querySelector('#nx').onclick = go;
  a.querySelector('#nx').focus();
  if (auto) setTimeout(() => { if (root.isConnected && root.querySelector('#nx')) go(); }, auto);
}
async function micInto(input, btn) {
  btn.classList.add('on');
  const r = await voice.listen();
  btn.classList.remove('on');
  if (r === 'denied') { toast('Microfone bloqueado: libere em Ajustes do iPhone → Safari → Microfone.'); return null; }
  if (r && r.length) { input.value = r[0]; return r; }
  toast('Não ouvi nada. Tente de novo, mais perto do microfone.');
  return null;
}

export function show(ex, done, root) {
  voice.stop();
  const R = RENDER[ex.type];
  if (!R) return done(null);
  R(ex, done, root);
}
const RENDER = {
  intro(ex, done, root) {
    root.innerHTML = `<div class="qcard">${kindTag(ex)}<span class="unitchip">Unidade ${ex.unit} · ${esc(ex.title)}</span><p class="big es">${esc(ex.es)}</p><p class="pt">${esc(ex.pt)}</p>${ex.note ? `<p class="note">${esc(ex.note)}</p>` : ''}${btns(ex)}<p class="hint">Ouça e repita em voz alta uma vez.</p></div><div class="act"><button class="cta" id="nx">Entendi</button></div>`;
    bindSay(root, ex.audio); voice.speak(ex.audio);
    root.querySelector('#nx').onclick = () => done(null);
  },
  type(ex, done, root) {
    const mic = voice.canListen();
    root.innerHTML = `<div class="qcard">${kindTag(ex)}<p class="${ex.short ? 'big es' : 'pt big'}">${esc(ex.prompt)}</p>${ex.sub ? `<p class="sub">${esc(ex.sub)}</p>` : ''}
    <div class="ans">${mic && !ex.short ? `<button class="mic" id="mic" aria-label="Falar">${ICON.mic}</button>` : ''}<input id="in" autocomplete="off" autocapitalize="off" spellcheck="false" lang="es" placeholder="${mic && !ex.short ? 'Fale ou escreva' : 'Escreva'}"></div><div id="fb"></div></div>
    <div class="act"><button class="cta" id="chk">Conferir</button></div>`;
    const inp = root.querySelector('#in');
    if (!mic || ex.short) inp.focus();
    let alts = null;
    root.querySelector('#mic')?.addEventListener('click', async e => { alts = await micInto(inp, e.currentTarget); if (alts) submit(); });
    const submit = () => {
      let r = checkAny(inp.value, ex.answer);
      if (alts) for (const a of alts) { const r2 = checkAny(a, ex.answer); if (['ok', 'acento'].includes(r2.k) && r.k !== 'ok') { r = r2; inp.value = a; } }
      if (alts && r.k === 'acento') r = { ...r, k: 'ok' }; // falando, acento não conta
      inp.disabled = true;
      root.querySelector('#fb').innerHTML = fbHTML(r, ex);
      voice.speak(ex.audio || ex.answer);
      cont(root, done, gradeFrom(r.k), r.k === 'ok' ? 1400 : 0);
    };
    root.querySelector('#chk').onclick = submit;
    inp.onkeydown = e => { if (e.key === 'Enter' && inp.value.trim()) submit(); };
  },
  'listen-type'(ex, done, root) {
    root.innerHTML = `<div class="qcard">${kindTag(ex)}<p class="sub">${esc(ex.prompt)}</p>${btns(ex)}
    <div class="ans"><input id="in" autocomplete="off" autocapitalize="off" spellcheck="false" ${ex.digits ? 'inputmode="numeric"' : 'lang="es"'}></div><div id="fb"></div></div>
    <div class="act"><button class="cta" id="chk">Conferir</button></div>`;
    bindSay(root, ex.audio); voice.speak(ex.audio);
    const inp = root.querySelector('#in'); inp.focus();
    const submit = () => {
      const r = ex.digits ? (inp.value.replace(/\s|\./g, '').replace('h', ':') === ex.answer ? { k: 'ok' } : { k: 'erro', target: ex.answer }) : checkAny(inp.value, ex.answer);
      inp.disabled = true;
      root.querySelector('#fb').innerHTML = fbHTML(r, ex);
      cont(root, done, gradeFrom(r.k), r.k === 'ok' ? 1200 : 0);
    };
    root.querySelector('#chk').onclick = submit;
    inp.onkeydown = e => { if (e.key === 'Enter' && inp.value.trim()) submit(); };
  },
  order(ex, done, root) {
    root.innerHTML = `<div class="qcard">${kindTag(ex)}<p class="pt big">${esc(ex.prompt)}</p><p class="sub">Toque nas palavras na ordem certa.</p>
    <div class="tilesel" id="sel"></div><div class="wtiles">${ex.tiles.map((w, i) => `<button class="wt" data-i="${i}">${esc(w)}</button>`).join('')}</div><div id="fb"></div></div><div class="act"></div>`;
    const picked = [];
    const sel = root.querySelector('#sel');
    const redraw = () => { sel.innerHTML = picked.map((i, k) => `<button class="wt" data-k="${k}">${esc(ex.tiles[i])}</button>`).join(''); sel.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const i = picked.splice(+b.dataset.k, 1)[0]; root.querySelector(`.wtiles [data-i="${i}"]`).disabled = false; redraw(); }); };
    root.querySelectorAll('.wtiles .wt').forEach(b => b.onclick = () => {
      b.disabled = true; picked.push(+b.dataset.i); redraw();
      if (picked.length === ex.tiles.length) {
        const ans = picked.map(i => ex.tiles[i]).join(' ');
        const ok = norm(ans) === norm(ex.answer);
        sel.querySelectorAll('button').forEach(x => x.disabled = true);
        root.querySelector('#fb').innerHTML = fbHTML(ok ? { k: 'ok' } : { k: 'erro', target: ex.answer, diff: [] }, ex);
        voice.speak(ex.audio);
        cont(root, done, ok ? 3 : 1, ok ? 1400 : 0);
      }
    });
  },
  choice(ex, done, root) {
    root.innerHTML = `<div class="qcard">${kindTag(ex)}<p class="pt big">${esc(ex.prompt)}</p><div class="opts">${ex.opts.map((o, i) => `<button data-i="${i}">${esc(o)}</button>`).join('')}</div></div><div class="act"></div>`;
    root.querySelectorAll('.opts button').forEach(b => b.onclick = () => {
      const i = +b.dataset.i, ok = i === ex.answer;
      root.querySelectorAll('.opts button').forEach(x => { x.disabled = true; if (+x.dataset.i === ex.answer) x.classList.add('right'); });
      if (!ok) b.classList.add('wrong');
      cont(root, done, ok ? 3 : 1, ok ? 900 : 0);
    });
  },
  dialog(ex, done, root) {
    root.innerHTML = `<div class="qcard">${kindTag(ex)}<h3>${esc(ex.title)}</h3><p class="hint">Ouça sem ler a tradução. Depois vêm perguntas.</p>
    <div class="row2"><button class="ghost" id="pl">${ICON.spk} Ouvir de novo</button><button class="ghost" id="tr">Mostrar tradução</button></div>
    <ul class="dlg">${ex.lines.map((l, i) => `<li data-i="${i}"><span class="w ${l.w !== 'A' ? 'b' : ''}">${esc(l.w)}</span><span>${esc(l.es)}<span class="tr" hidden>${esc(l.pt)}</span></span><button aria-label="Ouvir frase" data-p="${i}">${ICON.spk}</button></li>`).join('')}</ul></div>
    <div class="act"><button class="cta" id="nx">Continuar</button></div>`;
    const hl = k => root.querySelectorAll('.dlg li').forEach(li => li.classList.toggle('now', +li.dataset.i === k));
    const play = () => voice.speakLines(ex.lines, hl);
    play();
    root.querySelector('#pl').onclick = play;
    root.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { const l = ex.lines[+b.dataset.p]; voice.speak(l.es, { who: l.w }); });
    root.querySelector('#tr').onclick = e => { const h = root.querySelector('.tr').hidden; root.querySelectorAll('.tr').forEach(t => t.hidden = !h); e.currentTarget.textContent = h ? 'Esconder tradução' : 'Mostrar tradução'; };
    root.querySelector('#nx').onclick = () => { voice.stop(); done(null); };
  },
  reading(ex, done, root) {
    root.innerHTML = `<div class="qcard">${kindTag(ex)}<h3>${esc(ex.title)}</h3>${btns(ex)}<p class="reading" lang="es">${esc(ex.es)}</p><button class="link" id="tr">Mostrar tradução</button><p class="hint" id="pt" hidden>${esc(ex.pt)}</p></div>
    <div class="act"><button class="cta" id="nx">Continuar</button></div>`;
    bindSay(root, ex.es); voice.speak(ex.es);
    root.querySelector('#tr').onclick = () => { root.querySelector('#pt').hidden = false; };
    root.querySelector('#nx').onclick = () => { voice.stop(); done(null); };
  },
  shadow(ex, done, root) {
    const mic = voice.canListen();
    root.innerHTML = `<div class="qcard">${kindTag(ex)}<p class="big es">${esc(ex.prompt)}</p><p class="sub">${esc(ex.pt)}</p>${btns(ex)}
    <p class="hint">Ouça e repita junto, imitando o ritmo.${mic ? ' Depois toque no microfone e diga a frase.' : ''}</p><div class="ans">${mic ? `<button class="mic" id="mic" aria-label="Falar">${ICON.mic}</button>` : ''}<p class="heard" id="heard"></p></div></div>
    <div class="act"><button class="cta" id="nx">${mic ? 'Pular' : 'Repeti em voz alta'}</button></div>`;
    bindSay(root, ex.audio, ex.voice); voice.speak(ex.audio, { who: ex.voice });
    root.querySelector('#nx').onclick = () => done(null);
    root.querySelector('#mic')?.addEventListener('click', async e => {
      const b = e.currentTarget; b.classList.add('on');
      const r = await voice.listen(); b.classList.remove('on');
      if (!r || r === 'denied') return toast(r === 'denied' ? 'Microfone bloqueado nos Ajustes do iPhone.' : 'Não ouvi nada. Tente de novo.');
      const best = r.map(a => check(a, ex.answer)).sort((a, b) => ['ok', 'acento', 'quase', 'erro', 'vazio'].indexOf(a.k) - ['ok', 'acento', 'quase', 'erro', 'vazio'].indexOf(b.k))[0];
      const good = best.k !== 'erro' && best.k !== 'vazio';
      root.querySelector('#heard').innerHTML = `Ouvi: “${esc(r[0])}” — ${good ? '<b>boa pronúncia</b>' : 'tente de novo, mais devagar'}`;
      if (good) cont(root, done, null, 1500);
    });
  },
  speak(ex, done, root) {
    const mic = voice.canListen();
    root.innerHTML = `<div class="qcard">${kindTag(ex)}<p class="pt big">${esc(ex.prompt)}</p><p class="hint">Responda em voz alta, com frases completas. Não precisa ser perfeito.</p>
    <div class="ans">${mic ? `<button class="mic" id="mic" aria-label="Falar">${ICON.mic}</button>` : ''}<input id="in" lang="es" placeholder="${mic ? 'Fale ou escreva' : 'Escreva'}" autocomplete="off"></div><div id="fb"></div></div>
    <div class="act"><button class="cta" id="chk">Ver um modelo</button></div>`;
    const inp = root.querySelector('#in');
    root.querySelector('#mic')?.addEventListener('click', async e => { await micInto(inp, e.currentTarget); });
    root.querySelector('#chk').onclick = () => {
      root.querySelector('#fb').innerHTML = `<p class="model"><span>Um jeito de dizer</span>${esc(ex.model)}</p>`;
      voice.speak(ex.model.replace(/\.\.\./g, ''));
      cont(root, done, null);
    };
  },
};

/* ---------- Progresso ---------- */
function vProgresso() {
  const days = Object.values(S.log).filter(l => l.ms >= 60e3).length, mins = Math.round(Object.values(S.log).reduce((a, l) => a + l.ms, 0) / 60e3);
  app.innerHTML = `<section class="band"><div class="wrap"><h1>Progresso</h1>
  <div class="stats" style="margin-top:18px"><div class="stat"><b>${days}</b><span>dias de estudo</span></div><div class="stat"><b>${Math.floor(mins / 60)}h${String(mins % 60).padStart(2, '0')}</b><span>tempo total</span></div>
  <div class="stat"><b>${Object.keys(S.cards).length}</b><span>frases na memória</span></div><div class="stat"><b>${Object.values(S.cards).filter(c => c.s >= 21).length}</b><span>frases firmes (3+ semanas)</span></div></div>
  <h2>Unidades</h2><ul class="prog">${C.units.map((u, i) => `<li class="${i < S.unit.i ? 'done' : i === S.unit.i ? 'cur' : ''}"><b>${u.n}</b>${esc(u.title)}</li>`).join('')}</ul>
  </div></section>`;
}

/* ---------- Treinos ---------- */
function vTreinos() {
  const n = Math.max(S.unit.i, 4);
  app.innerHTML = `<section class="band"><div class="wrap"><h1>Treinos extras</h1><p class="lead">Para quando sobrar tempo. Não mexem na agenda de revisões.</p>
  <div class="tiles"><article class="tile"><h3>Verbos</h3><p class="hint">Conjugação nos tempos já liberados.</p><div><button class="chip" data-d="conj">Treinar 10</button></div></article>
  <article class="tile"><h3>Números</h3><p class="hint">Ouça e escreva em algarismos.</p><div><button class="chip" data-d="num">Treinar 10</button></div></article>
  <article class="tile"><h3>Horas</h3><p class="hint">Ouça e escreva no formato 3:15.</p><div><button class="chip" data-d="time">Treinar 10</button></div></article></div>
  <h2>Falsos amigos</h2><div class="scroll"><table><thead><tr><th>Espanhol</th><th>Significa</th><th>Cuidado com</th></tr></thead><tbody>${C.falsos.map(f => `<tr><td>${esc(f[0])}</td><td>${esc(f[1])}</td><td>${esc(f[2])}</td></tr>`).join('')}</tbody></table></div>
  </div></section>`;
  const gens = { conj: () => conjEx(n), num: () => numberEx(n), time: () => timeEx() };
  $$('[data-d]').forEach(b => b.onclick = () => drill(gens[b.dataset.d], b.closest('.tile').querySelector('h3').textContent));
  function drill(gen, title) {
    let j = 0, ok = 0;
    const go = () => {
      if (j >= 10) { app.innerHTML = `<section class="band"><div class="wrap" style="max-width:720px"><div class="qcard"><h2 style="margin:0">${ok} de 10</h2></div><div class="act"><button class="cta" id="again">Outra rodada</button><button class="ghost" id="bk" style="width:100%">Voltar</button></div></div></section>`; $('#again').onclick = () => drill(gen, title); $('#bk').onclick = vTreinos; return; }
      app.innerHTML = `<section class="band"><div class="wrap" style="max-width:720px"><button class="link" id="bk">← Treinos</button><h1 style="margin:6px 0 16px">${esc(title)}</h1><div id="st"></div></div></section>`;
      $('#bk').onclick = () => { voice.stop(); vTreinos(); };
      show(gen(), g => { if (g >= 3) ok++; j++; go(); }, $('#st'));
    };
    go();
  }
}

/* ---------- Ajustes ---------- */
function vAjustes() {
  const code = store.toCode(S);
  app.innerHTML = `<section class="band"><div class="wrap" style="max-width:760px"><h1 style="margin-bottom:20px">Ajustes</h1>
  <div class="field"><label>Duração da aula</label><div class="chips">${[15, 20, 30].map(m => `<button class="chip" data-m="${m}" aria-pressed="${S.settings.minutes === m}">${m} min</button>`).join('')}</div></div>
  <div class="field"><label>Sotaque</label><div class="chips"><button class="chip" data-a="es-MX" aria-pressed="${S.settings.accent !== 'es-ES'}">América Latina</button><button class="chip" data-a="es-ES" aria-pressed="${S.settings.accent === 'es-ES'}">Espanha</button></div></div>
  <div class="field"><label for="rate">Velocidade da voz: <span id="rv">${S.settings.rate.toFixed(2)}</span></label><input type="range" id="rate" min="0.6" max="1.2" step="0.05" value="${S.settings.rate}">
   <div class="row2"><button class="ghost" id="tv">${ICON.spk} Testar diálogo</button><button class="ghost" id="tm">${ICON.mic} Testar microfone</button></div><p class="hint" id="vinfo"></p>
   <p class="hint">Para vozes melhores e diferentes entre os personagens: Ajustes do iPhone → Acessibilidade → Conteúdo Falado → Vozes → Espanhol. Baixe duas vozes “Melhoradas” (uma feminina e uma masculina).</p></div>
  <div class="field"><label>Backup</label><p class="hint">Seu progresso fica só neste aparelho. Copie o código de vez em quando e guarde nas Notas.</p>
   <textarea id="code" rows="3" readonly>${code}</textarea><div class="row2"><button class="ghost" id="cp">Copiar código</button></div>
   <label for="imp" style="margin-top:8px">Restaurar (aceita também o código do app antigo)</label><textarea id="imp" rows="3" placeholder="Cole aqui o código"></textarea><div class="row2"><button class="ghost" id="ld">Restaurar</button></div></div>
  <div class="field"><label>Instalar no iPhone</label><ol class="steps"><li>Abra este endereço no Safari.</li><li>Toque em Compartilhar.</li><li>Escolha “Adicionar à Tela de Início”.</li></ol><p class="hint">Instalado, o app funciona sem internet e o iPhone não apaga seus dados.</p></div>
  <div class="field"><button class="link" id="reset">Apagar todo o progresso</button></div>
  </div></section>`;
  const set = (k, v) => { S.settings[k] = v; applyVoice(); save(); };
  $$('[data-m]').forEach(b => b.onclick = () => { set('minutes', +b.dataset.m); vAjustes(); });
  $$('[data-a]').forEach(b => b.onclick = () => { set('accent', b.dataset.a); vAjustes(); });
  $('#rate').oninput = e => { $('#rv').textContent = (+e.target.value).toFixed(2); set('rate', +e.target.value); };
  $('#tv').onclick = () => {
    $('#vinfo').textContent = voice.voiceInfo().length ? 'Vozes em espanhol: ' + voice.voiceInfo().join(', ') : 'Nenhuma voz em espanhol encontrada: o iPhone usa a padrão.';
    voice.speakLines([{ w: 'A', es: 'Hola, ¿qué tal? Soy la persona A.' }, { w: 'B', es: '¡Muy bien! Y yo soy la persona B.' }, { w: 'C', es: 'Y yo, la persona C.' }]);
  };
  $('#tm').onclick = async e => {
    if (!voice.canListen()) return $('#vinfo').textContent = 'Este navegador não oferece reconhecimento de fala. Use o ditado do teclado.';
    const b = e.currentTarget; b.disabled = true; $('#vinfo').textContent = 'Fale uma frase em espanhol…';
    const r = await voice.listen(); b.disabled = false;
    $('#vinfo').textContent = r === 'denied' ? 'Microfone bloqueado: Ajustes do iPhone → Safari → Microfone.' : r ? 'Ouvi: ' + r[0] : 'Não ouvi nada.';
  };
  $('#cp').onclick = async () => { try { await navigator.clipboard.writeText(code); toast('Código copiado.'); } catch (e) { $('#code').select(); toast('Selecione e copie o código.'); } };
  $('#ld').onclick = () => {
    try { const s = store.importBackup($('#imp').value); S = s; applyVoice(); save(); toast('Progresso restaurado.'); view = 'hoje'; render(); }
    catch (e) { toast('Código inválido. Confira se copiou inteiro.'); }
  };
  $('#reset').onclick = () => { if (confirm('Apagar todo o progresso? Isso não pode ser desfeito.')) { S = { ...store.importBackup(store.toCode({ v: 2 })) }; save(); view = 'hoje'; render(); } };
}

function toast(t) {
  $('.toast')?.remove();
  const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.append(d);
  setTimeout(() => d.remove(), 3500);
}

window.__app = { get ses() { return Ses; }, get state() { return S; } }; // usado pelos testes automáticos
boot();
