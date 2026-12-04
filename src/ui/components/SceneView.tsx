import { localizedLabel } from '../../platform/adventure';
import { successProbability } from '../../engine/core/checks';
import { useLanguage } from '../../platform/language';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { CheckResult } from '../../engine/core/checks';
import type { CheckStat, Choice, StoryNode } from '../../engine/schema';
import { fallbackStatLabel } from '../labels';
import { ComicIcon } from './ComicIcon';
import { DiceRollPanel } from './DiceRollPanel';

type SceneNode = Extract<StoryNode, { kind: 'scene' }>;

export interface SceneViewProps {
  statLabels?: Record<string, string>;
  node: SceneNode;
  choices: Choice[];
  onReroll?: () => void;
  lockedChoices?: { id: string; text: string; reason: string }[];
  canUseCard: (choiceId: string) => boolean;
  cardName?: string;
  /** A próba célszáma az aktuális állapotban; a próbacímke ebből számolja az esélyt. */
  checkTarget?: (stat: CheckStat) => number;
  lastCheck: CheckResult | null;
  imageUrl?: string;
  imageAlt?: string;
  imageFocus?: string;
  passage?: string;
  extras?: ReactNode;
  /** Status row shown right under the illustration. */
  hud?: ReactNode;
  onChoose: (choiceId: string, useCard: boolean) => void;
}

export function SceneView({
  node,
  statLabels,
  choices,
  onReroll,
  lockedChoices,
  canUseCard,
  cardName,
  checkTarget,
  lastCheck,
  imageUrl,
  imageAlt,
  imageFocus,
  passage,
  extras,
  hud,
  onChoose,
}: SceneViewProps) {
  const { locale, t } = useLanguage();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, [node.id]);

  // Hardware keyboard (tablet): 1-9 pick a choice, Enter takes the only choice.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"], dialog[open]'))
        return;
      if (document.querySelector('dialog[open]')) return;
      if (!headingRef.current?.offsetParent) return;
      const list = choices;
      if (/^[1-9]$/.test(event.key)) {
        const choice = list[Number(event.key) - 1];
        if (choice) {
          event.preventDefault();
          onChoose(choice.id, false);
        }
      } else if (
        event.key === 'Enter' &&
        list.length === 1 &&
        !target?.closest('button, a, summary')
      ) {
        event.preventDefault();
        onChoose(list[0].id, false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [choices, onChoose]);

  const showImage = Boolean(imageUrl && imageUrl !== failedUrl);

  return (
    <article className="scene-card" aria-labelledby="scene-heading">
      <div className="scene-card__media">
        {(showImage || imageUrl) && (
          <figure className="scene-card__illustration" data-testid="scene-illustration">
            {showImage ? (
              <img
                src={imageUrl}
                alt={imageAlt ?? node.title}
                loading="lazy"
                style={imageFocus ? { objectPosition: imageFocus } : undefined}
                onError={() => setFailedUrl(imageUrl ?? null)}
              />
            ) : (
              <div
                className="scene-card__placeholder"
                role="img"
                aria-label={imageAlt ?? node.title}
              >
                <span>
                  {t('Illusztráció nem elérhető', 'Illustration unavailable')} · {node.title}
                </span>
              </div>
            )}
          </figure>
        )}
        {hud}
      </div>

      <h1 id="scene-heading" ref={headingRef} tabIndex={-1} className="scene-card__title">
        {node.title}
      </h1>

      {lastCheck && (
        <DiceRollPanel
          result={lastCheck}
          statLabels={statLabels}
          reroll={
            onReroll
              ? {
                  label: `${t('Kártya:', 'Card:')} ${cardName ?? t('Képesség', 'Ability')} – ${t('újradobás', 'reroll')}`,
                  onReroll,
                }
              : undefined
          }
        />
      )}

      <div className="scene-card__text">
        {(passage ? `${passage}\n\n${node.text}` : node.text).split('\n').map((para, idx) => (
          <p key={idx}>{para}</p>
        ))}
      </div>

      {extras}
      {node.hints?.length && (
        <details className="journey-panel">
          <summary>{t('Rejtvénysúgó', 'Puzzle hints')}</summary>
          {node.hints.map((hint, index, hints) => (
            <details key={index}>
              <summary>
                {index === hints.length - 1
                  ? t('Megoldás', 'Solution')
                  : t(`Súgás ${index + 1}`, `Hint ${index + 1}`)}
              </summary>
              <p>{localizedLabel(hint, locale)}</p>
            </details>
          ))}
        </details>
      )}
      <section className="choices" aria-label={t('Választási lehetőségek', 'Choices')}>
        {choices.map((choice) => {
          const isCheck = 'check' in choice;
          const cardEligible = canUseCard(choice.id);

          return (
            <div key={choice.id} className="choice-row">
              <button
                type="button"
                className="btn btn--choice"
                onClick={() => onChoose(choice.id, false)}
              >
                <ComicIcon
                  name={
                    choice.id === 'toronyba'
                      ? 'steps'
                      : /vissza|return/.test(choice.id)
                        ? 'turn'
                        : 'next'
                  }
                />
                <span className="comic-choice-label">{choice.text}</span>
                {isCheck && (
                  <span className="badge badge--check">
                    2d6 ≤{' '}
                    {statLabels?.[choice.check.stat] ??
                      fallbackStatLabel(choice.check.stat, locale)}
                  </span>
                )}
                <ComicIcon name="next" />
              </button>
              {isCheck && checkTarget && (
                <OddsLabel
                  stat={
                    statLabels?.[choice.check.stat] ?? fallbackStatLabel(choice.check.stat, locale)
                  }
                  target={checkTarget(choice.check.stat)}
                />
              )}
              {cardEligible && (
                <button
                  type="button"
                  className="btn btn--card"
                  onClick={() => onChoose(choice.id, true)}
                >
                  {t('Kártya:', 'Card:')} {cardName ?? t('Képesség', 'Ability')}
                </button>
              )}
            </div>
          );
        })}
        {lockedChoices?.map((choice) => (
          <div key={choice.id} className="choice-row choice-row--locked">
            <button type="button" className="btn btn--choice btn--locked" disabled>
              <span className="comic-choice-label">{choice.text}</span>
            </button>
            <p className="choice-locked-reason">
              {t('Zárolt', 'Locked')} · {choice.reason}
            </p>
          </div>
        ))}
      </section>
    </article>
  );
}

function OddsLabel({ stat, target }: { stat: string; target: number }) {
  const { t } = useLanguage();
  const percent = Math.round(successProbability(target) * 100);
  return (
    <p className="choice-odds" data-testid="choice-odds">
      {t(`${stat}-próba`, `${stat} check`)} · 2d6 ≤ {target} ·{' '}
      {t(`kb. ${percent}% esély`, `about ${percent}% chance`)}
    </p>
  );
}
