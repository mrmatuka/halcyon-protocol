import { useLanguage } from '../../platform/language';
import { useEffect, useRef, useState } from 'react';
import {
  AUTOSAVE_SLOT_ID,
  type SaveSlotSummary,
  type SlotId,
} from '../../persistence/saveRepository';
import { slotLabel } from '../labels';

export interface SaveLoadModalProps {
  slots: SaveSlotSummary[];
  canSave: boolean;
  message: string | null;
  onSave: (slotId: SlotId) => void;
  onLoad: (slotId: SlotId) => void;
  onDelete: (slotId: SlotId) => void;
  onClose: () => void;
  /** Title of the scene a manual save would store; shown on empty slots. */
  currentTitle?: string;
  /** Scene illustration used as the thumbnail of a save. */
  thumbnail?: (nodeId: string) => { url: string } | undefined;
}

function formatDate(iso: string, locale: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString(locale);
}

function relativeTime(iso: string, locale: string): string | undefined {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return undefined;
  const seconds = Math.round((then - Date.now()) / 1000);
  const formatter = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  const units = [
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ] as const;
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) return formatter.format(Math.round(seconds / size), unit);
  }
  return formatter.format(0, 'minute');
}

export function SaveLoadModal({
  slots,
  canSave,
  message,
  onSave,
  onLoad,
  onDelete,
  onClose,
  currentTitle,
  thumbnail,
}: SaveLoadModalProps) {
  const { locale, t } = useLanguage();
  const [confirmId, setConfirmId] = useState<SlotId | null>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // Escape and the Android back button both step back one level: first out of the delete
    // confirmation, then out of the dialog.
    const dismiss = () => {
      if (confirmId !== null) setConfirmId(null);
      else onClose();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismiss();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('kalandpolc:android-back', dismiss);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('kalandpolc:android-back', dismiss);
    };
  }, [onClose, confirmId]);
  useEffect(() => {
    if (confirmId !== null) cancelRef.current?.focus();
  }, [confirmId]);

  return (
    <div className="modal-backdrop" data-android-back-layer onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="save-modal-title"
        className="modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal__header">
          <h2 id="save-modal-title">{t('Mentések', 'Saves')}</h2>
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            {t('Bezárás', 'Close')}
          </button>
        </div>

        {message && (
          <p role="status" aria-live="polite" className="modal__message">
            {message}
          </p>
        )}

        <ul className="slot-list">
          {slots.map((slot) => {
            const label = slotLabel(slot.slotId, locale);
            const isManual = slot.slotId !== AUTOSAVE_SLOT_ID;

            return (
              <li key={slot.slotId} className="slot-item">
                {slot.status === 'ok' && slot.nodeId && thumbnail?.(slot.nodeId) && (
                  <img className="slot-item__thumb" src={thumbnail(slot.nodeId)!.url} alt="" />
                )}
                <div className="slot-item__info">
                  <strong>
                    {label}
                    {slot.slotId === AUTOSAVE_SLOT_ID && slot.status === 'ok' && (
                      <span className="badge badge--accent">{t('legutóbbi', 'latest')}</span>
                    )}
                  </strong>
                  {slot.status === 'empty' && (
                    <span className="muted">
                      {t('Üres', 'Empty')}
                      {canSave && isManual && currentTitle && (
                        <>
                          {' '}
                          · {t('Mentés ide:', 'Save here:')} {currentTitle}
                        </>
                      )}
                    </span>
                  )}
                  {slot.status === 'ok' && (
                    <span>
                      {slot.metadata.heroName} – {slot.metadata.nodeTitle} ·{' '}
                      <time
                        dateTime={slot.metadata.savedAt}
                        title={formatDate(slot.metadata.savedAt, locale)}
                      >
                        {relativeTime(slot.metadata.savedAt, locale) ??
                          formatDate(slot.metadata.savedAt, locale)}
                      </time>
                    </span>
                  )}
                  {slot.status === 'corrupted' && <span className="error-text">{slot.error}</span>}
                </div>
                <div className="slot-item__actions">
                  {canSave && isManual && (
                    <button
                      type="button"
                      className="btn btn--primary"
                      aria-label={`${t('Mentés:', 'Save:')} ${label}`}
                      onClick={() => onSave(slot.slotId)}
                    >
                      {t('Mentés', 'Save')}
                    </button>
                  )}
                  {slot.status === 'ok' && (
                    <button
                      type="button"
                      className="btn btn--secondary"
                      aria-label={`${t('Betöltés:', 'Load:')} ${label}`}
                      onClick={() => onLoad(slot.slotId)}
                    >
                      {t('Betöltés', 'Load')}
                    </button>
                  )}
                  {slot.status !== 'empty' && confirmId !== slot.slotId && (
                    <button
                      type="button"
                      className="btn btn--danger"
                      aria-label={`${t('Törlés:', 'Delete:')} ${label}`}
                      onClick={() => setConfirmId(slot.slotId)}
                    >
                      {t('Törlés', 'Delete')}
                    </button>
                  )}
                </div>
                {confirmId === slot.slotId && (
                  <div className="slot-item__confirm" role="group" aria-label={label}>
                    <p>{t('Biztosan törlöd ezt a mentést?', 'Delete this save for good?')}</p>
                    <button
                      type="button"
                      className="btn btn--danger"
                      aria-label={`${t('Mentés törlése:', 'Delete save:')} ${label}`}
                      onClick={() => {
                        setConfirmId(null);
                        onDelete(slot.slotId);
                      }}
                    >
                      {t('Mentés törlése', 'Delete save')}
                    </button>
                    <button
                      ref={cancelRef}
                      type="button"
                      className="btn btn--secondary"
                      onClick={() => setConfirmId(null)}
                    >
                      {t('Mégse', 'Cancel')}
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
