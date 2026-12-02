import { useEffect, useRef, useState } from 'react';
import { androidBuild } from './environment';

/**
 * Browser / PWA back button. Every open layer (book page, settings, adventure, a non-shelf tab) owns one history
 * entry, so Back closes the topmost layer instead of leaving the app. The close itself reuses the
 * `kalandpolc:android-back` handler. Not used in the Android build (MainActivity sends that event itself).
 */
export function useBrowserBack(depth: number) {
  const pushed = useRef(0);
  const programmatic = useRef(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (androidBuild) return undefined;
    function onPopState() {
      if (programmatic.current) {
        programmatic.current = false;
        return;
      }
      if (pushed.current === 0) return;
      pushed.current -= 1;
      window.dispatchEvent(new Event('kalandpolc:android-back'));
      // A press that closed something without changing the depth (a dialog, search) still consumed its entry.
      setTick((value) => value + 1);
    }
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (androidBuild) return;
    if (depth > pushed.current) {
      while (pushed.current < depth) {
        window.history.pushState({ kalandpolc: pushed.current + 1 }, '');
        pushed.current += 1;
      }
    } else if (depth < pushed.current) {
      const steps = pushed.current - depth;
      pushed.current = depth;
      programmatic.current = true;
      window.history.go(-steps);
    }
  }, [depth, tick]);
}
