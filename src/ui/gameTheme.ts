import { createContext, useContext, useEffect, type CSSProperties } from 'react';
import type { AdventureManifest } from '../platform/adventure';

/**
 * A könyv saját színvilága (manifest.theme) a játékképernyőn – minden könyvtípusnál ugyanígy
 * (klasszikus lapozós, felfedezős, nyomozós, időhurok). A stílus a `.game-skin` osztályra épül.
 */
type Theme = Pick<
  NonNullable<AdventureManifest['theme']>,
  'background' | 'surface' | 'accent' | 'text'
>;

/**
 * Közös paletta a Beállításokból (Könyvek arculata). Ha meg van adva, minden könyv ezt használja a saját
 * színei helyett; ha nincs, minden könyv a saját manifest.theme színeiben jelenik meg.
 */
export const GamePaletteContext = createContext<Theme | undefined>(undefined);

/** A könyvre ténylegesen érvényes színek: a közös paletta, ha be van kapcsolva, különben a könyv sajátja. */
export function useBookTheme<T extends Theme | undefined>(own: T): Theme | undefined {
  const shared = useContext(GamePaletteContext);
  return shared ?? own;
}

export function themeStyle(theme: Theme | undefined): CSSProperties | undefined {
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
