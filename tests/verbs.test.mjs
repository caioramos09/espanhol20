import test from 'node:test';
import assert from 'node:assert/strict';
import { conj } from '../v2/js/verbs.js';

const cases = {
  pres: { hablar: 'hablo hablas habla hablamos hablan', comer: 'como comes come comemos comen', vivir: 'vivo vives vive vivimos viven',
    querer: 'quiero quieres quiere queremos quieren', poder: 'puedo puedes puede podemos pueden', jugar: 'juego juegas juega jugamos juegan',
    pedir: 'pido pides pide pedimos piden', tener: 'tengo tienes tiene tenemos tienen', decir: 'digo dices dice decimos dicen',
    empezar: 'empiezo empiezas empieza empezamos empiezan', seguir: 'sigo sigues sigue seguimos siguen', conocer: 'conozco conoces conoce conocemos conocen',
    hacer: 'hago haces hace hacemos hacen', saber: 'sé sabes sabe sabemos saben', venir: 'vengo vienes viene venimos vienen', dormir: 'duermo duermes duerme dormimos duermen' },
  pret: { hablar: 'hablé hablaste habló hablamos hablaron', comer: 'comí comiste comió comimos comieron', llegar: 'llegué llegaste llegó llegamos llegaron',
    buscar: 'busqué buscaste buscó buscamos buscaron', empezar: 'empecé empezaste empezó empezamos empezaron', pedir: 'pedí pediste pidió pedimos pidieron',
    dormir: 'dormí dormiste durmió dormimos durmieron', sentir: 'sentí sentiste sintió sentimos sintieron', hacer: 'hice hiciste hizo hicimos hicieron',
    jugar: 'jugué jugaste jugó jugamos jugaron', pensar: 'pensé pensaste pensó pensamos pensaron', volver: 'volví volviste volvió volvimos volvieron' },
  impf: { hablar: 'hablaba hablabas hablaba hablábamos hablaban', vivir: 'vivía vivías vivía vivíamos vivían', ser: 'era eras era éramos eran' },
  fut: { hablar: 'hablaré hablarás hablará hablaremos hablarán', tener: 'tendré tendrás tendrá tendremos tendrán', decir: 'diré dirás dirá diremos dirán' },
  cond: { poder: 'podría podrías podría podríamos podrían', hacer: 'haría harías haría haríamos harían' },
  subj: { hablar: 'hable hables hable hablemos hablen', comer: 'coma comas coma comamos coman', tener: 'tenga tengas tenga tengamos tengan',
    querer: 'quiera quieras quiera queramos quieran', poder: 'pueda puedas pueda podamos puedan', dormir: 'duerma duermas duerma durmamos duerman',
    sentir: 'sienta sientas sienta sintamos sientan', pedir: 'pida pidas pida pidamos pidan', llegar: 'llegue llegues llegue lleguemos lleguen',
    empezar: 'empiece empieces empiece empecemos empiecen', jugar: 'juegue juegues juegue juguemos jueguen', conocer: 'conozca conozcas conozca conozcamos conozcan',
    ir: 'vaya vayas vaya vayamos vayan', ser: 'sea seas sea seamos sean', saber: 'sepa sepas sepa sepamos sepan', seguir: 'siga sigas siga sigamos sigan',
    preferir: 'prefiera prefieras prefiera prefiramos prefieran' },
  isubj: { hablar: 'hablara hablaras hablara habláramos hablaran', tener: 'tuviera tuvieras tuviera tuviéramos tuvieran', ser: 'fuera fueras fuera fuéramos fueran',
    pedir: 'pidiera pidieras pidiera pidiéramos pidieran', poder: 'pudiera pudieras pudiera pudiéramos pudieran', comer: 'comiera comieras comiera comiéramos comieran',
    leer: 'leyera leyeras leyera leyéramos leyeran', decir: 'dijera dijeras dijera dijéramos dijeran', dormir: 'durmiera durmieras durmiera durmiéramos durmieran' },
  perf: { hablar: 'he hablado has hablado ha hablado hemos hablado han hablado', hacer: 'he hecho has hecho ha hecho hemos hecho han hecho' },
};

for (const [tense, verbs] of Object.entries(cases))
  for (const [v, exp] of Object.entries(verbs))
    test(`${v} · ${tense}`, () => {
      const got = [0, 1, 2, 3, 4].map(p => conj(v, tense, p)).join(' ');
      assert.equal(got, exp);
    });
