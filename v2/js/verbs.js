// Motor de conjugação: regras regulares + mudanças de radical + irregulares frequentes.
// Pessoas: yo, tú, él/ella/usted, nosotros, ellos/ustedes (sem vosotros).
export const PERSONS = ['yo', 'tú', 'él / ella / usted', 'nosotros', 'ellos / ustedes'];
export const TENSES = {
  pres: { n: 'presente', unlock: 4 },
  pret: { n: 'passado (indefinido)', unlock: 13 },
  perf: { n: 'pretérito perfecto', unlock: 21 },
  impf: { n: 'imperfeito', unlock: 41 },
  fut: { n: 'futuro', unlock: 49 },
  cond: { n: 'condicional', unlock: 51 },
  subj: { n: 'subjuntivo presente', unlock: 61 },
  isubj: { n: 'imperfeito do subjuntivo', unlock: 81 },
};

const END = {
  pres: { ar: ['o', 'as', 'a', 'amos', 'an'], er: ['o', 'es', 'e', 'emos', 'en'], ir: ['o', 'es', 'e', 'imos', 'en'] },
  pret: { ar: ['é', 'aste', 'ó', 'amos', 'aron'], er: ['í', 'iste', 'ió', 'imos', 'ieron'], ir: ['í', 'iste', 'ió', 'imos', 'ieron'] },
  impf: { ar: ['aba', 'abas', 'aba', 'ábamos', 'aban'], er: ['ía', 'ías', 'ía', 'íamos', 'ían'], ir: ['ía', 'ías', 'ía', 'íamos', 'ían'] },
  subj: { ar: ['e', 'es', 'e', 'emos', 'en'], er: ['a', 'as', 'a', 'amos', 'an'], ir: ['a', 'as', 'a', 'amos', 'an'] },
};
const FUT = ['é', 'ás', 'á', 'emos', 'án'], COND = ['ía', 'ías', 'ía', 'íamos', 'ían'], HAB = ['he', 'has', 'ha', 'hemos', 'han'];
const w = s => s.split(' ');

