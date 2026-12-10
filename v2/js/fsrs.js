// FSRS v4.5 (Free Spaced Repetition Scheduler), pesos padrão.
// Nota: 1 = errei, 2 = difícil, 3 = bom, 4 = fácil.
const W = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755];
const DECAY = -0.5, FACTOR = 19 / 81;
export const DAY = 864e5;
const clampD = d => Math.min(10, Math.max(1, d));

export const retrievability = (elapsedDays, s) => Math.pow(1 + FACTOR * elapsedDays / s, DECAY);
export const intervalDays = (s, r = 0.9) => Math.max(1, Math.round(s / FACTOR * (Math.pow(r, 1 / DECAY) - 1)));
const initD = g => clampD(W[4] - (g - 3) * W[5]);

/** Atualiza um cartão. card = {s, d, reps, lapses, due, last} ou undefined (novo). */
export function review(card, g, now = Date.now(), retention = 0.9) {
  const c = card ? { ...card } : { reps: 0, lapses: 0 };
  if (!card || !c.s) {
    c.s = W[g - 1];
    c.d = initD(g);
  } else {
    const t = Math.max(0, (now - (c.last || now)) / DAY);
    const r = retrievability(t, c.s);
    c.d = clampD(W[7] * initD(4) + (1 - W[7]) * (c.d - W[6] * (g - 3)));
    if (g === 1) {
      c.s = Math.min(c.s, W[11] * Math.pow(c.d, -W[12]) * (Math.pow(c.s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r)));
    } else {
      const hard = g === 2 ? W[15] : 1, easy = g === 4 ? W[16] : 1;
      c.s = c.s * (Math.exp(W[8]) * (11 - c.d) * Math.pow(c.s, -W[9]) * (Math.exp(W[10] * (1 - r)) - 1) * hard * easy + 1);
    }
  }
  c.reps++;
  if (g === 1) c.lapses++;
  c.last = now;
  // Erro: volta na mesma sessão (10 min). Acerto: intervalo pela memória estimada.
  c.due = g === 1 ? now + 10 * 60e3 : now + intervalDays(c.s, retention) * DAY - 3 * 36e5;
  return c;
}

/** Converte o resultado da correção automática em nota FSRS. */
export const gradeFrom = (result, firstTry = true) =>
  result === 'ok' ? (firstTry ? 3 : 2) : result === 'quase' || result === 'acento' ? 2 : 1;
