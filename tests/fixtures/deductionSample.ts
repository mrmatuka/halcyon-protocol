import { answerHash } from '../../src/engine/core/answers';
import type { DeductionDef } from '../../src/engine/deduction/schema';

/** Kis próbaügy a motorteszthez: két személy, öt bizonyíték, két kérdés. */
export const SALT = '0123456789abcdef0123456789abcdef';
const h = (q: string, o: string) => answerHash(SALT, q, o);
const t = (hu: string) => ({ hu });

export const sampleDeduction: DeductionDef = {
  title: t('Próbaügy'),
  days: [
    { id: 'nap1', title: t('Első nap'), start: 8 * 60 },
    { id: 'nap2', title: t('Második nap'), start: 32 * 60 },
  ],
  persons: [
    {
      id: 'kertesz',
      name: t('Kertész'),
      topics: [
        {
          id: 'este',
          label: t('Mit csinált este?'),
          statements: [
            { id: 'k_aludt', text: t('Egész este aludtam.'), lie: true },
            {
              id: 'k_kazan',
              text: t('A kazánt én töltöttem fel.'),
              effects: [{ type: 'addClue', clueId: 'b_vallomas' }],
            },
            {
              id: 'k_bevallja',
              text: t('Jó, nem aludtam. Láttam a gazdát a kazánnál.'),
              visible: { type: 'contradictionFound', contradiction: 'c_kertesz' },
            },
          ],
        },
        {
          id: 'kulcs',
          label: t('A kulcs'),
          visible: { type: 'heard', statement: 'k_bevallja' },
          statements: [{ id: 'k_kulcs', text: t('A kulcs a gazdánál volt.') }],
        },
      ],
      present: { type: 'clockBefore', time: 20 * 60 },
      absentText: t('A kertész hazament.'),
    },
    {
      id: 'ferj',
      name: t('Férj'),
      trust: 2,
      topics: [
        {
          id: 'ejjel',
          label: t('Az éjszaka'),
          statements: [{ id: 'f_aludt', text: t('Aludtam.'), lie: true }],
        },
      ],
    },
  ],
  evidence: [
    { id: 'b_napl', title: t('Kazánnapló'), text: t('1:10 – leállítva.'), category: 'document' },
    {
      id: 'b_vallomas',
      title: t('Kertész vallomása'),
      text: t('Feltöltötte.'),
      category: 'testimony',
    },
    { id: 'b_iras', title: t('Kézírás'), text: t('A férjé.'), category: 'observation' },
    {
      id: 'b_kovetk',
      title: t('Következtetés'),
      text: t('A férj állította le.'),
      category: 'observation',
    },
    { id: 'b_virag', title: t('Virágpor'), text: t('Mimóza.'), category: 'object' },
  ],
  syntheses: [
    { id: 's_ferj', a: 'b_napl', b: 'b_iras', gives: 'b_kovetk', text: t('A naplót a férj írta!') },
  ],
  contradictions: [
    {
      id: 'c_kertesz',
      statement: 'k_aludt',
      evidence: 'b_napl',
      text: t('— Akkor ki írt a naplóba?'),
      reveals: ['k_bevallja'],
    },
    { id: 'c_ferj', statement: 'f_aludt', evidence: 'b_kovetk', text: t('— Ön állította le!') },
  ],
  board: {
    salt: SALT,
    questions: [
      {
        id: 'rendezo',
        prompt: t('Ki rendezte a tetthelyet?'),
        options: [
          { id: 'ferj', label: t('A férj') },
          { id: 'kertesz', label: t('A kertész') },
        ],
        solution: [h('rendezo', 'ferj')],
        support: [['s_ferj'], ['c_ferj']],
      },
      {
        id: 'hely',
        prompt: t('Hol halt meg?'),
        options: [
          { id: 'uveghaz', label: t('Üvegház') },
          { id: 'haloszoba', label: t('Hálószoba') },
        ],
        solution: [h('hely', 'haloszoba')],
      },
    ],
  },
  verdicts: [
    {
      id: 'igazsag',
      minCorrect: 2,
      text: t('Minden stimmel.'),
      exit: { type: 'ending', endingId: 'jo' },
    },
    {
      id: 'kertesz_vad',
      answers: [{ question: 'rendezo', option: 'kertesz' }],
      text: t('Ártatlant vádoltál.'),
      exit: { type: 'ending', endingId: 'rossz' },
    },
    { id: 'felig', text: t('Félig.'), exit: { type: 'ending', endingId: 'kozepes' } },
  ],
  hints: [
    {
      id: 'h1',
      when: { type: 'not', condition: { type: 'hasClue', clueId: 'b_kovetk' } },
      text: t('Nézd meg a naplót és a kézírást együtt.'),
    },
  ],
};
