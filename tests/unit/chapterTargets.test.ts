import { beforeEach, describe, expect, it } from 'vitest';
import { validateStoryGraph } from '../../tools/lib/graphValidator';
import { dispatchHostAction, hostActions, startBook, type Book } from '../../src/engine/host/host';
import { registerEngine, resetEnginesForTest } from '../../src/engine/host/registry';
import { storySchema, type Story } from '../../src/engine/schema';
import { applyChoice, createInitialState } from '../../src/engine/story/engine';
import { initialStoryCore, storyEngine } from '../../src/engine/story/chapterEngine';
import { validateContent } from '../../src/engine/story/validate';
import { gameStateV2Schema } from '../../src/engine/state/gameStateV2';
import { createRng } from '../../src/engine/core/rng';
import { sampleHeroes, sampleItems, sampleStory } from '../fixtures/sampleContent';

/** Az első egyszerű választás a mintatörténetben, amelynek a céljára `chapter:` célt írunk. */
function withChapterExit(target: string): { story: Story; nodeId: string; choiceId: string } {
  const story = structuredClone(sampleStory);
  for (const node of story.nodes) {
    if (node.kind !== 'scene') continue;
    const choice = node.choices.find((c) => !('check' in c) && !c.condition);
    if (choice && !('check' in choice)) {
      choice.target = target;
      return { story, nodeId: node.id, choiceId: choice.id };
    }
  }
  throw new Error('nincs egyszerű választás');
}

describe('chapter: célok – séma', () => {
  it('elfogadja a fejezetcélt, elutasítja a hibás alakot', () => {
    expect(storySchema.safeParse(withChapterExit('chapter:szoba').story).success).toBe(true);
    expect(storySchema.safeParse(withChapterExit('chapter:szoba#belep').story).success).toBe(true);
    expect(storySchema.safeParse(withChapterExit('chapter:Szoba').story).success).toBe(false);
    expect(storySchema.safeParse(withChapterExit('chapter:').story).success).toBe(false);
    expect(storySchema.safeParse(withChapterExit('szoba:x').story).success).toBe(false);
  });
});

describe('chapter: célok – validátor', () => {
  const content = (story: Story) => ({ heroes: sampleHeroes, items: sampleItems, story });

  it('fejezetek nélkül (egyfejezetes könyv) hibát jelez', () => {
    const errors = validateContent(content(withChapterExit('chapter:szoba').story));
    expect(errors.some((e) => e.message.includes('fejezetes könyvben'))).toBe(true);
  });

  it('ismeretlen fejezetre hibát, létezőre nem', () => {
    const { story } = withChapterExit('chapter:szoba#belep');
    expect(validateContent(content(story), undefined, ['szoba'])).toEqual([]);
    const errors = validateContent(content(story), undefined, ['masik']);
    expect(errors.some((e) => e.message.includes('„szoba" fejezet nem létezik'))).toBe(true);
  });
});

describe('chapter: célok – gráf-ellenőrző', () => {
  it('a fejezetváltás kijáratnak számít: nem holtpont és nem csapda', () => {
    const { story, nodeId } = withChapterExit('chapter:szoba');
    const issues = validateStoryGraph({ heroes: sampleHeroes, items: sampleItems, story });
    expect(
      issues.filter(
        (i) => i.nodeId === nodeId && ['DEAD_END', 'CYCLE_WITHOUT_EXIT'].includes(i.code),
      ),
    ).toEqual([]);
  });
});

describe('chapter: célok – motor és gazda', () => {
  beforeEach(() => {
    resetEnginesForTest();
    registerEngine(storyEngine);
  });

  it('az egyfejezetes applyChoice érthető hibával elutasítja', () => {
    const { story, nodeId, choiceId } = withChapterExit('chapter:szoba');
    const content = { heroes: sampleHeroes, items: sampleItems, story };
    const state = { ...createInitialState(content, sampleHeroes[0].id), nodeId };
    expect(() => applyChoice(content, state, choiceId, createRng(1))).toThrow(/gazdán keresztül/);
  });

  it('két story fejezet között a gazda vált: mag megmarad, útvonal két szegmens, állapot a belépési ponton', () => {
    const a = withChapterExit('chapter:masodik');
    const startNode = a.story.startNodeId;
    // az „a” fejezet: a kezdőcsomópont egy választása a második fejezetre mutat
    const story = structuredClone(sampleStory);
    const start = story.nodes.find((n) => n.id === startNode)!;
    if (start.kind !== 'scene') throw new Error('a kezdőcsomópont nem jelenet');
    const simple = start.choices.find((c) => !('check' in c) && !c.condition)!;
    if ('check' in simple) throw new Error();
    simple.target = 'chapter:masodik';
    const second = structuredClone(sampleStory);
    const entry = second.nodes.filter((n) => n.kind === 'scene')[1].id;

    const view = { heroes: sampleHeroes, items: sampleItems, deathEndingId: story.deathEndingId };
    const book: Book = {
      start: 'elso',
      chapters: {
        elso: { engine: 'story', def: story },
        masodik: { engine: 'story', def: second },
      },
      view,
    };
    const core = initialStoryCore(
      { heroes: sampleHeroes, items: sampleItems, story },
      sampleHeroes[0].id,
    );
    let host = startBook(book, core, 11);
    const action = hostActions(book, host).find((h) => h.action.choiceId === simple.id)!;
    host = dispatchHostAction(book, host, action).host;

    expect(host.game.book.chapterId).toBe('masodik');
    expect(host.game.book.visited).toEqual(['elso']);
    expect(host.game.book.chapters.masodik.state).toEqual({ nodeId: second.startNodeId });
    expect(host.game.book.route?.segments.map((s) => s.chapterId)).toEqual(['elso', 'masodik']);
    expect(host.game.timeline?.[0].target).toBe('chapter:masodik');
    expect(gameStateV2Schema.safeParse(host.game).error?.issues).toBeUndefined();
    // az új fejezetben tovább lehet lépni
    expect(hostActions(book, host).length).toBeGreaterThan(0);
    void entry;
  });
});
