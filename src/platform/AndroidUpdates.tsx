import { Capacitor, registerPlugin } from '@capacitor/core';
import { useEffect, useRef, useState } from 'react';
import { androidBuild } from './environment';
import { useLanguage } from './language';

type CheckResult = { status: 'current' | 'disabled' } | { status: 'available'; version: string };

type NotificationState = { status: 'off' | 'on' | 'blocked' | 'disabled' };

const updater = registerPlugin<{
  check(): Promise<CheckResult>;
  notificationState(): Promise<NotificationState>;
  setNotifications(input: { enabled: boolean }): Promise<NotificationState>;
  install(input: { version: string }): Promise<{ status: 'permission' | 'changed' | 'installer' }>;
}>('ReleaseUpdater');

type UpdateState =
  | CheckResult
  | { status: 'checking' | 'checkError' }
  | { status: 'installing' | 'permission' | 'installError' | 'installer'; version: string };

export function AndroidUpdates({
  visible,
  preserveSaves,
}: {
  visible: boolean;
  preserveSaves: () => Promise<void>;
}) {
  const { t } = useLanguage();
  const native = androidBuild && Capacitor.isNativePlatform();
  const [state, setState] = useState<UpdateState>({ status: 'disabled' });
  const busy = useRef(false);
  const [notifications, setNotifications] = useState<NotificationState>();
  const [notificationBusy, setNotificationBusy] = useState(false);
  const [notificationError, setNotificationError] = useState(false);

  useEffect(() => {
    if (!native || !visible) return;
    let active = true;
    const refresh = () => {
      if (document.visibilityState === 'hidden') return;
      void updater
        .notificationState()
        .then((result) => {
          if (active)
            setNotifications((previous) =>
              previous?.status === 'blocked' && result?.status === 'off' ? previous : result,
            );
        })
        .catch(() => undefined);
    };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [native, visible]);

  async function toggleNotifications(enabled: boolean) {
    setNotificationBusy(true);
    setNotificationError(false);
    try {
      setNotifications(await updater.setNotifications({ enabled }));
    } catch {
      setNotificationError(true);
    } finally {
      setNotificationBusy(false);
    }
  }

  async function check() {
    if (busy.current) return;
    busy.current = true;
    setState({ status: 'checking' });
    try {
      setState(await updater.check());
    } catch {
      setState({ status: 'checkError' });
    } finally {
      busy.current = false;
    }
  }

  useEffect(() => {
    if (!native) return;
    const timer = window.setTimeout(() => void check(), 0);
    return () => window.clearTimeout(timer);
  }, [native]);

  async function install(version: string) {
    if (busy.current) return;
    busy.current = true;
    setState({ status: 'installing', version });
    try {
      await preserveSaves();
      const result = await updater.install({ version });
      if (result.status === 'changed') {
        setState(await updater.check());
      } else {
        setState({ status: result.status, version });
      }
    } catch {
      setState({ status: 'installError', version });
    } finally {
      busy.current = false;
    }
  }

  if (!native || !visible || state.status === 'disabled') return null;
  const version = 'version' in state ? state.version : undefined;

  return (
    <section className="android-updates">
      <h2>{t('Alkalmazásfrissítés', 'App updates')}</h2>
      <p role="status">
        {state.status === 'checking'
          ? t('Frissítés keresése…', 'Checking for an update…')
          : state.status === 'checkError'
            ? t('A keresés sikertelen.', 'Unable to check for updates.')
            : state.status === 'installError'
              ? t('A frissítés nem indult el.', 'Unable to start the update.')
              : state.status === 'installing'
                ? t('Frissítés letöltése és ellenőrzése…', 'Downloading and verifying the update…')
                : state.status === 'permission'
                  ? t(
                      'Engedélyezd a Kalandpolcnak a telepítést a rendszerbeállításokban, majd koppints újra a Frissítésre.',
                      'Allow Kalandpolc to install apps in Android settings, then tap Update again.',
                    )
                  : state.status === 'installer'
                    ? t(
                        'A telepítésről az Android kér megerősítést.',
                        'Android asks you to confirm installation.',
                      )
                    : version
                      ? t(`Elérhető verzió: ${version}`, `Available version: ${version}`)
                      : t('Az alkalmazás naprakész.', 'The app is up to date.')}
      </p>
      <button
        type="button"
        className="btn btn--secondary"
        disabled={state.status === 'checking' || state.status === 'installing'}
        onClick={() => void (version ? install(version) : check())}
      >
        {version ? t('Frissítés', 'Update') : t('Frissítés keresése', 'Check for updates')}
      </button>
      {notifications && notifications.status !== 'disabled' && (
        <>
          <button
            type="button"
            className="btn btn--secondary"
            disabled={notificationBusy}
            onClick={() => void toggleNotifications(notifications.status !== 'on')}
          >
            {notifications.status === 'on'
              ? t('Frissítési értesítések kikapcsolása', 'Turn off update notifications')
              : t('Frissítési értesítések bekapcsolása', 'Turn on update notifications')}
          </button>
          {notifications.status === 'blocked' && (
            <p role="status">
              {t(
                'Az Android értesítési beállításaiban engedélyezd a Kalandpolc frissítési értesítéseit, majd koppints újra a bekapcsolásra.',
                'Allow Adventure Shelf update notifications in Android notification settings, then tap to turn them on again.',
              )}
            </p>
          )}
          {notificationError && (
            <p role="status">
              {t(
                'Az értesítési beállítás módosítása sikertelen.',
                'Unable to change notification settings.',
              )}
            </p>
          )}
        </>
      )}
    </section>
  );
}
