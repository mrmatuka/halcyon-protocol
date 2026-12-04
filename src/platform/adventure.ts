import { z } from 'zod';
import { heroesSchema, idSchema, itemsSchema, storySchema } from '../engine/schema';
import { clockDeclarationSchema } from '../engine/chapters';
import { validateStoryGraph } from '../../tools/lib/graphValidator';
import { validateContent, type Content } from '../engine/story/validate';
import type { BookFiles } from '../engine/host/loadBook';

export type Locale = 'hu' | 'en';
const text = z.string().trim().min(1);
const labels = z.strictObject({ hu: text, en: text.optional() });
const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
/** Képek: raszter vagy SVG (az SVG-t mindig `<img>` jeleníti meg, így szkript nem fut belőle). */
export const imagePath = z.string().regex(/^images\/[a-z0-9][a-z0-9_.-]*\.(png|jpe?g|webp|svg)$/i);
export const adventureManifestSchema = z.strictObject({
  version: z.literal(1),
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title: labels,
  description: labels,
  genre: labels,
  contentNote: labels.optional(),
  difficulty: z.enum(['easy', 'normal', 'hard']),
  minutes: z.number().int().positive(),
  defaultLocale: z.enum(['hu', 'en']),
  statLabels: z.record(idSchema, labels),
  theme: z.strictObject({
    background: hex,
    surface: hex,
    accent: hex,
    text: hex,
    font: z.enum(['system', 'serif', 'mono']),
  }),
  characterStatMap: z
    .record(idSchema, z.enum(['agility', 'knowledge', 'resolve', 'presence']))
    .optional(),
  characterMode: z.enum(['preset', 'custom', 'both', 'none']),
  /** Opcionális óramodul (E2.1); nélküle az óra-hatások és -feltételek validátor-hibák. */
  clock: clockDeclarationSchema.optional(),
  cover: imagePath.optional(),
  /** Show choices whose condition is not met as locked, disabled buttons. Off by default (can spoil). */
  showLockedChoices: z.boolean().optional(),
});
export type AdventureManifest = z.infer<typeof adventureManifestSchema>;
export const translationsSchema = z.record(z.string(), z.string());
const illustrationSchema = z.object({
  nodeId: idSchema,
  file: z.string(),
  alt: text,
  prompt: z.string().optional(),
  /** CSS object-position keywords or percentages, e.g. "center top" or "50% 20%". */
  focus: z
    .string()
    .regex(
      /^(?:left|center|right|top|bottom|\d{1,3}%)(?: (?:left|center|right|top|bottom|\d{1,3}%))?$/,
    )
    .optional(),
});

export const illustrationsSchema = z.array(illustrationSchema);

export interface AdventureFiles {
  manifest: unknown;
  heroes: unknown;
  items: unknown;
  nodes: unknown;
  illustrations?: unknown;
  translations?: unknown;
}
export interface Adventure {
  manifest: AdventureManifest;
  content: Content;
  translations: Record<string, string>;
  illustrations: Record<string, { path: string; alt: string; focus?: string }>;
  images: Record<string, string>;
  /** Fejezetes (több motoros) könyv: a gazda ezt játssza le; a `content.story` az első story fejezet (a polc és a meta számára). */
  combined?: BookFiles;
}

export interface CombinedAdventureFiles {
  manifest: unknown;
  heroes: unknown;
  items: unknown;
  chapters: unknown;
  /** A `chapters.json` `file` mezői szerinti fejezetfájlok. */
  chapterFiles: Record<string, unknown>;
  translations?: unknown;
}

/** Fejezetes könyv betöltése: manifest + fejezetek validálása a motorokkal (E2.2 adapter). */
export async function parseCombinedAdventure(
  files: CombinedAdventureFiles,
  images: Record<string, string> = {},
): Promise<Adventure> {
  const manifest = adventureManifestSchema.parse(files.manifest);
  // A motorok csak fejezetes könyvnél töltődnek be (a belépő csomagot nem terheli).
  const [{ registerBuiltinEngines }, { loadBook }] = await Promise.all([
    import('../engine/host/engines'),
    import('../engine/host/loadBook'),
  ]);
  registerBuiltinEngines();
  const bookFiles: BookFiles = {
    manifest: { clock: manifest.clock, characterMode: manifest.characterMode },
    heroes: files.heroes,
    items: files.items,
    chapters: files.chapters,
    files: files.chapterFiles,
  };
  const loaded = loadBook(bookFiles);
  if (loaded.errors.length)
    throw new Error(loaded.errors.map(({ path, message }) => `${path}: ${message}`).join('\n'));
  const storyChapter = Object.values(loaded.book.chapters).find(({ engine }) => engine === 'story');
  if (!storyChapter) throw new Error('A fejezetes könyvben legalább egy story fejezet kell.');
  if (manifest.cover && !Object.hasOwn(images, manifest.cover))
    throw new Error('Cover image missing.');
  return {
    manifest,
    content: {
      heroes: [...loaded.book.view.heroes],
      items: [...loaded.book.view.items],
      story: storySchema.parse(storyChapter.def),
    },
    translations: translationsSchema.parse(files.translations ?? {}),
    illustrations: {},
    images,
    combined: bookFiles,
  };
}