// v: infinitivo, pt: tradução, u: lição que libera, st: mudança de radical (ie, ue, i), yo: 1ª pessoa irregular do presente,
// full: tempos totalmente irregulares, fs: radical de futuro/condicional, pp: particípio irregular
export const VERBS = [
  { v: 'hablar', pt: 'falar', u: 4 }, { v: 'trabajar', pt: 'trabalhar', u: 4 }, { v: 'estudiar', pt: 'estudar', u: 4 },
  { v: 'comprar', pt: 'comprar', u: 4 }, { v: 'tomar', pt: 'tomar', u: 4 }, { v: 'caminar', pt: 'caminhar', u: 4 },
  { v: 'llegar', pt: 'chegar', u: 4 }, { v: 'buscar', pt: 'procurar', u: 4 }, { v: 'comer', pt: 'comer', u: 4 },
  { v: 'beber', pt: 'beber', u: 4 }, { v: 'aprender', pt: 'aprender', u: 4 }, { v: 'vender', pt: 'vender', u: 4 },
  { v: 'vivir', pt: 'morar / viver', u: 4 }, { v: 'escribir', pt: 'escrever', u: 4, pp: 'escrito' },
  { v: 'abrir', pt: 'abrir', u: 4, pp: 'abierto' }, { v: 'decidir', pt: 'decidir', u: 4 }, { v: 'llamar', pt: 'chamar / ligar', u: 4 },
  { v: 'ser', pt: 'ser', u: 2, full: { pres: w('soy eres es somos son'), pret: w('fui fuiste fue fuimos fueron'), impf: w('era eras era éramos eran'), subj: w('sea seas sea seamos sean') } },
  { v: 'estar', pt: 'estar', u: 2, full: { pres: w('estoy estás está estamos están'), pret: w('estuve estuviste estuvo estuvimos estuvieron'), subj: w('esté estés esté estemos estén') } },
  { v: 'ir', pt: 'ir', u: 8, full: { pres: w('voy vas va vamos van'), pret: w('fui fuiste fue fuimos fueron'), impf: w('iba ibas iba íbamos iban'), subj: w('vaya vayas vaya vayamos vayan') } },
  { v: 'tener', pt: 'ter', u: 8, st: 'ie', yo: 'tengo', fs: 'tendr', full: { pret: w('tuve tuviste tuvo tuvimos tuvieron') } },
  { v: 'venir', pt: 'vir', u: 8, st: 'ie', yo: 'vengo', fs: 'vendr', full: { pret: w('vine viniste vino vinimos vinieron'), subj: w('venga vengas venga vengamos vengan') } },
  { v: 'hacer', pt: 'fazer', u: 8, yo: 'hago', fs: 'har', pp: 'hecho', full: { pret: w('hice hiciste hizo hicimos hicieron') } },
  { v: 'poner', pt: 'pôr', u: 8, yo: 'pongo', fs: 'pondr', pp: 'puesto', full: { pret: w('puse pusiste puso pusimos pusieron') } },
  { v: 'salir', pt: 'sair', u: 8, yo: 'salgo', fs: 'saldr' },
  { v: 'decir', pt: 'dizer', u: 8, st: 'i', yo: 'digo', fs: 'dir', pp: 'dicho', full: { pret: w('dije dijiste dijo dijimos dijeron'), subj: w('diga digas diga digamos digan') } },
  { v: 'poder', pt: 'poder', u: 8, st: 'ue', fs: 'podr', full: { pret: w('pude pudiste pudo pudimos pudieron') } },
  { v: 'querer', pt: 'querer', u: 8, st: 'ie', fs: 'querr', full: { pret: w('quise quisiste quiso quisimos quisieron') } },
  { v: 'saber', pt: 'saber', u: 8, yo: 'sé', fs: 'sabr', full: { pret: w('supe supiste supo supimos supieron'), subj: w('sepa sepas sepa sepamos sepan') } },
  { v: 'dar', pt: 'dar', u: 8, full: { pres: w('doy das da damos dan'), pret: w('di diste dio dimos dieron'), subj: w('dé des dé demos den') } },
  { v: 'ver', pt: 'ver', u: 8, yo: 'veo', pp: 'visto', full: { pret: w('vi viste vio vimos vieron'), impf: w('veía veías veía veíamos veían') } },
  { v: 'traer', pt: 'trazer', u: 8, yo: 'traigo', pp: 'traído', full: { pret: w('traje trajiste trajo trajimos trajeron') } },
  { v: 'conocer', pt: 'conhecer', u: 8, yo: 'conozco' },
  { v: 'pensar', pt: 'pensar', u: 8, st: 'ie' }, { v: 'empezar', pt: 'começar', u: 8, st: 'ie' },
  { v: 'entender', pt: 'entender', u: 8, st: 'ie' }, { v: 'cerrar', pt: 'fechar', u: 8, st: 'ie' },
  { v: 'preferir', pt: 'preferir', u: 8, st: 'ie' }, { v: 'sentir', pt: 'sentir', u: 8, st: 'ie' },
  { v: 'volver', pt: 'voltar', u: 8, st: 'ue', pp: 'vuelto' }, { v: 'dormir', pt: 'dormir', u: 8, st: 'ue' },
  { v: 'encontrar', pt: 'encontrar', u: 8, st: 'ue' }, { v: 'recordar', pt: 'lembrar', u: 8, st: 'ue' },
  { v: 'jugar', pt: 'jogar / brincar', u: 8, st: 'ue' },
  { v: 'pedir', pt: 'pedir', u: 8, st: 'i' }, { v: 'repetir', pt: 'repetir', u: 8, st: 'i' },
  { v: 'servir', pt: 'servir', u: 8, st: 'i' }, { v: 'seguir', pt: 'seguir / continuar', u: 8, st: 'i', yo: 'sigo' },
  { v: 'leer', pt: 'ler', u: 13, pp: 'leído', full: { pret: w('leí leíste leyó leímos leyeron') } },
  { v: 'creer', pt: 'acreditar / achar', u: 13, pp: 'creído', full: { pret: w('creí creíste creyó creímos creyeron') } },
  { v: 'romper', pt: 'quebrar', u: 21, pp: 'roto' }, { v: 'morir', pt: 'morrer', u: 21, st: 'ue', pp: 'muerto' },
];
export const byInf = Object.fromEntries(VERBS.map(x => [x.v, x]));

