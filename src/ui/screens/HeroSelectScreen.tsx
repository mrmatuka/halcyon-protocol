import type { Hero } from '../../engine/schema';
import { portraitUrl } from '../../platform/portraits';
import { useLanguage } from '../../platform/language';
import { fallbackStatLabel } from '../labels';

export interface HeroOption {
  hero: Hero;
  custom: boolean;
}

export interface HeroSelectScreenProps {
  heroOptions: HeroOption[];
  selectedHero: Hero | undefined;
  customSelected: boolean;
  statLabels?: Record<string, string>;
  showDifficulty: boolean;
  difficulty: number;
  seedInput: string;
  onSelect: (presetId: string | undefined) => void;
  onDifficulty: (value: number) => void;
  onSeedInput: (value: string) => void;
  onStart: () => void;
  onBack: () => void;
}

/** A karakterválasztó képernyő (kaland előkészítése). Tisztán megjelenítés: az állapot az `App`-nál marad. */
export function HeroSelectScreen({
  heroOptions,
  selectedHero,
  customSelected,
  statLabels,
  showDifficulty,
  difficulty,
  seedInput,
  onSelect,
  onDifficulty,
  onSeedInput,
  onStart,
  onBack,
}: HeroSelectScreenProps) {
  const { t, locale } = useLanguage();
  return (
    <main className="hero-screen">
      <h1>{t('Kaland előkészítése', 'Prepare adventure')}</h1>
      <div className="hero-grid" role="group" aria-label={t('Karakterválasztás', 'Choose a hero')}>
        {heroOptions.map(({ hero, custom }) => {
          const selected = custom === customSelected && selectedHero?.id === hero.id;
          return (
            <button
              type="button"
              key={custom ? 'custom' : `preset:${hero.id}`}
              aria-pressed={selected}
              className={selected ? 'hero-card hero-card--selected' : 'hero-card'}
              onClick={() => onSelect(custom ? undefined : hero.id)}
            >
              {hero.portrait && (
                <img className="profile-portrait" src={portraitUrl(hero.portrait)} alt="" />
              )}
              <strong>{hero.name}</strong>
              <span className="hero-card__role">
                {custom && `${t('Saját karakter', 'Custom character')} · `}
                {hero.role}
              </span>
              {selected ? (
                <>
                  <span className="hero-card__stats hero-stats">
                    {Object.entries(hero.stats).map(([stat, value]) => (
                      <span key={stat} className="hero-stat">
                        <span>
                          {statLabels?.[stat] ?? fallbackStatLabel(stat, locale)} {value}
                        </span>
                        <span className="hero-stat__bar" aria-hidden="true">
                          <span
                            style={{
                              width: `${Math.min(100, Math.round((value / 12) * 100))}%`,
                            }}
                          />
                        </span>
                      </span>
                    ))}
                  </span>
                  <span className="hero-card__stats">{hero.card.description}</span>
                </>
              ) : (
                <span className="hero-card__top">
                  {t('Erősségei:', 'Strengths:')}{' '}
                  {Object.entries(hero.stats)
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 2)
                    .map(
                      ([stat, value]) =>
                        `${statLabels?.[stat] ?? fallbackStatLabel(stat, locale)} ${value}`,
                    )
                    .join(', ')}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {showDifficulty && (
        <label className="seed-row">
          {t('Játékmód', 'Difficulty mode')}
          <select value={difficulty} onChange={(event) => onDifficulty(Number(event.target.value))}>
            <option value={2}>{t('Könnyű (+2 a próbákhoz)', 'Easy (+2 to checks)')}</option>
            <option value={0}>{t('Normál', 'Normal')}</option>
            <option value={-2}>{t('Nehéz (−2 a próbákhoz)', 'Hard (−2 to checks)')}</option>
          </select>
        </label>
      )}
      <details className="hero-advanced">
        <summary>{t('Haladó beállítások', 'Advanced settings')}</summary>
        <div className="seed-row">
          <label htmlFor="seed-input">{t('Seed (opcionális):', 'Seed (optional):')}</label>
          <input
            id="seed-input"
            type="text"
            value={seedInput}
            placeholder={t('Üresen véletlen', 'Leave empty for a random seed')}
            onChange={(e) => onSeedInput(e.target.value)}
          />
        </div>
      </details>

      <div className="topbar__actions hero-actions">
        <button
          type="button"
          className="btn btn--primary"
          disabled={!selectedHero}
          onClick={onStart}
        >
          {selectedHero
            ? `${t('Kaland indítása', 'Start adventure')} – ${selectedHero.name}`
            : t('Kaland indítása', 'Start adventure')}
        </button>
        <button type="button" className="btn btn--secondary" data-android-back onClick={onBack}>
          {t('Vissza', 'Back')}
        </button>
      </div>
    </main>
  );
}
