import { useEffect, useState } from 'react';
import {
  downloadOfflineBook,
  offlineBookAvailable,
  removeOfflineBook,
  supportsOfflineBooks,
} from './offlineBooks';
import type { CatalogEntry } from './catalog';
import { useLanguage } from './language';

export function OfflineBook({ entry }: { entry: CatalogEntry }) {
  const { t } = useLanguage();
  const [available, setAvailable] = useState(false);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => {
    let active = true;
    void offlineBookAvailable(entry.manifest.id)
      .then((saved) => {
        if (active) setAvailable(saved);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [entry.manifest.id]);

  if (!entry.builtIn || !import.meta.env.PROD || !supportsOfflineBooks()) return null;
  return (
    <div>
      <button
        type="button"
        disabled={working}
        onClick={() => {
          setWorking(true);
          setMessage('');
          void (available ? removeOfflineBook(entry.manifest.id) : downloadOfflineBook(entry))
            .then(() => setAvailable(!available))
            .catch(() =>
              setMessage(t('Az offline művelet nem sikerült.', 'The offline operation failed.')),
            )
            .finally(() => setWorking(false));
        }}
      >
        {working
          ? t('Feldolgozás…', 'Working…')
          : available
            ? t('Offline példány törlése', 'Remove offline copy')
            : t('Letöltés offline játékhoz', 'Download for offline play')}
      </button>
      {message && <p role="status">{message}</p>}
    </div>
  );
}
