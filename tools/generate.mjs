// Gera unidades novas com a API do Claude, valida e acrescenta em v2/content/units.json.
// Uso: ANTHROPIC_API_KEY=... node tools/generate.mjs [--from 71] [--to 80] [--dry]
// Idempotente: pula unidades que já existem. Cada unidade é validada; se falhar, tenta de novo com o erro.
import fs from 'node:fs';
import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { validateUnit, normES } from './validate.mjs';

const root = new URL('..', import.meta.url).pathname;
const UNITS = root + 'v2/content/units.json';
const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
const from = +arg('--from', 0), to = +arg('--to', 1e9), dry = process.argv.includes('--dry');

const Unit = z.object({
  items: z.array(z.object({ es: z.string(), pt: z.string(), note: z.string() })),
  dialog: z.array(z.object({ w: z.enum(['A', 'B', 'C']), es: z.string(), pt: z.string() })),
  quiz: z.array(z.object({ q: z.string(), opts: z.array(z.string()), k: z.number().int() })),
  speak: z.array(z.object({ prompt: z.string(), model: z.string() })),
  reading: z.object({ es: z.string(), pt: z.string() }),
});

const SYSTEM = `Você escreve o conteúdo de um curso de espanhol para um adulto brasileiro, falante nativo de português, que aprende rápido e quer conversar com fluência em 12 meses. Cada unidade é estudada no celular, com áudio de voz sintética e correção automática.

Regras de conteúdo:
- Espanhol neutro da América Latina por padrão; quando algo for típico da Espanha ou de um país, diga isso na nota.
- Frases naturais, de alta frequência, que um nativo realmente diria. Nada de frases de livro didático artificiais.
- Cada frase em espanhol tem de 4 a 16 palavras, termina com pontuação e usa ¿ ¡ quando cabível.
- "pt" é a tradução natural em português do Brasil (não literal).
- "note" é curta (até 120 caracteres), em português, e explica o ponto que um brasileiro erraria: diferença com o português, falso amigo, regra do foco. Pode ficar vazia quando não houver nada útil.
- A correção automática compara a resposta do aluno com "es": evite frases com várias respostas igualmente corretas e sem pistas na tradução.
- Reaproveite vocabulário das unidades anteriores (revisão em espiral) e introduza no máximo 25 palavras novas por unidade.
- Não repita frases já usadas no curso.

Formato de cada unidade:
- items: 15 frases que cobrem o foco gramatical da unidade, da mais simples à mais complexa.
- dialog: 8 a 12 falas entre A e B (ou A, B e C), conversa realista que usa o foco e várias frases da unidade, com "pt" de cada fala.
- quiz: 3 perguntas de compreensão do diálogo, em português, cada uma com 3 opções curtas e "k" = índice (0, 1 ou 2) da correta. Varie a posição da correta.
- speak: 3 tarefas de fala pessoais, em português ("Conte...", "Diga..."), com "model" = um exemplo de resposta em espanhol (pode usar "..." para a parte pessoal).
- reading: um texto de 120 a 180 palavras em espanhol, no nível da unidade, sobre o tema, com tradução em "pt".`;

function prompt(spec, prev, avoid) {
  return `Curso até agora (títulos das unidades anteriores): ${prev.map(u => `${u.n}. ${u.title}`).join('; ')}.

Escreva a unidade ${spec.n}: "${spec.title}".
Foco gramatical: ${spec.focus}
Tema e situações: ${spec.theme}

Algumas frases já usadas no curso (não repita): ${avoid.join(' | ')}`;
}

const client = dry ? null : new Anthropic();
let spent = { in: 0, out: 0 };

async function generate(spec, prev, avoid, fix) {
  const messages = [{ role: 'user', content: prompt(spec, prev, avoid) }];
  if (fix) messages.push({ role: 'assistant', content: fix.json }, { role: 'user', content: `Problemas encontrados na validação, corrija e devolva a unidade inteira:\n- ${fix.errors.join('\n- ')}` });
  const stream = client.messages.stream({
    model: 'claude-opus-5-5',
    max_tokens: 32000,
    system: SYSTEM,
    messages,
    output_config: { effort: 'high', format: zodOutputFormat(Unit) },
  });
  const msg = await stream.finalMessage();
  spent.in += msg.usage.input_tokens; spent.out += msg.usage.output_tokens;
  if (msg.stop_reason === 'refusal') throw new Error('recusa: ' + JSON.stringify(msg.stop_details));
  if (msg.stop_reason === 'max_tokens') throw new Error('resposta cortada (max_tokens)');
  const text = msg.content.filter(b => b.type === 'text').map(b => b.text).join('');
  return { json: text, unit: Unit.parse(JSON.parse(text)) };
}

const units = JSON.parse(fs.readFileSync(UNITS, 'utf8'));
const specs = JSON.parse(fs.readFileSync(root + 'tools/curriculum.json', 'utf8')).filter(s => s.n >= from && s.n <= to);
const have = new Set(units.map(u => u.n));
for (const spec of specs) {
  if (have.has(spec.n)) { console.log(`${spec.n}: já existe, pulando`); continue; }
  if (spec.n !== units.length + 1) { console.log(`${spec.n}: falta a unidade ${units.length + 1} antes; parando`); break; }
  const seen = new Set(units.flatMap(u => u.items.map(i => normES(i.es))));
  const avoid = units.slice(-6).flatMap(u => u.items.map(i => i.es)).slice(-60);
  if (dry) { console.log(prompt(spec, units, avoid).slice(0, 600)); break; }
  let res = null, fix = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      res = await generate(spec, units, avoid, fix);
      const errors = validateUnit(res.unit, seen);
      if (!errors.length) break;
      console.log(`${spec.n}: tentativa ${attempt} com problemas: ${errors.join('; ')}`);
      fix = { json: res.json, errors }; res = null;
    } catch (e) {
      console.log(`${spec.n}: erro na tentativa ${attempt}: ${e.message}`);
      if (e instanceof Anthropic.AuthenticationError) process.exit(1);
    }
  }
  if (!res) { console.log(`${spec.n}: não passou na validação; parando para revisão`); process.exitCode = 1; break; }
  const u = res.unit, n = spec.n;
  units.push({
    id: 'u' + n, n, title: spec.title,
    items: u.items.map((it, i) => ({ id: `u${n}.${i}`, es: it.es.trim(), pt: it.pt.trim(), note: it.note.trim() })),
    dialog: u.dialog, quiz: u.quiz.map(q => ({ q: q.q, opts: q.opts, k: q.k })), speak: u.speak, reading: u.reading,
  });
  fs.writeFileSync(UNITS, JSON.stringify(units));
  console.log(`${n}: ok (${u.items.length} frases, ${u.dialog.length} falas) · tokens até agora: ${spent.in} entrada, ${spent.out} saída · ~US$ ${(spent.in * 4e-6 + spent.out * 20e-6).toFixed(2)}`);
}
