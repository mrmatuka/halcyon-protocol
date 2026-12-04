import { useLanguage } from '../../platform/language';
import { useEffect, useRef, useState } from 'react';
import type { CheckResult } from '../../engine/core/checks';
import type { StoryNode } from '../../engine/schema';
import { DiceRollPanel } from './DiceRollPanel';

type EndingNode = Extract<StoryNode, { kind: 'ending' }>;

export interface EndingSummary {
  endings: { id: string; title: string; found: boolean; current: boolean }[];
  scenes: { visited: number; total: number };
  hp: { current: number; max: number };
  /** Counted from the run timeline, so runs loaded from old saves may show fewer. */
  checks: { passed: number; total: number };
}

export interface EndingViewProps {
  summary?: EndingSummary;
  statLabels?: Record<string, string>;
  node: EndingNode;
  lastCheck: CheckResult | null;
  imageUrl?: string;
  imageAlt?: string;
  imageFocus?: string;
  onRestart: () => void;
  onRestartSameHero?: () => void;
  onReroll?: { label: string; onReroll: () => void };
  onBranch?: () => void;
  branchMessage?: string;
  onMenu: () => void;
}

export function EndingView({
  summary,
  node,
  statLabels,
  lastCheck,
  imageUrl,
  imageAlt,
  imageFocus,
  onRestart,
  onRestartSameHero,
  onReroll,
  onBranch,
  branchMessage,
  onMenu,
}: EndingViewProps) {
  const { t } = useLanguage();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, [node.id]);

  const isDeath = node.endingType === 'death';
  const showImage = Boolean(imageUrl && imageUrl !== failedUrl);

  return (
    <article
      className={`scene-card ending-card ${isDeath ? 'ending-card--death' : 'ending-card--victory'}`}
      aria-labelledby="ending-heading"
    >
      <p className="ending-card__tag">
        {isDeath
          ? t('Befejezés · Halál', 'Ending · Death')
          : t('Befejezés · Túlélés', 'Ending · Survival')}
      </p>
      <h1 id="ending-heading" ref={headingRef} tabIndex={-1} className="scene-card__title">
        {node.title}
      </h1>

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
            <div className="scene-card__placeholder" role="img" aria-label={imageAlt ?? node.title}>
              <span>
                {t('Illusztráció nem elérhető', 'Illustration unavailable')} · {node.title}
              </span>
            </div>
          )}
        </figure>
      )}

      {lastCheck && <DiceRollPanel result={lastCheck} statLabels={statLabels} reroll={onReroll} />}

      <div className="scene-card__text">
        {node.text.split('\n').map((para, idx) => (
          <p key={idx}>{para}</p>
        ))}
      </div>

      {summary && (
        <section className="ending-summary" aria-label={t('Összegzés', 'Summary')}>
          <dl className="ending-summary__stats">
            <div>
              <dt>{t('Jelenetek', 'Scenes')}</dt>
              <dd>
                {summary.scenes.visited} / {summary.scenes.total}
              </dd>
            </div>
            <div>
              <dt>{t('Életerő', 'Health')}</dt>
              <dd>
                {summary.hp.current} / {summary.hp.max}
              </dd>
            </div>
            {summary.checks.total > 0 && (
              <div>
                <dt>{t('Sikeres próbák', 'Checks passed')}</dt>
                <dd>
                  {summary.checks.passed} / {summary.checks.total}
                </dd>
              </div>
            )}
          </dl>
          <h2 className="ending-summary__title">
            {t('Megtalált befejezések', 'Endings found')} ·{' '}
            {summary.endings.filter((ending) => ending.found).length} / {summary.endings.length}
          </h2>
          <ul className="ending-summary__grid">
            {summary.endings.map((ending) => (
              <li
                key={ending.id}
                data-found={ending.found}
                aria-current={ending.current ? 'true' : undefined}
              >
                {ending.found ? (
                  ending.title
                ) : (
                  <span aria-label={t('Még nem találtad meg', 'Not found yet')}>?</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="ending-card__actions">
        <button type="button" className="btn btn--primary" onClick={onRestart}>
          {t('Új játék', 'New game')}
        </button>
        {onRestartSameHero && (
          <button type="button" className="btn btn--secondary" onClick={onRestartSameHero}>
            {t('Új játék ugyanezzel a hőssel', 'New game with the same hero')}
          </button>
        )}
        {onBranch && (
          <button type="button" className="btn btn--secondary" onClick={onBranch}>
            {t('Vissza az elágazáshoz', 'Back to the branching point')}
          </button>
        )}
        <button type="button" className="btn btn--secondary" onClick={onMenu}>
          {t('Főmenü', 'Main menu')}
        </button>
      </div>
      {branchMessage && <p role="status">{branchMessage}</p>}
    </article>
  );
}
