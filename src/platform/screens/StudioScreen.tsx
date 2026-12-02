import authoringGuide from '../../../docs/adventure-authoring.md?url';
import { localizedLabel, type Locale } from '../adventure';
import type { CatalogEntry } from '../catalog';

type StudioScreenProps = {
  locale: Locale;
  adventures: CatalogEntry[];
  ready: boolean;
  busy: boolean;
  notice: string;
  error: string;
  editorStorageError: string;
  onCreate: () => void;
  onEdit: (entry: CatalogEntry) => void;
  onImportZip: (file: File) => void;
};

export function StudioScreen(p: StudioScreenProps) {
  const {
    locale,
    adventures,
    ready,
    busy,
    notice,
    error,
    editorStorageError,
    onCreate,
    onEdit,
    onImportZip,
  } = p;
  const isHu = locale === 'hu';
  return (
    <main className="app-shell">
      <div className="library-header">
        <h1>{isHu ? 'Történetszerkesztő' : 'Story editor'}</h1>
        <div className="topbar__actions">
          <button type="button" className="btn btn--secondary" onClick={onCreate}>
            {isHu ? 'Új kaland szerkesztése' : 'Create an adventure'}
          </button>
          <a href={authoringGuide} download="adventure-authoring.md" className="btn btn--secondary">
            {isHu ? 'AI szerzői útmutató' : 'AI authoring guide'}
          </a>
          <label className="btn btn--secondary zip-upload">
            {isHu ? 'ZIP importálása' : 'Import ZIP'}
            <input
              type="file"
              accept=".zip,application/zip"
              disabled={busy}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) onImportZip(file);
              }}
            />
          </label>
        </div>
      </div>
      {busy && <p role="status">{isHu ? 'Kaland betöltése…' : 'Loading adventure…'}</p>}
      {notice && <p role="status">{notice}</p>}
      {(error || editorStorageError) && (
        <p role="alert" className="error-text">
          {error || editorStorageError}
        </p>
      )}
      <div className="studio-list">
        {ready &&
          adventures.map((entry) => (
            <article className="studio-row" key={entry.manifest.id}>
              <div>
                <h2>{localizedLabel(entry.manifest.title, locale)}</h2>
                <p className="muted">
                  {entry.builtIn
                    ? isHu
                      ? 'Beépített · másolatként szerkeszthető'
                      : 'Built in · edit a copy'
                    : isHu
                      ? 'Helyi kaland'
                      : 'Local adventure'}
                </p>
              </div>
              <button
                type="button"
                className="btn btn--secondary"
                disabled={busy}
                onClick={() => onEdit(entry)}
              >
                {isHu ? 'Szerkesztés' : 'Edit'}
              </button>
            </article>
          ))}
      </div>
    </main>
  );
}
