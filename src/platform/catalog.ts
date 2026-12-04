import {
  adventureManifestSchema,
  parseAdventure,
  parseCombinedAdventure,
  type Adventure,
  type AdventureManifest,
} from './adventure';

import { bookTypeForEngines, type BookType } from './bookRelease';
import { assets, bundledVersions, chapterLists, json, manifests } from './catalogSources';

export interface CatalogEntry {
  manifest: AdventureManifest;
  coverUrl?: string;
  load: () => Promise<Adventure>;
  builtIn: boolean;
  /** A könyv típusa (a polc címkéjéhez); hiányában csak story. */
  bookType?: BookType;
  version?: string;
  localCover?: () => Promise<string | undefined>;
  downloadBytes?: number;
  download?: (onProgress: (bytes: number) => void) => Promise<Adventure>;
  offlineAvailable?: () => Promise<boolean>;
}

/** Fejezetes próbakönyvek a polcon: csak DEV buildben, és csak kérésre (`?devbooks` vagy `kalandjatek:dev-books=1`). */
function devBooksEnabled(): boolean {
  if (!import.meta.env.DEV) return false;
  try {
    return (
      new URLSearchParams(location.search).has('devbooks') ||
      localStorage.getItem('kalandjatek:dev-books') === '1'
    );
  } catch {
    return false;
  }
}

export function builtInCatalog(): CatalogEntry[] {
  const showDev = devBooksEnabled();
  return Object.entries(manifests)
    .filter(([path]) => showDev || !path.startsWith('/adventures/_'))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, data]) => {
      const manifest = adventureManifestSchema.parse(data);
      const directory = path.slice(0, -'manifest.json'.length);
      // A `_` előtagú könyvtár fejlesztői könyv (csak DEV build): az azonosítója az előtag nélküli név.
      if (
        directory !== `/adventures/${manifest.id}/` &&
        directory !== `/adventures/_${manifest.id}/`
      )
        throw new Error(`Adventure ID and folder differ: ${path}`);
      let loaded: Promise<Adventure> | undefined;
      return {
        manifest,
        builtIn: true,
        bookType: typeOfChapters(chapterLists[`${directory}chapters.json`]),
        version: bundledVersions[manifest.id],
        coverUrl: manifest.cover && assets[directory + manifest.cover],
        load: () => {
          loaded ??= loadAdventure(directory, manifest).catch((error: unknown) => {
            loaded = undefined;
            throw error;
          });
          return loaded;
        },
      };
    });
}

async function loadAdventure(directory: string, manifest: AdventureManifest): Promise<Adventure> {
  const chaptersLoader = json[`${directory}chapters.json`];
  if (chaptersLoader) return loadCombinedAdventure(directory, manifest, await chaptersLoader());
  const [heroes, items, nodes, illustrations, translations] = await Promise.all(
    ['heroes', 'items', 'nodes', 'illustrations', 'translations'].map((name) =>
      json[`${directory}${name}.json`]?.(),
    ),
  );
  const images = Object.fromEntries(
    Object.entries(assets)
      .filter(([path]) => path.startsWith(directory))
      .map(([path, url]) => [path.slice(directory.length), url]),
  );
  return parseAdventure({ manifest, heroes, items, nodes, illustrations, translations }, images);
}

/** A `chapters.json` motorjaiból a könyv típusa (story-only könyvnél nincs fejezetlista). */
function typeOfChapters(raw: unknown): BookType | undefined {
  const chapters = (raw as { chapters?: Array<{ engine?: unknown }> } | undefined)?.chapters;
  if (!Array.isArray(chapters)) return undefined;
  return bookTypeForEngines(chapters.map((c) => String(c.engine)));
}

export function importedCatalogEntry(adventure: Adventure): CatalogEntry {
  const { manifest, images } = adventure;
  return {
    manifest,
    builtIn: false,
    bookType: typeOfChapters(adventure.combined?.chapters),
    coverUrl: manifest.cover && images[manifest.cover],
    load: () => Promise.resolve(adventure),
  };
}

async function loadCombinedAdventure(
  directory: string,
  manifest: AdventureManifest,
  chapters: unknown,
): Promise<Adventure> {
  const list = (chapters as { chapters: Array<{ file: string }> }).chapters;
  const [heroes, items, translations, ...files] = await Promise.all([
    json[`${directory}heroes.json`]?.(),
    json[`${directory}items.json`]?.(),
    json[`${directory}translations.json`]?.(),
    ...list.map(({ file }) => json[`${directory}${file}`]?.()),
  ]);
  const images = Object.fromEntries(
    Object.entries(assets)
      .filter(([path]) => path.startsWith(directory))
      .map(([path, url]) => [path.slice(directory.length), url]),
  );
  return parseCombinedAdventure(
    {
      manifest,
      heroes: heroes ?? [],
      items: items ?? [],
      chapters,
      chapterFiles: Object.fromEntries(list.map(({ file }, i) => [file, files[i]])),
      translations,
    },
    images,
  );
}
