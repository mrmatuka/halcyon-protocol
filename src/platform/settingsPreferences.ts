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

export function readReadingStyle() {
  return playerStorage.getItem(readingStyleKey) === 'muted' ? 'muted' : 'standard';
}

export function readReadingSize() {
  const size = playerStorage.getItem(readingSizeKey);
  return size === 'large' || size === 'largest' ? size : 'default';
}

export const hapticsKey = 'kalandjatek:haptics';

export function readHaptics() {
  return playerStorage.getItem(hapticsKey) !== 'off';
}
