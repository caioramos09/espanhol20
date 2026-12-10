// Voz (síntese do iPhone) e reconhecimento de fala (Siri/Web Speech), com reservas.
const SS = typeof speechSynthesis !== 'undefined' ? speechSynthesis : null;
let voices = [];
const loadVoices = () => { try { voices = SS.getVoices().filter(v => /^es/i.test(v.lang)); } catch (e) { voices = []; } };
if (SS) { loadVoices(); SS.addEventListener?.('voiceschanged', loadVoices); }

export const settings = { rate: 0.95, accent: 'es-MX' };
const isES = v => v.lang.replace('_', '-') === 'es-ES';
const good = v => /(enhanced|premium|melhorada|mejorada)/i.test(v.name) ? 1 : 0;

/** Vozes em ordem de preferência para o sotaque escolhido. */
export function voiceList() {
  const want = settings.accent === 'es-ES';
  const a = voices.filter(v => isES(v) === want), b = voices.filter(v => isES(v) !== want);
  return [...a.sort((x, y) => good(y) - good(x)), ...b.sort((x, y) => good(y) - good(x))];
}
/** Voz por personagem: A, B, C... recebem vozes diferentes; sem vozes suficientes, muda o tom. */
function voiceFor(who) {
  const l = voiceList(), i = Math.max(0, (who || 'A').charCodeAt(0) - 65);
  return { voice: l.length ? l[i % l.length] : null, pitch: l.length > i ? 1 : [1, 1.25, 0.8, 1.12][i % 4] };
}

let cur = 0;
export function stop() { cur++; try { SS && (SS.speaking || SS.pending) && SS.cancel(); } catch (e) { /* ok */ } }
export function speak(text, { who = 'A', slow = false, rate } = {}) {
  return new Promise(res => {
    if (!SS || !text) return res(false);
    const id = ++cur;
    try {
      if (SS.speaking || SS.pending) SS.cancel();
      const u = new SpeechSynthesisUtterance(text.replace(/\.\.\./g, ', ').replace(/[«»]/g, ''));
      const { voice, pitch } = voiceFor(who);
      if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = settings.accent;
      u.pitch = pitch;
      u.rate = Math.max(0.6, (rate || settings.rate) * (slow ? 0.72 : 1));
      let done = false;
      const fin = ok => { if (!done) { done = true; res(ok && id === cur); } };
      u.onend = () => fin(true); u.onerror = () => fin(false);
      SS.speak(u);
      setTimeout(() => fin(true), 2500 + text.length * 120 / u.rate);
    } catch (e) { res(false); }
  });
}
export async function speakLines(lines, onLine) {
  const id = ++cur;
  for (let i = 0; i < lines.length; i++) {
    if (id !== cur) return false;
    onLine && onLine(i);
    await speak(lines[i].es, { who: lines[i].w });
    cur = id; // speak() incrementa; mantém a leitura em andamento
    await new Promise(r => setTimeout(r, 300));
  }
  onLine && onLine(-1);
  return true;
}
export const voiceInfo = () => voiceList().map(v => `${v.name} (${v.lang})`);

/* ---------- Reconhecimento de fala ---------- */
const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
export const canListen = () => !!SR;
/** Ouve uma frase. Resolve com o texto reconhecido, ou null (silêncio, erro, sem permissão). */
export function listen({ timeout = 9000 } = {}) {
  return new Promise(res => {
    if (!SR) return res(null);
    stop();
    let r, best = null, done = false;
    const fin = v => { if (done) return; done = true; try { r.stop(); } catch (e) { /* ok */ } res(v); };
    try {
      r = new SR();
      r.lang = settings.accent; r.interimResults = false; r.maxAlternatives = 3; r.continuous = false;
      r.onresult = e => { const alts = [...e.results[0]].map(a => a.transcript); best = alts; fin(alts); };
      r.onerror = e => fin(e.error === 'not-allowed' ? 'denied' : null);
      r.onend = () => fin(best);
      r.start();
      setTimeout(() => fin(best), timeout);
    } catch (e) { fin(null); }
  });
}
