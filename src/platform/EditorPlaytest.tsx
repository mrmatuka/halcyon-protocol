import { useState } from 'react';
import { evaluateCondition } from '../engine/core/conditions';
import { createInitialState } from '../engine/story/engine';
import { createRng } from '../engine/core/rng';
import type { Condition, StoryNode } from '../engine/schema';
import { temporarySaveRepository } from '../persistence/MemorySaveRepository';
import { App } from '../ui/App';
import { localizedContent, type Adventure } from './adventure';
import { choiceEffects } from './editorChoices';
import { useLanguage } from './language';

function requirements(condition: Condition): string[] {
  switch (condition.type) {
    case 'all':
    case 'any':
      return condition.conditions.flatMap(requirements);
    case 'not':
      return requirements(condition.condition);
    case 'hasItem':
      return [condition.itemId];
    case 'flag':
      return [condition.flag];
    case 'hero':
      return [condition.heroId];
    case 'statAtLeast':
      return [condition.stat];
    case 'counterAtLeast':
    case 'counterBelow':
      return [condition.counter];
    case 'hasClue':
      return [condition.clueId];
    case 'clockBefore':
      return [];
  }
}

export function EditorPlaytest({
  adventure,
  node,
  onClose,
}: {
  adventure: Adventure;
  node: StoryNode;
  onClose: () => void;
}) {
  const { locale, t } = useLanguage();
  const content = localizedContent(adventure, locale);
  const [heroId, setHeroId] = useState(content.heroes[0].id);
  const [items, setItems] = useState<string[]>([]);
  const [flags, setFlags] = useState<string[]>([]);
  const [seed, setSeed] = useState('1');
  const [started, setStarted] = useState(false);
  const [repo] = useState(temporarySaveRepository);
  const state = createInitialState(content, heroId);
  state.nodeId = node.id;
  state.endingId = node.kind === 'ending' ? node.id : null;
  state.route = { nodeIds: [node.id], partial: node.id !== content.story.startNodeId };
  state.items = items;
  state.flags = Object.fromEntries(flags.map((flag) => [flag, true]));
  const sources = content.story.nodes.flatMap((entry) =>
    entry.kind === 'scene'
      ? [
          {
            id: entry.id,
            title: entry.title,
            effects: entry.choices.flatMap(choiceEffects),
          },
        ]
      : [],
  );
  const flagNames = [
    ...new Set(
      sources.flatMap(({ effects }) =>
        effects.flatMap((effect) => (effect.type === 'setFlag' ? [effect.flag] : [])),
      ),
    ),
  ];
  const toggle = (values: string[], id: string) =>
    values.includes(id) ? values.filter((value) => value !== id) : [...values, id];
  return (
    <section className="app-shell" aria-label={t('Próbajáték', 'Playtest')}>
      <button type="button" className="btn btn--secondary" onClick={onClose}>
        {t('Próbajáték bezárása', 'Close playtest')}
      </button>
      {started ? (
        <App
          content={content}
          manifest={adventure.manifest}
          initialRun={{ state, rng: createRng(seed) }}
          saveRepository={repo}
          onLibrary={onClose}
          resolveIllustration={(id) => {
            const image = adventure.illustrations[id];
            return image
              ? {
                  url: adventure.images[image.path],
                  alt:
                    adventure.translations[`image.${id}.alt`] &&
                    locale !== adventure.manifest.defaultLocale
                      ? adventure.translations[`image.${id}.alt`]
                      : image.alt,
                }
              : undefined;
          }}
        />
      ) : (
        <div className="platform-fields journey-panel">
          <h2>
            {t('Próbajáték innen', 'Playtest from here')} · {node.title}
          </h2>
          <label>
            {t('Hős', 'Hero')}
            <select value={heroId} onChange={(e) => setHeroId(e.target.value)}>
              {content.heroes.map((hero) => (
                <option value={hero.id} key={hero.id}>
                  {hero.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Seed <input value={seed} onChange={(e) => setSeed(e.target.value)} />
          </label>
          {content.items.length > 0 && (
            <fieldset>
              <legend>{t('Tárgyak', 'Items')}</legend>
              {content.items.map((item) => (
                <label key={item.id}>
                  <input
                    type="checkbox"
                    checked={items.includes(item.id)}
                    onChange={() => setItems(toggle(items, item.id))}
                  />
                  {item.name}
                </label>
              ))}
            </fieldset>
          )}
          {flagNames.length > 0 && (
            <fieldset>
              <legend>{t('Történetállapot', 'Story state')}</legend>
              {flagNames.map((flag) => (
                <label key={flag}>
                  <input
                    type="checkbox"
                    checked={flags.includes(flag)}
                    onChange={() => setFlags(toggle(flags, flag))}
                  />
                  {flag}
                </label>
              ))}
            </fieldset>
          )}
          {node.kind === 'scene' && (
            <details>
              <summary>{t('Feltételvizsgáló', 'Condition inspector')}</summary>
              {node.choices.map((choice) => {
                const condition = choice.condition;
                const ready = !condition || evaluateCondition(condition, state);
                const keys = condition ? requirements(condition) : [];
                const producers = sources.filter(({ effects }) =>
                  effects.some(
                    (effect) =>
                      (effect.type === 'addItem' && keys.includes(effect.itemId)) ||
                      (effect.type === 'setFlag' && keys.includes(effect.flag)) ||
                      (effect.type === 'changeStat' && keys.includes(effect.stat)),
                  ),
                );
                return (
                  <div key={choice.id}>
                    <p>
                      <strong>{choice.text}</strong> ·{' '}
                      {ready ? t('Elérhető', 'Available') : t('Zárolt', 'Locked')}
                    </p>
                    {keys.length > 0 && (
                      <p>
                        {t('Feltételben szerepel', 'Referenced by the condition')} ·{' '}
                        {keys.join(', ')}
                      </p>
                    )}
                    {producers.length > 0 && (
                      <p>
                        {t('Lehetséges forrás', 'Possible source')} ·{' '}
                        {producers.map((source) => source.title).join(', ')}
                      </p>
                    )}
                  </div>
                );
              })}
            </details>
          )}
          <button type="button" className="btn btn--primary" onClick={() => setStarted(true)}>
            {t('Próbajáték indítása', 'Start playtest')}
          </button>
        </div>
      )}
    </section>
  );
}
