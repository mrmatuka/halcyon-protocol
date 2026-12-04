import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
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

const monogram = (name: string) =>
  name
    .split(/[\s,]+/)
    .filter((w) => w && w[0] === w[0].toUpperCase() && /\p{L}/u.test(w[0]))
    .slice(0, 2)
    .map((w) => w[0])
    .join('');

/** Kitűzött kártya enyhe, de stabil (azonosítóból számolt) elforgatással. */
const tilt = (id: string) => {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0;
  return `${((Math.abs(h) % 7) - 3) * 0.8}deg`;
};

/** Piros fonal a parafatáblán két kijelölt kártya között. */
function RedString({ board, ids }: { board: React.RefObject<HTMLElement | null>; ids: string[] }) {
  const [line, setLine] = useState<number[] | null>(null);
  useLayoutEffect(() => {
    const measure = () => {
      const root = board.current;
      if (!root || ids.length !== 2) return setLine(null);
      const box = root.getBoundingClientRect();
      const pts = ids.map((id) => {
        const el = root.querySelector(`[data-card="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return [r.left + r.width / 2 - box.left, r.top + 10 - box.top];
      });
      if (pts.some((x) => !x)) return setLine(null);
      setLine([...pts[0]!, ...pts[1]!]);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [board, ids]);
  if (!line) return null;
  const [x1, y1, x2, y2] = line;
  const sag = Math.min(60, Math.hypot(x2 - x1, y2 - y1) / 4);
  return (
    <svg className="corkboard__string" aria-hidden="true">
      <path
        d={`M${x1} ${y1} Q${(x1 + x2) / 2} ${(y1 + y2) / 2 + sag} ${x2} ${y2}`}
        fill="none"
        stroke="#c1121f"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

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
  const boardRef = useRef<HTMLDivElement>(null);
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
          <ul className="deduction__people corkboard__strip">
            {view.persons.map((x) => {
              const img = x.portrait ? resolveImage?.(x.portrait) : undefined;
              return (
                <li key={x.id} style={{ '--tilt': tilt(x.id) } as React.CSSProperties}>
                  <button
                    type="button"
                    className="polaroid"
                    aria-pressed={x.id === person.id}
                    data-absent={!x.available || undefined}
                    onClick={() => {
                      setPersonId(x.id);
                      setConfronting(null);
                    }}
                  >
                    <span className="polaroid__photo" aria-hidden="true">
                      {img ? <img src={img} alt="" /> : monogram(p(x.name))}
                    </span>
                    <span className="polaroid__name">
                      {p(x.name)}
                      {x.topics.some((t) => t.fresh) && x.available ? ' •' : ''}
                    </span>
                  </button>
                </li>
              );
            })}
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
                <ul className="deduction__topics note-chips">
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
              <ul className="deduction__statements speech">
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
              <div className="corkboard" ref={boardRef}>
                <ul className="deduction__cards">
                  {view.evidence.map((e) => (
                    <li key={e.id} style={{ '--tilt': tilt(e.id) } as React.CSSProperties}>
                      <button
                        type="button"
                        className="deduction__card pinned"
                        data-card={e.id}
                        data-category={e.category}
                        aria-pressed={selected.includes(e.id)}
                        onClick={() =>
                          setSelected((old) =>
                            old.includes(e.id)
                              ? old.filter((x) => x !== e.id)
                              : [...old, e.id].slice(-2),
                          )
                        }
                      >
                        <span className="pinned__pin" aria-hidden="true" />
                        <span className="deduction__muted">
                          {p(T.category[e.category] ?? T.category.object)}
                        </span>
                        <strong>{p(e.title)}</strong>
                        <span>{p(e.text)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
                <RedString board={boardRef} ids={selected} />
              </div>
            </>
          )}
        </section>
      )}

      {tab === 'board' && (
        <section className="deduction__panel" aria-label={p(T.board)}>
          <ol className="deduction__board index-cards">
            {view.board.map((q) => (
              <li key={q.id} className="index-card">
                <p className="index-card__prompt" id={`q-${q.id}`}>
                  {p(q.prompt)}
                </p>
                <div role="radiogroup" aria-labelledby={`q-${q.id}`} className="note-chips">
                  {q.options.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      role="radio"
                      aria-checked={q.answer === o.id}
                      onClick={() =>
                        act({
                          type: 'setAnswer',
                          question: q.id,
                          option: q.answer === o.id ? null : o.id,
                        })
                      }
                    >
                      {p(o.label)}
                    </button>
                  ))}
                </div>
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
