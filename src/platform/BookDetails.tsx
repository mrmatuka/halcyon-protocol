import type { ReactNode } from 'react';
import { localizedLabel, type AdventureManifest } from './adventure';
import { useLanguage } from './language';

export function BookDetails({
  manifest,
  title,
  cover,
  children,
}: {
  manifest?: AdventureManifest;
  title: string;
  cover?: ReactNode;
  children: ReactNode;
}) {
  const { locale, t } = useLanguage();
  return (
    <main className="menu-screen">
      <header className="book-details__header">
        {cover && <div className="book-details__cover">{cover}</div>}
        <div>
          <h1 className="menu-screen__title">{title}</h1>
          {manifest && (
            <p className="muted">
              {localizedLabel(manifest.genre, locale)} ·{' '}
              {
                {
                  easy: t('Könnyű', 'Easy'),
                  normal: t('Normál', 'Normal'),
                  hard: t('Nehéz', 'Hard'),
                }[manifest.difficulty]
              }{' '}
              · {manifest.minutes} {t('perc', 'min')}
            </p>
          )}
        </div>
      </header>
      <p className="menu-screen__subtitle">
        {manifest
          ? localizedLabel(manifest.description, locale)
          : t('Elágazó, interaktív kalandjáték.', 'An interactive branching adventure.')}
      </p>
      {manifest?.contentNote && (
        <p className="muted">{localizedLabel(manifest.contentNote, locale)}</p>
      )}
      {children}
    </main>
  );
}
