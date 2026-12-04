import { useEffect, type CSSProperties } from 'react';
import type { AdventureManifest } from '../platform/adventure';

/**
 * A könyv saját színvilága (manifest.theme) a játékképernyőn – minden könyvtípusnál ugyanígy
 * (klasszikus lapozós, felfedezős, nyomozós, időhurok). A stílus a `.game-skin` osztályra épül.
 */
export function themeStyle(
  theme: AdventureManifest['theme'] | undefined,
): CSSProperties | undefined {
  if (!theme) return undefined;
  return {
    '--game-bg': theme.background,
    '--surface-elevated': theme.surface,
    '--accent': theme.accent,
    '--text': theme.text,
    '--border': `color-mix(in srgb, ${theme.accent} 35%, transparent)`,
  } as CSSProperties;
}

/** A lap háttere is a könyv színe (különben a platform margói más színben látszanak). */
export function useGamePageBackground(background: string | undefined) {
  useEffect(() => {
    if (!background) return undefined;
    document.documentElement.style.setProperty('--game-page-bg', background);
    return () => {
      document.documentElement.style.removeProperty('--game-page-bg');
    };
  }, [background]);
}
