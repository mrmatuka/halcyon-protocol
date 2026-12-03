import { useEffect, useId, useRef, useState } from 'react';
import { useLanguage } from '../../platform/language';
import { successProbability, type CheckResult } from '../../engine/core/checks';
import { fallbackStatLabel } from '../labels';
import { ComicIcon } from './ComicIcon';
import { rollHaptic } from '../../platform/haptics';

export interface DiceRollPanelProps {
  statLabels?: Record<string, string>;
  result: CheckResult;
  /** Offered after a failed check when the hero card can still be used on it. */
  reroll?: { label: string; onReroll: () => void };
}

/**
 * Bottom sheet with the outcome of a 2d6 check. It is a native modal <dialog>, so focus is trapped,
 * Escape closes it and the Android back button (which closes the open dialog) works too.
 */
export function DiceRollPanel({ result, statLabels, reroll }: DiceRollPanelProps) {
  const { locale, t } = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [dismissed, setDismissed] = useState<CheckResult | null>(null);
  const hidden = dismissed === result;

  useEffect(() => {
    if (!hidden && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [hidden]);

  const success = result.success;
  useEffect(() => {
    rollHaptic(success);
  }, [result, success]);

  if (hidden) return null;

  const statLabel = statLabels?.[result.stat] ?? fallbackStatLabel(result.stat, locale);
  const modText =
    result.modifier !== 0
      ? ` (${result.baseStat} ${result.modifier > 0 ? '+' : '−'} ${Math.abs(result.modifier)})`
      : '';
  const percent = Math.round(successProbability(result.target) * 100);

  return (
    <dialog
      ref={dialog}
      className={`dice-panel ${result.success ? 'dice-panel--success' : 'dice-panel--failure'}`}
      aria-labelledby={titleId}
      onClose={() => setDismissed(result)}
    >
      <div className="dice-panel__dice" aria-hidden="true">
        {result.dice ? (
          result.dice.map((value, index) => (
            <span
              key={index}
              className="dice-panel__die"
              style={{ animationDelay: `${index * 80}ms` }}
            >
              {value}
            </span>
          ))
        ) : (
          <ComicIcon name="star" />
        )}
      </div>
      <div role="status" aria-live="polite" className="dice-panel__result">
        <h2 id={titleId} className="dice-panel__header">
          <strong>{t(`${statLabel}-próba:`, `${statLabel} check:`)}</strong>{' '}
          <span className="dice-panel__outcome">
            <ComicIcon name={result.success ? 'check' : 'close'} />
            {result.success ? t('Siker', 'Success') : t('Kudarc', 'Failure')}
          </span>
        </h2>
        <p className="dice-panel__details">
          {result.cardUsed === 'autoSuccess' ? (
            t(
              'Képességkártya aktiválva — automatikus siker.',
              'Ability card activated. Automatic success.',
            )
          ) : (
            <>
              {t('Dobás:', 'Roll:')}{' '}
              <strong>
                {result.dice![0]} + {result.dice![1]} = {result.total}
              </strong>{' '}
              ({t('célszám:', 'target:')} ≤ {result.target}
              {modText})
              {result.rerolledFrom && (
                <span className="dice-panel__reroll">
                  {' '}
                  · {t('Kártya újradobás (első dobás:', 'Card reroll (first roll:')}{' '}
                  {result.rerolledFrom.dice[0]} + {result.rerolledFrom.dice[1]} ={' '}
                  {result.rerolledFrom.total})
                </span>
              )}
            </>
          )}
        </p>
      </div>
      <div className="dice-panel__odds">
        <div className="dice-panel__bar" aria-hidden="true">
          <span style={{ width: `${percent}%` }} />
        </div>
        <span>{t(`Esély: kb. ${percent}%`, `Chance: about ${percent}%`)}</span>
      </div>
      {reroll && !result.success && (
        <button
          type="button"
          className="btn btn--card"
          onClick={() => {
            dialog.current?.close();
            reroll.onReroll();
          }}
        >
          {reroll.label}
        </button>
      )}
      <button type="button" className="btn btn--primary" onClick={() => dialog.current?.close()}>
        {t('Tovább a történetben', 'Continue the story')}
      </button>
    </dialog>
  );
}
