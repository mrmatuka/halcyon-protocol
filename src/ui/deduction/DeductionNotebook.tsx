import { useState, type ReactNode } from 'react';
import { deductionView, type DeductionState } from '../../engine/deduction/engine';
import type { DeductionDef, Localized } from '../../engine/deduction/schema';
import type { CoreState } from '../../engine/state/gameStateV2';
import './deduction.css';

type Locale = 'hu' | 'en';
type Tab = 'persons' | 'evidence' | 'board';

const T = {
  persons: { hu: 'Személyek', en: 'People' },
  evidence: { hu: 'Bizonyítékok', en: 'Evidence' },
  board: { hu: 'Ügytábla', en: 'Case board' },
  places: { hu: 'Helyszínek', en: 'Places' },
  topics: { hu: 'Kérdezd erről', en: 'Ask about' },
  said: { hu: 'Amit mondott', en: 'What they said' },
  nothingSaid: { hu: 'Még nem beszéltetek.', en: 'You have not talked yet.' },
  fresh: { hu: 'új', en: 'new' },
  minutes: { hu: 'perc', en: 'min' },
  confront: { hu: 'Szembesít', en: 'Confront' },
  confronting: { hu: 'Mivel szembesíted?', en: 'Confront with what?' },
  cancel: { hu: 'Mégse', en: 'Cancel' },
  challenged: { hu: 'megcáfolva', en: 'disproved' },
  trust: { hu: 'Bizalom', en: 'Trust' },
  absent: { hu: 'Most nem beszélhető.', en: 'Not available now.' },
  noEvidence: { hu: 'Még nincs bizonyítékod.', en: 'You have no evidence yet.' },
  compareHint: {
    hu: 'Jelölj ki két bizonyítékot, hogy összevesd őket.',
    en: 'Select two pieces of evidence to compare them.',
  },
  compare: { hu: 'Összevet', en: 'Compare' },
  choose: { hu: '– válassz –', en: '– choose –' },
  accuse: { hu: 'Vádemelés', en: 'Make the accusation' },
  accuseNeeds: {
    hu: 'A vádemeléshez minden kérdésre válaszolj.',
    en: 'Answer every question to make the accusation.',
  },
  accuseConfirm: {
    hu: 'Biztos vagy benne? A vádemelés után az ügy lezárul, nincs visszaút.',
    en: 'Are you sure? Once you accuse, the case is closed for good.',
  },
  yes: { hu: 'Igen, vádat emelek', en: 'Yes, accuse' },
  hint: { hu: 'Segítség', en: 'Help' },
  hintCost: {
    hu: 'Segítséget kérsz? Ez időbe kerül, és a végén számít.',
    en: 'Ask for help? It costs time and counts at the end.',
  },
  hintsUsed: { hu: 'Felhasznált segítség', en: 'Help used' },
  go: { hu: 'Odamész', en: 'Go there' },
  category: {
    object: { hu: 'Tárgy', en: 'Object' },
    document: { hu: 'Irat', en: 'Document' },
    testimony: { hu: 'Vallomás', en: 'Testimony' },
    observation: { hu: 'Következtetés', en: 'Deduction' },
  } as Record<string, Localized>,
};

const pick = (t: Localized, locale: Locale) => (locale === 'en' && t.en ? t.en : t.hu);

export interface DeductionNotebookProps {
  def: DeductionDef;
  core: CoreState;
  state: DeductionState;
  locale: Locale;
  clockText?: string;
  act: (action: Record<string, unknown>) => void;
  resolveImage?: (path: string) => string | undefined;
  log?: ReactNode;
  extra?: ReactNode;
}

