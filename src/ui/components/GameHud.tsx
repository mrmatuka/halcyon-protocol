import { useLanguage } from '../../platform/language';
import type { GameState, Hero } from '../../engine/schema';
import { fallbackStatLabel } from '../labels';

export interface GameHudProps {
  hero: Hero;
  state: GameState;
  statLabels?: Record<string, string>;
  onOpen: () => void;
}

/** One-line status under the scene image: health, luck and the ability card. Tapping opens the journal. */
export function GameHud({ hero, state, statLabels, onOpen }: GameHudProps) {
  const { locale, t } = useLanguage();
  const hp = state.stats.eletero;
  const hpPercent = Math.max(0, Math.min(100, Math.round((hp / state.maxHp) * 100)));
  const hpLabel = statLabels?.eletero ?? fallbackStatLabel('eletero', locale);
  const luckLabel = statLabels?.szerencse ?? fallbackStatLabel('szerencse', locale);
  const cardState = state.cardUsed ? t('Elhasználva', 'Used') : t('Kész', 'Ready');

  return (
    <button
      type="button"
      className="game-hud"
      data-testid="game-hud"
      aria-label={t(
        `Karakter megnyitása: ${hpLabel} ${hp} / ${state.maxHp}, ${luckLabel} ${state.stats.szerencse}, ${hero.card.name}: ${cardState}`,
        `Open character: ${hpLabel} ${hp} / ${state.maxHp}, ${luckLabel} ${state.stats.szerencse}, ${hero.card.name}: ${cardState}`,
      )}
      onClick={onOpen}
    >
      <span className="game-hud__item game-hud__hp">
        <span>{hpLabel}</span>
        <span className="hp-bar" aria-hidden="true">
          <span className="hp-bar__fill" style={{ width: `${hpPercent}%` }} />
        </span>
        <strong>
          {hp} / {state.maxHp}
        </strong>
      </span>
      <span className="game-hud__item">
        <span>{luckLabel}</span>
        <strong>{state.stats.szerencse}</strong>
      </span>
      <span className="game-hud__item">
        <span>{hero.card.name}</span>
        <strong className={state.cardUsed ? 'game-hud__used' : undefined}>{cardState}</strong>
      </span>
    </button>
  );
}
