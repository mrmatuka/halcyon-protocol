import { expect, it } from 'vitest';
import { createInitialState } from '../../src/engine/story/engine';
import { createRng } from '../../src/engine/core/rng';
import { LocalStorageSaveRepository } from '../../src/persistence/localStorageSaveRepository';
import {
  adventureSaves,
  migrateBundledBookSaves,
  migrateSilentSignalSaves,
} from '../../src/platform/saves';
import { sampleHeroes, sampleItems, sampleStory } from '../fixtures/sampleContent';

it('preserves existing saves and migrates the old format once into the original adventure', async () => {
  const content = { heroes: sampleHeroes, items: sampleItems, story: sampleStory };
  const state = createInitialState(content, sampleHeroes[0].id);
  const rng = createRng('old');
  const metadata = { heroName: 'Hero', nodeTitle: 'Scene' };
  localStorage.clear();
  const legacy = new LocalStorageSaveRepository();
  await legacy.save('slot1', state, rng, metadata);
  const silent = adventureSaves('csendes-jel');
  const lantern = adventureSaves('lantern-keeper');
  await lantern.save('slot1', state, createRng('separate'), metadata);
  migrateSilentSignalSaves();
  expect(await silent.load('slot1')).toMatchObject({ state, rng });
  expect((await lantern.load('slot1')).rng).toEqual(createRng('separate'));
  await silent.delete('slot1');
  migrateSilentSignalSaves();
  await expect(silent.load('slot1')).rejects.toThrow();
  expect((await legacy.load('slot1')).rng).toEqual(rng);
});

it('separates autosaves for two published editions of the same book', async () => {
  const state = createInitialState(
    { heroes: sampleHeroes, items: sampleItems, story: sampleStory },
    sampleHeroes[0].id,
  );
  const older = adventureSaves('downloaded-book', localStorage, 'a'.repeat(64));
  const newer = adventureSaves('downloaded-book', localStorage, 'b'.repeat(64));
  const metadata = { heroName: 'Hero', nodeTitle: 'Scene' };
  await older.save('autosave', state, createRng('older'), metadata);
  await newer.save('autosave', state, createRng('newer'), metadata);
  expect((await older.load('autosave')).rng).toBe(createRng('older'));
  expect((await newer.load('autosave')).rng).toBe(createRng('newer'));
});

it('assigns a legacy save to its first bundled edition only', async () => {
  const state = createInitialState(
    { heroes: sampleHeroes, items: sampleItems, story: sampleStory },
    sampleHeroes[0].id,
  );
  const metadata = { heroName: 'Hero', nodeTitle: 'Scene' };
  const id = 'edition-migration-test';
  const original = 'a'.repeat(64);
  const replacement = 'b'.repeat(64);
  await adventureSaves(id, localStorage).save(
    'slot1',
    state,
    createRng('legacy edition'),
    metadata,
  );
  migrateBundledBookSaves(id, original, localStorage);
  migrateBundledBookSaves(id, replacement, localStorage);
  expect((await adventureSaves(id, localStorage, original).load('slot1')).state).toEqual(state);
  await expect(adventureSaves(id, localStorage, replacement).load('slot1')).rejects.toThrow();
});
