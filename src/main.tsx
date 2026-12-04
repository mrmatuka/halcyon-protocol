import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Platform } from './platform/Platform';
import './ui/styles.css';

const root = createRoot(document.getElementById('root')!);

if (import.meta.env.DEV && location.hash.startsWith('#/dev/proba')) {
  // Fejlesztői próbaszoba: nem kerül a kiadási csomagba (a DEV-ág kiesik a build-ből).
  void import('./dev/ProbaRoom').then(({ ProbaRoom }) =>
    root.render(
      <StrictMode>
        <ProbaRoom />
      </StrictMode>,
    ),
  );
} else {
  root.render(
    <StrictMode>
      <Platform />
    </StrictMode>,
  );
}
