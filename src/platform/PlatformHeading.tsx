import type { ReactNode } from 'react';
import { ComicIcon } from '../ui/components/ComicIcon';
import { useLanguage } from './language';

export function PlatformHeading({
  title,
  onHelp,
  actions,
  children,
}: {
  title: string;
  onHelp: () => void;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <header className="platform-heading">
      <div className="platform-heading__bar">
        <h1>{title}</h1>
        <div className="platform-heading__actions">
          {actions}
          <button
            type="button"
            className="comic-icon-button"
            aria-label={t('Súgó', 'Help')}
            aria-haspopup="dialog"
            onClick={onHelp}
          >
            <ComicIcon name="help" />
          </button>
        </div>
      </div>
      {children && <div className="platform-heading__extras">{children}</div>}
    </header>
  );
}
