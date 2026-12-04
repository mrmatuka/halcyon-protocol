import { useEffect, useState } from 'react';
import type { SlotId } from '../../persistence/saveRepository';
import { slotLabel } from '../../ui/labels';
import { ComicIcon } from '../../ui/components/ComicIcon';
import { localizedLabel, type Locale } from '../adventure';
import type { CatalogEntry } from '../catalog';
import { BookArt } from '../BookArt';
import { OfflineBook } from '../OfflineBook';
import { PlatformHeading } from '../PlatformHeading';

export type ResumeSave = {
  slotId: SlotId;
  nodeTitle: string;
  savedAt: string;
  heroName?: string;
  hp?: number;
  maxHp?: number;
  scenes?: number;
  nodeId?: string;
  heroId?: string;
  customPortrait?: string;
  lastStep?: { choiceId: string; before: { nodeId: string } };
};

export type ResumePreview = {
  imageUrl?: string;
  imageAlt?: string;
  portraitUrl?: string;
  lastChoice?: string;
};

function usePreview(
  entry: CatalogEntry,
  save: ResumeSave,
  load: ResumeScreenProps['loadPreview'],
  enabled: boolean,
): ResumePreview | undefined {
  const [preview, setPreview] = useState<ResumePreview>();
  useEffect(() => {
    if (!enabled || !load) return;
    let current = true;
    void load(entry, save)
      .then((value) => current && setPreview(value))
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [entry, save, load, enabled]);
  return preview;
}

function ResumeCard({
  entry,
  save,
  loadPreview,
  latest,
  children,
}: {
  entry: CatalogEntry;
  save: ResumeSave;
  loadPreview: ResumeScreenProps['loadPreview'];
  latest: boolean;
  children: (preview: ResumePreview | undefined) => React.ReactNode;
}) {
  return <>{children(usePreview(entry, save, loadPreview, latest))}</>;
}

type ResumeScreenProps = {
  locale: Locale;
  ongoing: {
    entry: CatalogEntry;
    save: ResumeSave;
  }[];
  /** Optional rich preview for the latest card (scene image, portrait, last choice). */
  loadPreview?: (entry: CatalogEntry, save: ResumeSave) => Promise<ResumePreview | undefined>;
  busy: boolean;
  error: string;
  onHelp: () => void;
  onContinue: (entry: CatalogEntry, slot: SlotId) => void;
  onBrowse: () => void;
  suggestion?: CatalogEntry;
  onStart?: (entry: CatalogEntry) => void;
};

function relativeTime(iso: string, locale: string): string | undefined {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return undefined;
  const seconds = Math.round((then - Date.now()) / 1000);
  const formatter = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  for (const [unit, size] of [
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ] as const) {
    if (Math.abs(seconds) >= size) return formatter.format(Math.round(seconds / size), unit);
  }
  return formatter.format(0, 'minute');
}

export function ResumeScreen(p: ResumeScreenProps) {
  const {
    locale,
    ongoing,
    busy,
    error,
    onHelp,
    onContinue,
    onBrowse,
    suggestion,
    onStart,
    loadPreview,
  } = p;
  const isHu = locale === 'hu';
  const resumeLabel = isHu ? 'Folytatás' : 'Continue';
  return (
    <main className="app-shell comic-resume">
      <PlatformHeading title={resumeLabel} onHelp={onHelp} />
      <div className="comic-resume__content">
        {busy && <p role="status">{isHu ? 'Kaland betöltése…' : 'Loading adventure…'}</p>}
        {error && (
          <p role="alert" className="error-text">
            {error}
          </p>
        )}
        {ongoing.length > 0 ? (
          <div className="comic-resume__grid" data-count={Math.min(ongoing.length, 3)}>
            {ongoing.map(({ entry, save }, index) => {
              const title = localizedLabel(entry.manifest.title, locale);
              return (
                <ResumeCard
                  key={entry.version ?? entry.manifest.id}
                  entry={entry}
                  save={save}
                  loadPreview={loadPreview}
                  latest={index === 0}
                >
                  {(preview) => (
                    <article
                      className="comic-resume__cover"
                      data-latest={index === 0 ? '' : undefined}
                    >
                      {index === 0 && ongoing.length > 1 && (
                        <p className="comic-resume__badge">{isHu ? 'Legutóbbi' : 'Latest'}</p>
                      )}
                      {preview?.imageUrl ? (
                        <img
                          className="comic-resume__scene"
                          src={preview.imageUrl}
                          alt={preview.imageAlt ?? ''}
                        />
                      ) : (
                        <BookArt entry={entry} title={title} />
                      )}
                      <div className="comic-resume__caption">
                        <h2>{title}</h2>
                        {save.heroName && (
                          <p className="comic-resume__hero">
                            {preview?.portraitUrl && (
                              <img
                                className="comic-resume__portrait"
                                src={preview.portraitUrl}
                                alt=""
                              />
                            )}
                            {save.heroName}
                            {save.hp !== undefined && save.maxHp !== undefined && (
                              <>
                                {' · '}
                                {isHu ? 'Életerő' : 'Health'} {save.hp} / {save.maxHp}
                              </>
                            )}
                            {save.scenes !== undefined && (
                              <>
                                {' · '}
                                {save.scenes}{' '}
                                {isHu ? 'jelenet' : save.scenes === 1 ? 'scene' : 'scenes'}
                              </>
                            )}
                          </p>
                        )}
                        <p className="comic-resume__last">
                          {save.nodeTitle} · {slotLabel(save.slotId, locale)} ·{' '}
                          <time dateTime={save.savedAt}>{relativeTime(save.savedAt, locale)}</time>
                        </p>
                        {preview?.lastChoice && (
                          <p className="comic-resume__choice">
                            {isHu ? 'Legutóbb:' : 'Last choice:'} {preview.lastChoice}
                          </p>
                        )}
                        <OfflineBook entry={entry} statusOnly />
                        <button
                          type="button"
                          className="btn btn--primary"
                          aria-label={isHu ? `Folytatás – ${title}` : `Continue – ${title}`}
                          disabled={busy}
                          onClick={() => onContinue(entry, save.slotId)}
                        >
                          <ComicIcon name="play" />
                          {resumeLabel}
                        </button>
                      </div>
                    </article>
                  )}
                </ResumeCard>
              );
            })}
          </div>
        ) : (
          <div className="comic-resume__empty">
            <p>
              {isHu ? 'Nincs folyamatban lévő kalandod.' : 'You have no adventures in progress.'}
            </p>
            {suggestion && onStart && (
              <article className="comic-resume__cover comic-resume__suggestion">
                <BookArt
                  entry={suggestion}
                  title={localizedLabel(suggestion.manifest.title, locale)}
                />
                <div className="comic-resume__caption">
                  <h2>{localizedLabel(suggestion.manifest.title, locale)}</h2>
                  <p className="comic-resume__last">
                    {isHu ? 'Ajánlott kezdés' : 'Suggested start'} · {suggestion.manifest.minutes}{' '}
                    {isHu ? 'perc' : 'min'}
                  </p>
                  <button
                    type="button"
                    className="btn btn--primary"
                    aria-label={
                      isHu
                        ? `Kezdés – ${localizedLabel(suggestion.manifest.title, locale)}`
                        : `Start – ${localizedLabel(suggestion.manifest.title, locale)}`
                    }
                    disabled={busy}
                    onClick={() => onStart(suggestion)}
                  >
                    <ComicIcon name="play" />
                    {isHu ? 'Kezdés' : 'Start'}
                  </button>
                </div>
              </article>
            )}
            <button type="button" className="btn btn--secondary" onClick={onBrowse}>
              {isHu ? 'Tovább a Kalandpolcra' : 'Browse Adventure Shelf'}
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
