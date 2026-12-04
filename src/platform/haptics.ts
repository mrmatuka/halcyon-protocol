import { Capacitor } from '@capacitor/core';
import { androidBuild } from './environment';
import { readHaptics } from './settingsPreferences';

/** Short vibration for a dice result. Android app only; silent on the web and when switched off. */
export function rollHaptic(success: boolean) {
  if (!androidBuild || !Capacitor.isNativePlatform() || !readHaptics()) return;
  void import('@capacitor/haptics')
    .then(({ Haptics, ImpactStyle }) =>
      Haptics.impact({ style: success ? ImpactStyle.Light : ImpactStyle.Medium }),
    )
    .catch(() => undefined);
}
