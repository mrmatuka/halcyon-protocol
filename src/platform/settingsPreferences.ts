import { playerStorage } from '../persistence/playerStorage';

export const startupKey = 'kalandjatek:startup-view';
export const startupOptions = [
  ['automatic', 'Automatikus', 'Automatic'],
  ['shelf', 'Mindig Kalandpolc', 'Always Adventure Shelf'],
  ['resume', 'Mindig Folytatás', 'Always Continue'],
] as const;
export type StartupView = (typeof startupOptions)[number][0];

export const readingStyleKey = 'kalandjatek:reading';
export const readingSizeKey = 'kalandjatek:reading-size';

export function readStartupView(): StartupView {
  const value = playerStorage.getItem(startupKey);
  return value === 'shelf' || value === 'resume' ? value : 'automatic';
}

/**
 * Könyvek arculata: „standard” = minden könyv a saját színeiben (manifest.theme), a többi egy közös
 * paletta, amelyet minden könyv használ. (A „muted” a korábbi Meleg szürke olvasási téma azonosítója.)
 */
export const bookPalettes = {
  muted: {
    hu: 'Meleg szürke',
    en: 'Warm grey',
    theme: { background: '#1f1d1a', surface: '#292724', accent: '#c3aa87', text: '#dbd2c4' },
  },
  night: {
    hu: 'Éjkék',
    en: 'Midnight blue',
    theme: { background: '#0e1726', surface: '#17233a', accent: '#7cc4ff', text: '#e8f0fa' },
  },
  brass: {
    hu: 'Réz és tinta',
    en: 'Brass and ink',
    theme: { background: '#16110c', surface: '#241a12', accent: '#d9a441', text: '#f5ead8' },
  },
  forest: {
    hu: 'Erdő',
    en: 'Forest',
    theme: { background: '#101a14', surface: '#1a2a20', accent: '#9fd39a', text: '#e7f1e4' },
  },
  wine: {
    hu: 'Bordó',
    en: 'Burgundy',
    theme: { background: '#1a0f14', surface: '#2a1820', accent: '#e58fa5', text: '#f6e8ec' },
  },
  parchment: {
    hu: 'Pergamen (világos)',
    en: 'Parchment (light)',
    theme: { background: '#efe4cc', surface: '#fbf5e6', accent: '#8a3b12', text: '#2a1d12' },
  },
} as const;
export type BookPalette = keyof typeof bookPalettes;
export type ReadingStyle = 'standard' | BookPalette;

export function readReadingStyle(): ReadingStyle {
  const value = playerStorage.getItem(readingStyleKey);
  return value && value in bookPalettes ? (value as BookPalette) : 'standard';
}

export function readReadingSize() {
  const size = playerStorage.getItem(readingSizeKey);
  return size === 'large' || size === 'largest' ? size : 'default';
}

export const hapticsKey = 'kalandjatek:haptics';

export function readHaptics() {
  return playerStorage.getItem(hapticsKey) !== 'off';
}
