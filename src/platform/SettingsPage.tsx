import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { playerStorage } from '../persistence/playerStorage';
import { ComicIcon } from '../ui/components/ComicIcon';
import type { Locale } from './adventure';
import { androidBuild } from './environment';
import { useLanguage } from './language';
import { PlatformHeading } from './PlatformHeading';
import { ShelfLayoutPicker } from './ShelfLayoutPicker';
import { shelfLayoutKey, shelfLayouts, type ShelfLayout } from './shelfLayouts';

import {
  readingSizeKey,
  hapticsKey,
  readHaptics,
  bookPalettes,
  readingStyleKey,
  readReadingSize,
  readReadingStyle,
  startupKey,
  startupOptions,
  type StartupView,
} from './settingsPreferences';

function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="settings-group">
      <h2>{title}</h2>
      <div className="settings-group__rows">{children}</div>
    </section>
  );
}

function SettingsSelect({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <label className="settings-row settings-row--select">
      <span>{label}</span>
      <span className="settings-row__control">
        <select value={value} onChange={(event) => onChange(event.target.value)}>
          {children}
        </select>
        <ComicIcon name="next" />
      </span>
    </label>
  );
}

function SettingsLink({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="settings-row settings-row--link" onClick={onClick}>
      <span>{label}</span>
      <ComicIcon name="next" />
    </button>
  );
}