const cls = v => v.slice(-2);
// Troca a última vogal do radical (e→ie, o→ue, u→ue, e→i).
function stemChange(stem, kind) {
  if (kind === 'ue') {
    const i = Math.max(stem.lastIndexOf('o'), stem.lastIndexOf('u') > stem.lastIndexOf('o') && stem.startsWith('j') ? stem.lastIndexOf('u') : -1);
    return i < 0 ? stem : stem.slice(0, i) + 'ue' + stem.slice(i + 1);
  }
  const i = stem.lastIndexOf('e');
  if (i < 0) return stem;
  return stem.slice(0, i) + (kind === 'ie' ? 'ie' : 'i') + stem.slice(i + 1);
}
// Mudança "pequena" dos verbos -ir (pidió, durmió, sintamos).
const miniChange = stem => {
  const e = stem.lastIndexOf('e'), o = stem.lastIndexOf('o');
  const i = Math.max(e, o);
  return i < 0 ? stem : stem.slice(0, i) + (i === e ? 'i' : 'u') + stem.slice(i + 1);
};
// c→qu, g→gu, z→c antes de e (busqué, llegué, empecé, busque).
const orth = (stem, end) => /^[eé]/.test(end) ? stem.replace(/c$/, 'qu').replace(/g$/, 'gu').replace(/z$/, 'c') : stem;

export function conj(inf, tense, p) {
  const vb = byInf[inf] || { v: inf };
  const c = cls(inf), stem = inf.slice(0, -2);
  if (vb.full && vb.full[tense]) return vb.full[tense][p];
  switch (tense) {
    case 'pres': {
      if (p === 0 && vb.yo) return vb.yo;
      const s = vb.st && p !== 3 ? stemChange(stem, vb.st) : stem;
      return s + END.pres[c][p];
    }
    case 'pret': {
      let s = stem;
      if (vb.st && c === 'ir' && (p === 2 || p === 4)) s = miniChange(stem);
      return orth(s, END.pret[c][p]) + END.pret[c][p];
    }
    case 'impf': return stem + END.impf[c][p];
    case 'fut': return (vb.fs || inf) + FUT[p];
    case 'cond': return (vb.fs || inf) + COND[p];
    case 'perf': return HAB[p] + ' ' + participle(inf);
    case 'isubj': {
      // radical da 3ª pessoa do plural do indefinido: tuvieron → tuvie + ra
      const base = conj(inf, 'pret', 4).slice(0, -3);
      const accented = base.replace(/([aeiou])$/, v => ({ a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú' }[v]));
      return p === 3 ? accented + 'ramos' : base + ['ra', 'ras', 'ra', '', 'ran'][p];
    }
    case 'subj': {
      const e = END.subj[c][p];
      if (vb.yo && vb.yo.endsWith('o')) return vb.yo.slice(0, -1) + e;
      let s = stem;
      if (vb.st) s = p !== 3 ? stemChange(stem, vb.st) : c === 'ir' ? miniChange(stem) : stem;
      if (vb.st === 'i') s = stemChange(stem, 'i');
      return orth(s, e) + e;
    }
  }
  throw new Error('tempo desconhecido: ' + tense);
}
export const participle = inf => byInf[inf]?.pp || inf.slice(0, -2) + (cls(inf) === 'ar' ? 'ado' : 'ido');

/** Tempos e verbos liberados até a unidade n. */
export const unlockedTenses = n => Object.keys(TENSES).filter(t => n >= TENSES[t].unlock);
export const unlockedVerbs = n => VERBS.filter(v => n >= v.u);