export function parseAdventure(
  files: AdventureFiles,
  images: Record<string, string> = {},
): Adventure {
  const manifest = adventureManifestSchema.parse(files.manifest);
  const content: Content = {
    heroes: heroesSchema.parse(files.heroes),
    items: itemsSchema.parse(files.items),
    story: storySchema.parse(files.nodes),
  };
  if (!content.heroes.length)
    throw new Error('At least one hero or character archetype is required.');
  for (const id of Object.keys(manifest.characterStatMap ?? {})) {
    if (id === 'eletero' || !Object.hasOwn(manifest.statLabels, id))
      throw new Error(`Unknown or unmappable character stat: ${id}`);
  }
  const errors = validateContent(content, Object.keys(manifest.statLabels));
  if (errors.length)
    throw new Error(errors.map(({ path, message }) => `${path}: ${message}`).join('\n'));
  const graph = validateStoryGraph(content);
  if (graph.length) throw new Error(graph.map(({ message }) => message).join('\n'));
  const illustrations = Object.fromEntries(
    illustrationsSchema.parse(files.illustrations ?? []).map((entry) => [
      entry.nodeId,
      {
        path: imagePath.parse(`images/${entry.file}`),
        alt: entry.alt,
        ...(entry.focus ? { focus: entry.focus } : {}),
      },
    ]),
  );
  for (const [id, image] of Object.entries(illustrations)) {
    if (!content.story.nodes.some((node) => node.id === id) || !Object.hasOwn(images, image.path)) {
      throw new Error(`Invalid illustration: ${id} → ${image.path}`);
    }
  }
  if (manifest.cover && !Object.hasOwn(images, manifest.cover))
    throw new Error('Cover image missing.');
  const usedImages = new Set(Object.values(illustrations).map(({ path }) => path));
  if (manifest.cover) usedImages.add(manifest.cover);
  const referenced = Object.fromEntries(
    Object.entries(images).filter(([path]) => usedImages.has(path)),
  );
  return {
    manifest,
    content,
    translations: translationsSchema.parse(files.translations ?? {}),
    illustrations,
    images: referenced,
  };
}

export function localizedContent(adventure: Adventure, locale: Locale): Content {
  const strings = locale === adventure.manifest.defaultLocale ? {} : adventure.translations;
  const label = (key: string, original: string) => (strings[key]?.trim() ? strings[key] : original);
  const { heroes, items, story } = adventure.content;
  return {
    heroes: heroes.map((hero) => ({
      ...hero,
      name: label(`hero.${hero.id}.name`, hero.name),
      role: label(`hero.${hero.id}.role`, hero.role),
      description: label(`hero.${hero.id}.description`, hero.description),
      card: {
        ...hero.card,
        name: label(`card.${hero.card.id}.name`, hero.card.name),
        description: label(`card.${hero.card.id}.description`, hero.card.description),
      },
    })),
    items: items.map((item) => ({
      ...item,
      name: label(`item.${item.id}.name`, item.name),
      description: label(`item.${item.id}.description`, item.description),
    })),
    story: {
      ...story,
      nodes: story.nodes.map((node) => {
        const localized = {
          title: label(`node.${node.id}.title`, node.title),
          text: label(`node.${node.id}.text`, node.text),
        };
        return node.kind === 'scene'
          ? {
              ...node,
              ...localized,
              choices: node.choices.map((choice) => ({
                ...choice,
                text: label(`choice.${choice.id}`, choice.text),
              })),
            }
          : { ...node, ...localized };
      }),
    },
  };
}

export function localizedLabel(label: { hu: string; en?: string }, locale: Locale): string {
  return label[locale] ?? label.hu;
}

export function adventureFiles(adventure: Adventure): AdventureFiles {
  return {
    manifest: { ...adventure.manifest, characterMode: 'both' },
    heroes: adventure.content.heroes,
    items: adventure.content.items,
    nodes: adventure.content.story,
    translations: adventure.translations,
    illustrations: Object.entries(adventure.illustrations).map(
      ([nodeId, { path, alt, focus }]) => ({
        nodeId,
        file: path.slice('images/'.length),
        alt,
        ...(focus ? { focus } : {}),
      }),
    ),
  };
}