export function SettingsPage({
  visible,
  startupView,
  onStartupView,
  shelfLayout,
  onShelfLayout,
  shelfLayoutPickerOpen,
  onOpenShelfLayout,
  onCloseShelfLayout,
  onLocale,
  readingStyle,
  onReadingStyle,
  readingSize,
  onReadingSize,
  onCharacters,
  onStudio,
  onReturn,
  returningToBook,
  onHelp,
  backup,
  updates,
}: {
  visible: boolean;
  startupView: StartupView;
  onStartupView: (value: StartupView) => void;
  shelfLayout: ShelfLayout;
  onShelfLayout: (value: ShelfLayout) => void;
  shelfLayoutPickerOpen: boolean;
  onOpenShelfLayout: () => void;
  onCloseShelfLayout: () => void;
  onLocale: (locale: Locale) => void;
  readingStyle: ReturnType<typeof readReadingStyle>;
  onReadingStyle: (value: ReturnType<typeof readReadingStyle>) => void;
  readingSize: ReturnType<typeof readReadingSize>;
  onReadingSize: (value: ReturnType<typeof readReadingSize>) => void;
  onCharacters: () => void;
  onStudio: () => void;
  onReturn?: () => void;
  returningToBook: boolean;
  onHelp: () => void;
  backup: ReactNode;
  updates: ReactNode;
}) {
  const { locale, t } = useLanguage();
  const shelfLayoutRow = useRef<HTMLButtonElement>(null);
  const settingsScroll = useRef<number | null>(null);
  const [haptics, setHaptics] = useState(readHaptics);

  useLayoutEffect(() => {
    if (!visible) {
      settingsScroll.current = null;
    } else if (shelfLayoutPickerOpen) {
      window.scrollTo(0, 0);
    } else if (settingsScroll.current !== null) {
      window.scrollTo(0, settingsScroll.current);
      settingsScroll.current = null;
      shelfLayoutRow.current?.focus({ preventScroll: true });
    }
  }, [visible, shelfLayoutPickerOpen]);

  const startupLabel = t('Indítási nézet', 'Startup view');
  const currentStartup =
    startupOptions.find(([value]) => value === startupView) ?? startupOptions[0];

  return (
    <main className="app-shell comic-settings" hidden={!visible}>
      {visible && shelfLayoutPickerOpen && (
        <ShelfLayoutPicker
          current={shelfLayout}
          onBack={onCloseShelfLayout}
          onApply={(layout) => {
            playerStorage.setItem(shelfLayoutKey, layout);
            onShelfLayout(layout);
            onCloseShelfLayout();
          }}
        />
      )}
      {visible && !shelfLayoutPickerOpen && (
        <PlatformHeading title={t('Beállítások', 'Settings')} onHelp={onHelp} />
      )}
      <div className="settings-content" hidden={shelfLayoutPickerOpen}>
        {visible && (
          <>
            <SettingsGroup title={t('Alkalmazás', 'App')}>
              <details className="settings-startup">
                <summary className="settings-row">
                  <span>{startupLabel}</span>
                  <span className="settings-row__value">
                    {t(currentStartup[1], currentStartup[2])}
                    <ComicIcon name="next" />
                  </span>
                </summary>
                <fieldset className="settings-startup__choices" aria-label={startupLabel}>
                  {startupOptions.map(([value, hu, en]) => (
                    <label className="settings-startup__choice" key={value}>
                      <input
                        type="radio"
                        name="startup-view"
                        value={value}
                        checked={startupView === value}
                        aria-label={t(hu, en)}
                        aria-describedby={
                          value === 'automatic' ? 'startup-automatic-hint' : undefined
                        }
                        onChange={() => {
                          playerStorage.setItem(startupKey, value);
                          onStartupView(value);
                        }}
                      />
                      <span>
                        {t(hu, en)}
                        {value === 'automatic' && (
                          <small id="startup-automatic-hint">
                            {t(
                              'Ha van folyamatban lévő kaland, a Folytatás nyílik meg. Egyébként a Kalandpolc.',
                              'Open Continue if an adventure is in progress. Otherwise, open Adventure Shelf.',
                            )}
                          </small>
                        )}
                      </span>
                    </label>
                  ))}
                </fieldset>
              </details>
              <SettingsSelect
                label={t('Nyelv', 'Language')}
                value={locale}
                onChange={(value) => onLocale(value === 'en' ? 'en' : 'hu')}
              >
                <option value="hu">Magyar</option>
                <option value="en">English</option>
              </SettingsSelect>
            </SettingsGroup>
            <SettingsGroup title={t('Könyvespolc', 'Bookshelf')}>
              <button
                type="button"
                ref={shelfLayoutRow}
                className="settings-row settings-row--link"
                onClick={() => {
                  settingsScroll.current = window.scrollY;
                  onOpenShelfLayout();
                }}
              >
                <span>{t('Polc elrendezése', 'Shelf layout')}</span>
                <span className="settings-row__value">
                  {shelfLayouts[shelfLayout][locale]}
                  <ComicIcon name="next" />
                </span>
              </button>
            </SettingsGroup>
            <SettingsGroup title={t('Olvasás', 'Reading')}>
              <SettingsSelect
                label={t('Könyvek arculata', 'Books’ look')}
                value={readingStyle}
                onChange={(value) => {
                  playerStorage.setItem(readingStyleKey, value);
                  onReadingStyle(readReadingStyle());
                }}
              >
                <option value="standard">
                  {t('Minden könyv a saját színeiben', 'Every book in its own colours')}
                </option>
                {Object.entries(bookPalettes).map(([id, palette]) => (
                  <option key={id} value={id}>
                    {t(`Közös: ${palette.hu}`, `Shared: ${palette.en}`)}
                  </option>
                ))}
              </SettingsSelect>
              <SettingsSelect
                label={t('Betűméret', 'Text size')}
                value={readingSize}
                onChange={(value) => {
                  playerStorage.setItem(readingSizeKey, value);
                  onReadingSize(readReadingSize());
                }}
              >
                <option value="default">{t('Alap', 'Default')}</option>
                <option value="large">{t('Nagy', 'Large')}</option>
                <option value="largest">{t('Extra nagy', 'Extra large')}</option>
              </SettingsSelect>
            </SettingsGroup>
            <SettingsGroup title={t('Játék', 'Game')}>
              {onReturn && (
                <SettingsLink
                  label={
                    returningToBook
                      ? t('Vissza a könyvhöz', 'Return to book')
                      : t('Vissza a játékhoz', 'Return to game')
                  }
                  onClick={onReturn}
                />
              )}
              {androidBuild && (
                <SettingsSelect
                  label={t('Rezgés kockadobásnál', 'Vibration on dice rolls')}
                  value={haptics ? 'on' : 'off'}
                  onChange={(value) => {
                    playerStorage.setItem(hapticsKey, value);
                    setHaptics(readHaptics());
                  }}
                >
                  <option value="on">{t('Be', 'On')}</option>
                  <option value="off">{t('Ki', 'Off')}</option>
                </SettingsSelect>
              )}
              <SettingsLink label={t('Karakterek', 'Characters')} onClick={onCharacters} />
            </SettingsGroup>
            {!androidBuild && (
              <SettingsGroup title={t('Eszközök', 'Tools')}>
                <SettingsLink label={t('Történetszerkesztő', 'Story editor')} onClick={onStudio} />
                {backup}
              </SettingsGroup>
            )}
          </>
        )}
        {updates}
      </div>
    </main>
  );
}
