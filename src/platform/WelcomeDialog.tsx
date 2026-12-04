import { androidBuild } from './environment';
import { useEffect, useRef } from 'react';
import { ComicIcon } from '../ui/components/ComicIcon';
import { useLanguage } from './language';

export function WelcomeDialog({ onClose, onHelp }: { onClose: () => void; onHelp: () => void }) {
  const { t } = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="welcome-dialog"
      aria-labelledby="welcome-title"
      aria-describedby="welcome-description"
      onClose={onClose}
    >
      <h1 id="welcome-title">
        <ComicIcon name="book" /> {t('Üdv a Kalandpolcon!', 'Welcome to Adventure Shelf!')}
      </h1>
      <div id="welcome-description">
        <p>
          {t(
            'A Kalandpolc interaktív kalandkönyvek gyűjteménye. Válassz egy történetet, és a döntéseiddel alakítsd, hogyan folytatódik.',
            'Adventure Shelf is a collection of interactive gamebooks. Pick a story and shape what happens next with your choices.',
          )}
        </p>
        {!androidBuild && (
          <p>
            {t(
              'A legjobb olvasási élményhez telepítsd PWA-ként, és indítsd a saját ikonjáról, böngészősáv nélkül.',
              'For the best reading experience, install it as a web app (PWA) and launch it from its own icon without the browser toolbar.',
            )}
          </p>
        )}
      </div>
      <footer className="welcome-dialog__actions">
        {!androidBuild && (
          <a
            href="#pwa-install"
            onClick={(event) => {
              event.preventDefault();
              onHelp();
            }}
          >
            {t('Telepítési útmutató a Súgóban', 'Installation guide in Help')}
          </a>
        )}
        <button type="button" className="btn btn--primary" onClick={() => dialog.current?.close()}>
          {t('Irány a Kalandpolc', 'Browse Adventure Shelf')}
        </button>
      </footer>
    </dialog>
  );
}
