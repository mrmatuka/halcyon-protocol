import { useState } from 'react';
import { useLanguage } from './language';
import { adventureSaves } from './saves';
import { createBackup, readBackup, restoreBackup, type PlayerBackup } from './playerBackup';
import type { Profiles } from './profiles';

export function BackupPanel({
  ids,
  onRestore,
}: {
  ids: string[];
  onRestore: (profiles: Profiles) => void;
}) {
  const { t } = useLanguage();
  const [pending, setPending] = useState<PlayerBackup>();
  const [localDates, setLocalDates] = useState<Record<string, string>>({});
  const [replace, setReplace] = useState(false);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const perform = async (action: () => Promise<void>) => {
    setBusy(true);
    setStatus('');
    try {
      await action();
    } catch {
      setStatus(
        t(
          'A művelet sikertelen. Ellenőrizd a fájlt és a böngésző tárhelyét.',
          'The operation failed. Check the file and the browser storage.',
        ),
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <details className="journey-panel">
      <summary>
        {t('Játékosmentés exportálása és importálása', 'Export and import player data')}
      </summary>
      <button
        type="button"
        disabled={busy}
        onClick={() =>
          void perform(async () => {
            const data = await createBackup(ids);
            const url = URL.createObjectURL(
              new Blob([JSON.stringify(data)], { type: 'application/json' }),
            );
            const link = document.createElement('a');
            link.download = 'kalandpolc-mentes.json';
            link.href = url;
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          })
        }
      >
        {t('Játékosmentés letöltése', 'Download player backup')}
      </button>
      <label className="editor-field">
        {t('Mentésfájl megnyitása', 'Open backup file')}
        <input
          type="file"
          accept=".json,application/json"
          disabled={busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (!file) return;
            setPending(undefined);
            setReplace(false);
            void perform(async () => {
              const backup = await readBackup(file);
              const local = await Promise.all(
                Object.keys(backup.adventures).map(async (id) => {
                  const slots = await adventureSaves(id).listSlots();
                  return slots.flatMap((slot) =>
                    slot.status === 'ok' ? [[`${id}/${slot.slotId}`, slot.metadata.savedAt]] : [],
                  );
                }),
              );
              setLocalDates(Object.fromEntries(local.flat()));
              setPending(backup);
            });
          }}
        />
      </label>
      {pending && (
        <>
          <p>
            {t('Import előnézete', 'Import preview')} · {pending.profiles.profiles.length}{' '}
            {t('karakter', 'characters')}
          </p>
          <ul>
            {Object.entries(pending.adventures).flatMap(([id, entry]) =>
              entry.saves.map((save) => {
                const key = `${id}/${save.slotId}`;
                return (
                  <li key={key}>
                    {id} · {save.heroName} · {save.nodeTitle} · {save.savedAt}
                    {localDates[key] && ` · ${t('jelenlegi', 'local')}: ${localDates[key]}`}
                  </li>
                );
              }),
            )}
          </ul>
          <label>
            <input
              type="checkbox"
              checked={replace}
              onChange={(event) => setReplace(event.target.checked)}
            />
            {t(
              'Ütközéskor a fájlban lévő adatot használom',
              'Use the imported data when there is a conflict',
            )}
          </label>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void perform(async () => {
                onRestore(await restoreBackup(pending, replace));
                setPending(undefined);
                setStatus(t('A játékosadatok importálva.', 'Player data imported.'));
              })
            }
          >
            {t('Játékosmentés importálása', 'Import player backup')}
          </button>
        </>
      )}
      {status && <p role="status">{status}</p>}
    </details>
  );
}
