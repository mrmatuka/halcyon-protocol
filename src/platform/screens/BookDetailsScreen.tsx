import { localizedLabel, type Locale } from '../adventure';
import type { CatalogEntry } from '../catalog';
import { BookArt } from '../BookArt';
import { BookDetails } from '../BookDetails';

type BookDetailsScreenProps = {
  locale: Locale;
  entry: CatalogEntry;
  busy: boolean;
  error: string;
  downloadedBytes: number;
  onDownload: () => void;
  onBack: () => void;
};

export function BookDetailsScreen(p: BookDetailsScreenProps) {
  const { locale, entry, busy, error, downloadedBytes, onDownload, onBack } = p;
  const isHu = locale === 'hu';
  return (
    <div className="app-shell comic-adventure">
      <BookDetails
        manifest={entry.manifest}
        title={localizedLabel(entry.manifest.title, locale)}
        cover={<BookArt entry={entry} title={localizedLabel(entry.manifest.title, locale)} />}
      >
        {entry.downloadBytes !== undefined && (
          <p className="muted">
            {isHu ? 'Letöltés mérete' : 'Download size'} ·{' '}
            {new Intl.NumberFormat(locale, {
              style: 'unit',
              unit: 'megabyte',
              maximumFractionDigits: 1,
            }).format(entry.downloadBytes / 1_000_000)}
          </p>
        )}
        {busy && (
          <div role="status" className="book-details__progress">
            <span>
              {entry.downloadBytes && downloadedBytes >= entry.downloadBytes
                ? isHu
                  ? 'Könyv ellenőrzése…'
                  : 'Verifying book…'
                : isHu
                  ? 'Könyv letöltése…'
                  : 'Downloading book…'}
            </span>
            <progress
              aria-label={isHu ? 'Letöltés állapota' : 'Download progress'}
              value={downloadedBytes}
              max={entry.downloadBytes}
            />
          </div>
        )}
        {error && (
          <p role="alert" className="error-text">
            {error}
          </p>
        )}
        <div className="menu-screen__actions">
          <button
            type="button"
            className="btn btn--primary"
            disabled={busy}
            onClick={() => onDownload()}
          >
            {isHu ? 'Letöltés' : 'Download'}
          </button>
          <button
            type="button"
            className="btn btn--secondary"
            disabled={busy}
            onClick={() => onBack()}
          >
            {isHu ? 'Vissza a Kalandpolcra' : 'Back to Adventure Shelf'}
          </button>
        </div>
      </BookDetails>
    </div>
  );
}
