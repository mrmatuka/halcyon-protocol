import { androidBuild } from './environment';
import { useEffect, useState } from 'react';
import {
  downloadOfflineBook,
  offlineBookAvailable,
  removeOfflineBook,
  supportsOfflineBooks,
} from './offlineBooks';
import type { CatalogEntry } from './catalog';
import { useLanguage } from './language';

const statusEvent = 'kalandpolc:offline-book-status';
const pending = new Set<string>();

function publishStatus(id: string) {
  window.dispatchEvent(new CustomEvent(statusEvent, { detail: id }));
}

export function OfflineBook({
  entry,
  statusOnly = false,
}: {
  entry: CatalogEntry;
  statusOnly?: boolean;
}) {
  const { t } = useLanguage();
  const id = entry.manifest.id;
  const supported =
    !androidBuild && entry.builtIn && import.meta.env.PROD && supportsOfflineBooks();
  const [available, setAvailable] = useState<boolean>();
  const [working, setWorking] = useState(() => pending.has(id));
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!supported && !entry.offlineAvailable) return;
    let revision = 0;

    function refresh() {
      const current = ++revision;
      if (pending.has(id)) setWorking(true);
      void (entry.offlineAvailable?.() ?? offlineBookAvailable(id))
        .catch(() => false)
        .then((saved) => {
          if (current !== revision) return;
          setAvailable(saved);
          setWorking(pending.has(id));
        });
    }

    function onStatus(event: Event) {
      if ((event as CustomEvent<string>).detail === id) refresh();
    }

    refresh();
    window.addEventListener(statusEvent, onStatus);
    return () => {
      revision++;
      window.removeEventListener(statusEvent, onStatus);
    };
  }, [entry, id, supported]);

  if (androidBuild && entry.builtIn) {
    return (
      <span className="offline-book__badge">{t('Offline elérhető', 'Available offline')}</span>
    );
  }
  if (androidBuild && entry.offlineAvailable) {
    return available ? (
      <span className="offline-book__badge">{t('Offline elérhető', 'Available offline')}</span>
    ) : null;
  }
  if (!supported) return null;

  const badge = available && (
    <span className="offline-book__badge">
      {t('Offline letöltve', 'Downloaded for offline play')}
    </span>
  );
  if (statusOnly) return badge || null;

  async function toggleOffline() {
    if (pending.has(id) || available === undefined) return;
    pending.add(id);
    setFailed(false);
    publishStatus(id);
    try {
      if (available) await removeOfflineBook(id);
      else await downloadOfflineBook(entry);
    } catch {
      setFailed(true);
    } finally {
      pending.delete(id);
      publishStatus(id);
    }
  }

  return (
    <div className="offline-book">
      {badge}
      <button
        type="button"
        className="btn btn--secondary"
        disabled={working || available === undefined}
        onClick={() => void toggleOffline()}
      >
        {working
          ? t('Feldolgozás…', 'Working…')
          : available
            ? t('Offline példány törlése', 'Remove offline copy')
            : t('Letöltés offline játékhoz', 'Download for offline play')}
      </button>
      {failed && (
        <p role="status">
          {t('Az offline művelet nem sikerült.', 'The offline operation failed.')}
        </p>
      )}
    </div>
  );
}
