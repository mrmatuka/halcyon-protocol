import { useEffect } from 'react';
import type { TownView } from '../../engine/town/engine';
import type { Localized } from '../../engine/explore/schema';

type Locale = 'hu' | 'en';
const pick = (t: Localized, locale: Locale) => (locale === 'en' && t.en ? t.en : t.hu);

const T = {
  here: { hu: 'Itt van', en: 'Here' },
  nobody: { hu: 'Most nincs itt senki.', en: 'There is no one here now.' },
  ask: { hu: 'Kérdezd', en: 'Ask' },
  fresh: { hu: 'új', en: 'new' },
  minutes: { hu: 'perc', en: 'min' },
  wait: { hu: 'Várakozás', en: 'Wait' },
  waitFor: { hu: 'Vársz', en: 'Wait' },
  knowledge: { hu: 'Amit tudok', en: 'What I know' },
  noKnowledge: { hu: 'Még semmit.', en: 'Nothing yet.' },
  schedule: { hu: 'Menetrend', en: 'Schedule' },
  noSchedule: {
    hu: 'Még senkit nem figyeltél meg. Akivel találkozol, annak a helye és ideje ide kerül – a hurkokon át is.',
    en: 'You have not observed anyone yet. Whoever you meet is noted here with place and time – across loops too.',
  },
  talks: { hu: 'Beszélgetések', en: 'Conversations' },
};

const hhmm = (m: number) => {
  const x = ((m % 1440) + 1440) % 1440;
  return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
};

/** Időhurok: a helyszínen lévő emberek, a várakozás és a hurkokon átívelő napló. */
export function TownPanels({
  view,
  locale,
  act,
  focus,
  resolveImage,
  only,
}: {
  view: TownView;
  locale: Locale;
  act: (action: Record<string, unknown>) => void;
  /** A jeleneten megérintett szereplő: a beszélgetése a képernyőre gördül és kiemelt. */
  focus?: string | null;
  resolveImage?: (path: string) => string | undefined;
  /** Csak egy rész (alsó lapokhoz): az emberek, egy ember, a várakozás vagy a napló. */
  only?: 'people' | 'person' | 'wait' | 'journal';
}) {
  const show = (part: 'people' | 'wait' | 'journal') =>
    !only || only === part || (only === 'person' && part === 'people');
  const people = only === 'person' ? view.people.filter((x) => x.id === focus) : view.people;
  const p = (t: Localized) => pick(t, locale);
  useEffect(() => {
    if (!focus) return;
    document
      .getElementById(`town-person-${focus}`)
      ?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  }, [focus]);
  return (
    <>
      {show('people') && (
        <section aria-label={only ? undefined : p(T.here)} className="town-people">
          {!only && <h3>{p(T.here)}</h3>}
          {people.length === 0 ? (
            <p>{p(T.nobody)}</p>
          ) : (
            people.map((person) => (
              <article
                key={person.id}
                id={`town-person-${person.id}`}
                aria-label={p(person.name)}
                className="town-person"
                data-focus={focus === person.id || undefined}
              >
                <header className="town-person__head">
                  {person.portrait && resolveImage?.(person.portrait) && (
                    <img
                      className="town-person__thumb"
                      src={resolveImage(person.portrait)}
                      alt=""
                    />
                  )}
                  <div>
                    <h4>{p(person.name)}</h4>
                    {person.role && <p className="town-person__role">{p(person.role)}</p>}
                  </div>
                </header>
                {person.activity && <p className="town-person__activity">{p(person.activity)}</p>}
                <ul className="town-person__topics">
                  {person.topics.map((t) => (
                    <li key={t.id}>
                      <button
                        type="button"
                        disabled={!t.fresh}
                        onClick={() => act({ type: 'talk', npc: person.id, topic: t.id })}
                      >
                        {p(t.label)}
                        {t.fresh ? ` (${p(T.fresh)}, ${t.cost} ${p(T.minutes)})` : ''}
                      </button>
                    </li>
                  ))}
                </ul>
                {person.heard.length > 0 && (
                  <ul className="town-heard">
                    {person.heard.map((s) => (
                      <li key={s.id}>
                        <q>{p(s.text)}</q>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            ))
          )}
        </section>
      )}
      {show('wait') && (
        <section aria-label={only ? undefined : p(T.wait)} className="town-wait">
          {!only && <h3>{p(T.wait)}</h3>}
          {view.waits.map((m) => (
            <button key={m} type="button" onClick={() => act({ type: 'wait', minutes: m })}>
              {p(T.waitFor)} {m} {p(T.minutes)}
            </button>
          ))}
        </section>
      )}
      {show('journal') && (
        <>
          <details className="town-journal" open>
            <summary>{p(T.knowledge)}</summary>
            {view.notes.length === 0 ? (
              <p>{p(T.noKnowledge)}</p>
            ) : (
              <ul aria-label={p(T.knowledge)}>
                {view.notes.map((n) => (
                  <li key={n.id}>
                    <strong>{p(n.title)}</strong> – {p(n.text)}
                  </li>
                ))}
              </ul>
            )}
          </details>
          <details className="town-journal">
            <summary>{p(T.schedule)}</summary>
            {view.schedule.length === 0 ? (
              <p>{p(T.noSchedule)}</p>
            ) : (
              <table aria-label={p(T.schedule)}>
                <tbody>
                  {view.schedule.map((s) => (
                    <tr key={`${s.npc}@${s.location}@${s.from}`}>
                      <td>
                        {hhmm(s.from)}–{hhmm(s.to)}
                      </td>
                      <td>{p(s.name)}</td>
                      <td>{p(s.place)}</td>
                      <td>{s.activity ? p(s.activity) : ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </details>
          {view.journal.length > 0 && (
            <details className="town-journal">
              <summary>{p(T.talks)}</summary>
              {view.journal.map((j) => (
                <div key={j.npc}>
                  <h4>{p(j.name)}</h4>
                  <ul>
                    {j.lines.map((line, i) => (
                      <li key={i}>
                        <q>{p(line)}</q>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </details>
          )}
        </>
      )}
    </>
  );
}
