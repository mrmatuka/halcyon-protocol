import { z } from 'zod';
import { normalizeChapters, type NormalizedChapters } from '../chapters';
import { clockDeclarationSchema } from '../chapters';
import { heroesSchema, itemsSchema, storySchema } from '../schema';
import type { Book } from './host';
import { initialStoryCore } from '../story/chapterEngine';
import type { CoreState } from '../state/gameStateV2';
import { getEngine } from './registry';
import type { BookView, ContentError } from './types';

/** A betöltő bemenete: már beolvasott JSON-értékek (a fájlolvasás a platform dolga). */
export interface BookFiles {
  manifest: { clock?: unknown; characterMode?: string };
  heroes: unknown;
  items: unknown;
  /** A `chapters.json` tartalma; hiányában a mai egyfejezetes könyv (`nodes`). */
  chapters?: unknown;
  /** A mai `nodes.json` (egyfejezetes könyv). */
  nodes?: unknown;
  /** Fejezetfájlok a `chapters.json` `file` mezője szerint. */
  files?: Readonly<Record<string, unknown>>;
}

export interface LoadedBook {
  book: Book;
  normalized: NormalizedChapters;
  hasClock: boolean;
  hasCharacter: boolean;
  errors: ContentError[];
}

const manifestShape = z.object({
  characterMode: z.string().optional(),
  clock: z.unknown().optional(),
});

/**
 * Fejezetes (vagy mai, egyfejezetes) könyv összeállítása. Hibát dob ismeretlen motorra, hiányzó fájlra
 * vagy érvénytelen tartalomra; a hivatkozás-hibákat az `errors` listában adja vissza.
 */
export function loadBook(files: BookFiles): LoadedBook {
  const manifest = manifestShape.parse(files.manifest);
  const normalized = normalizeChapters(files.chapters);
  const hasCharacter = manifest.characterMode !== 'none';
  const hasClock = manifest.clock !== undefined;
  const clock = hasClock ? clockDeclarationSchema.parse(manifest.clock) : undefined;

  const heroes = hasCharacter ? heroesSchema.parse(files.heroes ?? []) : [];
  const items = itemsSchema.parse(files.items ?? []);
  const fileMap: Record<string, unknown> = { ...files.files };
  if (files.chapters === undefined) fileMap['nodes.json'] = files.nodes;

  const chapters: Record<string, { engine: string; def: unknown }> = {};
  for (const decl of normalized.chapters) {
    if (!(decl.file in fileMap) || fileMap[decl.file] === undefined)
      throw new Error(`A(z) „${decl.id}" fejezet fájlja hiányzik: ${decl.file}`);
    chapters[decl.id] = {
      engine: decl.engine,
      def: getEngine(decl.engine).parseDefinition(fileMap[decl.file]),
    };
  }

  const startChapter = chapters[normalized.start];
  let deathEndingId = normalized.deathEndingId;
  if (deathEndingId === undefined && startChapter.engine === 'story')
    deathEndingId = storySchema.parse(startChapter.def).deathEndingId;

  const view = { heroes, items, ...(deathEndingId ? { deathEndingId } : {}) };
  const chapterIds = normalized.chapters.map((c) => c.id);
  const errors: ContentError[] = [];
  for (const decl of normalized.chapters) {
    for (const e of getEngine(decl.engine).validate(chapters[decl.id].def, {
      ...view,
      chapterIds,
      hasClock,
    }))
      errors.push({ path: `${decl.id}: ${e.path}`, message: e.message });
  }

  if (normalized.loop && !clock)
    errors.push({ path: 'chapters.loop', message: 'Az időhurokhoz óra modul kell.' });
  if (clock)
    clock.deadlines.forEach((d, i) => {
      if (d.exit?.type === 'resetLoop' && !normalized.loop)
        errors.push({
          path: `manifest.clock.deadlines[${i}]`,
          message: 'A resetLoop kilépéshez időhurok (chapters.json loop) kell.',
        });
    });
  const loop = normalized.loop
    ? {
        ...normalized.loop,
        knowledgeFlags: normalized.flags.filter((f) => f.scope === 'knowledge').map((f) => f.id),
        knowledgeCounters: normalized.counters
          .filter((c) => c.scope === 'knowledge')
          .map((c) => c.id),
      }
    : undefined;

  return {
    book: {
      start: normalized.start,
      chapters,
      view,
      ...(clock ? { clock } : {}),
      ...(loop ? { loop } : {}),
    },
    normalized,
    hasClock,
    hasCharacter,
    errors,
  };
}

/** A könyv kezdő magja a megadott (vagy az első) hőssel; a kezdőfejezettől függetlenül az első story fejezetből. */
export function initialBookCore(
  loaded: LoadedBook,
  heroId?: string,
  /** Hordozható (profil) karakter: a könyv hősei helyett ez indul, a mag `customHero`-ban hordozza. */
  customHero?: BookView['heroes'][number],
): CoreState {
  const heroes = customHero ? [customHero] : loaded.book.view.heroes;
  const hero = heroId ?? heroes[0]?.id;
  if (hero === undefined)
    throw new Error(
      'A könyvnek karakter nélküli (characterMode: none) indítása még nem támogatott.',
    );
  const story = Object.values(loaded.book.chapters).find((c) => c.engine === 'story');
  if (!story) throw new Error('A könyvben nincs story fejezet, amelyből a kezdő mag levezethető.');
  const core = initialStoryCore(
    {
      heroes: [...heroes],
      items: [...loaded.book.view.items],
      story: storySchema.parse(story.def),
    },
    hero,
  );
  return customHero ? { ...core, customHero } : core;
}