/** Nyomozás: a jegyzetfüzet (Személyek, Bizonyítékok, Ügytábla). Csak a `deductionView`-t olvassa. */
export function DeductionNotebook({
  def,
  core,
  state,
  locale,
  clockText,
  act,
  resolveImage,
  log,
  extra,
}: DeductionNotebookProps) {
  const view = deductionView(def, core, state);
  const [tab, setTab] = useState<Tab>('persons');
  const [personId, setPersonId] = useState<string>(view.persons[0]?.id);
  const [confronting, setConfronting] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [confirmAccuse, setConfirmAccuse] = useState(false);
  const [confirmHint, setConfirmHint] = useState(false);
  const p = (t: Localized) => pick(t, locale);
  const day = [...(def.days ?? [])]
    .filter((d) => core.clock !== undefined && d.start <= core.clock)
    .sort((a, b) => b.start - a.start)[0];
  const person = view.persons.find((x) => x.id === personId) ?? view.persons[0];
  const allAnswered = view.board.every((q) => q.answer);

  const tabs: Array<{ id: Tab; label: Localized; count?: number }> = [
    { id: 'persons', label: T.persons },
    { id: 'evidence', label: T.evidence, count: view.evidence.length },
    { id: 'board', label: T.board },
  ];

  return (
    <div className="deduction">
      <header className="deduction__header">
        <h2>{def.title ? p(def.title) : p(T.board)}</h2>
        <p className="deduction__time" aria-label={locale === 'en' ? 'Time' : 'Idő'}>
          {day ? `${p(day.title)} · ` : ''}
          {clockText}
        </p>
        {view.canHint && !confirmHint && (
          <button type="button" className="btn btn--secondary" onClick={() => setConfirmHint(true)}>
            {p(T.hint)}
          </button>
        )}
        {confirmHint && (
          <div role="group" aria-label={p(T.hint)} className="deduction__confirm">
            <p>{p(T.hintCost)}</p>
            <button
              type="button"
              className="btn"
              onClick={() => {
                act({ type: 'hint' });
                setConfirmHint(false);
              }}
            >
              {p(T.hint)}
            </button>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => setConfirmHint(false)}
            >
              {p(T.cancel)}
            </button>
          </div>
        )}
        {view.hintsUsed > 0 && (
          <p className="deduction__muted">
            {p(T.hintsUsed)}: {view.hintsUsed}
          </p>
        )}
      </header>
      {log}
      <nav className="deduction__tabs" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
          >
            {p(t.label)}
            {t.count !== undefined ? ` (${t.count})` : ''}
          </button>
        ))}
      </nav>

      {tab === 'persons' && person && (
        <section className="deduction__panel deduction__persons" aria-label={p(T.persons)}>
          <ul className="deduction__people">
            {view.persons.map((x) => (
              <li key={x.id}>
                <button
                  type="button"
                  aria-pressed={x.id === person.id}
                  data-absent={!x.available || undefined}
                  onClick={() => {
                    setPersonId(x.id);
                    setConfronting(null);
                  }}
                >
                  {p(x.name)}
                  {x.topics.some((t) => t.fresh) && x.available ? ' •' : ''}
                </button>
              </li>
            ))}
          </ul>
          <article className="deduction__person" aria-label={p(person.name)}>
            <h3>{p(person.name)}</h3>
            {person.role && <p className="deduction__muted">{p(person.role)}</p>}
            {person.portrait && resolveImage?.(person.portrait) && (
              <img className="deduction__portrait" src={resolveImage(person.portrait)} alt="" />
            )}
            <p className="deduction__muted">
              {p(T.trust)}: {'●'.repeat(Math.max(0, person.trust))}
            </p>
            {!person.available ? (
              <p role="status">{person.absentText ? p(person.absentText) : p(T.absent)}</p>
            ) : (
              <>
                <h4>{p(T.topics)}</h4>
                <ul className="deduction__topics">
                  {person.topics.map((t) => (
                    <li key={t.id}>
                      <button
                        type="button"
                        disabled={!t.fresh}
                        onClick={() => act({ type: 'ask', person: person.id, topic: t.id })}
                      >
                        {p(t.label)}
                        {t.fresh ? ` (${p(T.fresh)}, ${t.cost} ${p(T.minutes)})` : ''}
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <h4>{p(T.said)}</h4>
            {person.heard.length === 0 ? (
              <p className="deduction__muted">{p(T.nothingSaid)}</p>
            ) : (
              <ul className="deduction__statements">
                {person.heard.map((s) => (
                  <li key={s.id} data-statement={s.id}>
                    <q>{p(s.text)}</q>
                    {s.challenged && <span className="deduction__badge">{p(T.challenged)}</span>}
                    {person.available && !s.challenged && confronting !== s.id && (
                      <button
                        type="button"
                        className="deduction__small"
                        disabled={view.evidence.length === 0}
                        onClick={() => setConfronting(s.id)}
                      >
                        {p(T.confront)}
                      </button>
                    )}
                    {confronting === s.id && (
                      <div
                        role="group"
                        aria-label={p(T.confronting)}
                        className="deduction__confirm"
                      >
                        <p>{p(T.confronting)}</p>
                        <ul>
                          {view.evidence.map((e) => (
                            <li key={e.id}>
                              <button
                                type="button"
                                onClick={() => {
                                  act({ type: 'confront', statement: s.id, evidence: e.id });
                                  setConfronting(null);
                                }}
                              >
                                {p(e.title)}
                              </button>
                            </li>
                          ))}
                        </ul>
                        <button
                          type="button"
                          className="btn btn--secondary"
                          onClick={() => setConfronting(null)}
                        >
                          {p(T.cancel)}
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </article>
          {view.locations.length > 0 && (
            <section className="deduction__places" aria-label={p(T.places)}>
              <h4>{p(T.places)}</h4>
              <ul>
                {view.locations.map((l) => (
                  <li key={l.id}>
                    <button type="button" onClick={() => act({ type: 'goTo', location: l.id })}>
                      {p(l.label)}
                      {l.cost ? ` (${l.cost} ${p(T.minutes)})` : ''}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </section>
      )}

      {tab === 'evidence' && (
        <section className="deduction__panel" aria-label={p(T.evidence)}>
          {view.evidence.length === 0 ? (
            <p>{p(T.noEvidence)}</p>
          ) : (
            <>
              <p className="deduction__muted">{p(T.compareHint)}</p>
              {selected.length === 2 && (
                <p>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      act({ type: 'synthesize', a: selected[0], b: selected[1] });
                      setSelected([]);
                    }}
                  >
                    {p(T.compare)}
                  </button>
                </p>
              )}
              <ul className="deduction__cards">
                {view.evidence.map((e) => (
                  <li key={e.id}>
                    <button
                      type="button"
                      className="deduction__card"
                      aria-pressed={selected.includes(e.id)}
                      onClick={() =>
                        setSelected((old) =>
                          old.includes(e.id)
                            ? old.filter((x) => x !== e.id)
                            : [...old, e.id].slice(-2),
                        )
                      }
                    >
                      <span className="deduction__muted">
                        {p(T.category[e.category] ?? T.category.object)}
                      </span>
                      <strong>{p(e.title)}</strong>
                      <span>{p(e.text)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      {tab === 'board' && (
        <section className="deduction__panel" aria-label={p(T.board)}>
          <ol className="deduction__board">
            {view.board.map((q) => (
              <li key={q.id}>
                <label>
                  <span>{p(q.prompt)}</span>
                  <select
                    value={q.answer ?? ''}
                    onChange={(e) =>
                      act({ type: 'setAnswer', question: q.id, option: e.target.value || null })
                    }
                  >
                    <option value="">{p(T.choose)}</option>
                    {q.options.map((o) => (
                      <option key={o.id} value={o.id}>
                        {p(o.label)}
                      </option>
                    ))}
                  </select>
                </label>
              </li>
            ))}
          </ol>
          {!allAnswered && <p className="deduction__muted">{p(T.accuseNeeds)}</p>}
          {!confirmAccuse ? (
            <button
              type="button"
              className="btn"
              disabled={!view.canAccuse}
              onClick={() => setConfirmAccuse(true)}
            >
              {p(T.accuse)}
            </button>
          ) : (
            <div role="group" aria-label={p(T.accuse)} className="deduction__confirm">
              <p>{p(T.accuseConfirm)}</p>
              <button type="button" className="btn" onClick={() => act({ type: 'accuse' })}>
                {p(T.yes)}
              </button>
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => setConfirmAccuse(false)}
              >
                {p(T.cancel)}
              </button>
            </div>
          )}
        </section>
      )}
      {extra}
    </div>
  );
}
