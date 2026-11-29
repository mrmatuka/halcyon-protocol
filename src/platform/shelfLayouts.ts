export const shelfLayouts = {
  album: { hu: 'Albumrács', en: 'Album grid' },
  index: { hu: 'Katalógus', en: 'Catalog' },
  feature: { hu: 'Kiemelt borító', en: 'Featured cover' },
  panels: { hu: 'Képregényoldal', en: 'Comic page' },
  strips: { hu: 'Képes sávok', en: 'Illustrated strips' },
  carousel: { hu: 'Lapozható polc', en: 'Swipeable shelf' },
} as const;

export type ShelfLayout = keyof typeof shelfLayouts;
export const shelfLayoutKey = 'kalandjatek:shelf-layout';

export function readShelfLayout(value: string | null): ShelfLayout {
  return value && Object.hasOwn(shelfLayouts, value) ? (value as ShelfLayout) : 'album';
}
