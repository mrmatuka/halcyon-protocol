import { useState } from 'react';
import type { GameState, StoryNode } from '../../engine/schema';
import type { Content } from '../../engine/story/validate';
import { playerStorage } from '../../persistence/playerStorage';
import { localizedLabel } from '../../platform/adventure';
import { useLanguage } from '../../platform/language';

export function SceneEvidence({
  node,
  image,
}: {
  node: StoryNode;
  image?: { url: string; alt: string };
}) {
  const { locale, t } = useLanguage();
  return node.evidence?.map((entry, index) => (
    <details key={index}>
      <summary>{localizedLabel(entry.title, locale)}</summary>
      <details>
        <summary>{t('Lelet vizsgálata', 'Inspect evidence')}</summary>
        <blockquote className="evidence-text">{localizedLabel(entry.text, locale)}</blockquote>
        {entry.kind === 'document' && image && (
          <img className="evidence-image" src={image.url} alt={image.alt} loading="lazy" />
        )}
      </details>
    </details>
  ));
}

export function RunRecap({
  state,
  content,
  open = false,
}: {
  state: GameState;
  content: Content;
  open?: boolean;
}) {
  const { locale, t } = useLanguage();
  const current = content.story.nodes.find((node) => node.id === state.nodeId);
  const last = state.timeline
    ?.slice()
    .reverse()
    .find((step) => !content.story.nodes.find((node) => node.id === step.before.nodeId)?.compact);
  const source = last && content.story.nodes.find((node) => node.id === last.before.nodeId);
  const choice =
    source?.kind === 'scene'
      ? source.choices.find((entry) => entry.id === last?.choiceId)
      : undefined;
  const found = content.items.filter((item) => state.items.includes(item.id));
  return (
    <details className="journey-panel" open={open || undefined}>
      <summary>{t('Eddig történt', 'Story so far')}</summary>
      {current?.chapter && <p>{localizedLabel(current.chapter, locale)}</p>}
      {current && (
        <p>
          <strong>{current.title}</strong>
        </p>
      )}
      {choice && (
        <p>
          {t('Utolsó döntés', 'Last choice')} · {choice.text}
        </p>
      )}
      {found.length > 0 && (
        <p>
          {t('Megszerzett nyomok és tárgyak', 'Clues and items collected')} ·{' '}
          {found.map((item) => item.name).join(', ')}
        </p>
      )}
    </details>
  );
}

export function RunJournal({
  state,
  content,
  adventureId,
  onFork,
  imageAt,
}: {
  state: GameState;
  content: Content;
  adventureId?: string;
  onFork?: (index: number) => void;
  imageAt?: (id: string) => { url: string; alt: string } | undefined;
}) {
  const { t, locale } = useLanguage();
  const byId = new Map(content.story.nodes.map((node) => [node.id, node]));
  const visited = [...new Set(state.route?.nodeIds ?? [state.nodeId])].reverse();
  const timeline = state.timeline ?? [];
  const entries = visited.flatMap((id) =>
    (byId.get(id)?.evidence ?? []).map((evidence, index) => ({
      id: `${id}:${index}`,
      evidence,
    })),
  );
  const [left, setLeft] = useState('');
  const [right, setRight] = useState('');
  const key = adventureId && `kalandjatek:notes:${adventureId}:${state.runId ?? 'legacy'}`;
  const [notes, setNotes] = useState(() => (key ? (playerStorage.getItem(key) ?? '') : ''));
  return (
    <div className="journey-panel">
      <RunRecap state={state} content={content} />
      <details>
        <summary>{t('Bizonyítékdosszié', 'Evidence dossier')}</summary>
        {content.items
          .filter((item) => state.items.includes(item.id))
          .map((item) => (
            <p key={item.id}>
              <strong>{item.name}</strong> · {item.description}
            </p>
          ))}
        {visited.map((id) => {
          const node = byId.get(id);
          if (!node?.evidence?.length) return null;
          return (
            <section key={id}>
              <h3>{node.title}</h3>
              <SceneEvidence node={node} image={imageAt?.(id)} />
            </section>
          );
        })}
        {entries.length > 1 && (
          <details>
            <summary>{t('Nyomok összevetése', 'Compare clues')}</summary>
            <div className="evidence-comparison">
              {(
                [
                  [left, setLeft, t('Első nyom', 'First clue')],
                  [right, setRight, t('Második nyom', 'Second clue')],
                ] as const
              ).map(([id, setId, label]) => (
                <div key={label}>
                  <label className="editor-field">
                    {label}
                    <select value={id} onChange={(event) => setId(event.target.value)}>
                      <option value="">{t('Válassz nyomot', 'Select a clue')}</option>
                      {entries.map((entry) => (
                        <option key={entry.id} value={entry.id}>
                          {localizedLabel(entry.evidence.title, locale)}
                        </option>
                      ))}
                    </select>
                  </label>
                  {entries
                    .filter((entry) => entry.id === id)
                    .map((entry) => (
                      <blockquote className="evidence-text" key={entry.id}>
                        {localizedLabel(entry.evidence.text, locale)}
                      </blockquote>
                    ))}
                </div>
              ))}
            </div>
          </details>
        )}
        <label className="editor-field">
          {t('Saját feljegyzések', 'Personal notes')}
          <textarea
            value={notes}
            maxLength={10000}
            rows={4}
            onChange={(event) => {
              setNotes(event.target.value);
              if (key) playerStorage.setItem(key, event.target.value);
            }}
          />
        </label>
      </details>
      <details>
        <summary>{t('Döntések története', 'Choice history')}</summary>
        {timeline.length === 0 && (
          <p>
            {t('Itt jelennek meg a következő döntéseid.', 'Future decisions will appear here.')}
          </p>
        )}
        <ol reversed>
          {timeline
            .map((step, index) => ({ step, index }))
            .reverse()
            .map(({ step, index }) => {
              const source = byId.get(step.before.nodeId);
              if (source?.compact) return null;
              const target = byId.get(step.target);
              const choice =
                source?.kind === 'scene'
                  ? source.choices.find(({ id }) => id === step.choiceId)
                  : undefined;
              return (
                <li key={index}>
                  <p>
                    <strong>{source?.title}</strong> ·{' '}
                    {choice?.text ?? t('Korábbi döntés', 'Earlier choice')} → {target?.title}
                  </p>
                  {step.outcome !== 'chosen' && (
                    <p>
                      {step.outcome === 'success'
                        ? t('Sikeres próba', 'Successful check')
                        : t('Sikertelen próba', 'Failed check')}
                    </p>
                  )}
                  {onFork && source?.kind === 'scene' && (
                    <button
                      type="button"
                      className="btn btn--secondary"
                      onClick={() => onFork(index)}
                    >
                      {t('Új ág innen', 'Fork from here')}
                    </button>
                  )}
                </li>
              );
            })}
        </ol>
      </details>
    </div>
  );
}
