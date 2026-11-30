import { Capacitor, registerPlugin } from '@capacitor/core';
import { useEffect, useRef, useState } from 'react';
import { androidBuild } from './environment';
import { useLanguage } from './language';

type CheckResult = { status: 'current' | 'disabled' } | { status: 'available'; version: string };

const updater = registerPlugin<{
  check(): Promise<CheckResult>;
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
    <div className="android-updates">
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
    </div>
  );
}
