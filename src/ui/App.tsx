import { useEffect, useMemo, useReducer, useState, type ReactNode } from 'react';
import type { RngState } from '../engine/core/rng';
import { MANUAL_SLOT_IDS } from '../persistence/saveRepository';
import { forkRun, readDiscoveries, recordDiscovery } from '../platform/discoveries';
import { RunJournal } from './components/RunJournal';
import { canUseCardOnChoice } from '../engine/story/engine';
import type { Content } from '../engine/story/validate';
import { BookDetails } from '../platform/BookDetails';
import type { GameState, Hero } from '../engine/schema';
import { LocalStorageSaveRepository } from '../persistence/localStorageSaveRepository';
import {
  AUTOSAVE_SLOT_ID,
  type SaveRepository,
  type SaveSlotSummary,
  type SlotId,
} from '../persistence/saveRepository';
import { ComicIcon } from './components/ComicIcon';
import { AdventureProgress } from './components/AdventureProgress';
import { CharacterSheet } from './components/CharacterSheet';
import { type EndingSummary } from './components/EndingView';
import { InventoryPanel } from './components/InventoryPanel';
import { SaveLoadModal } from './components/SaveLoadModal';
import { HeroSelectScreen } from './screens/HeroSelectScreen';
import { StoryReadingColumn } from './screens/StoryReadingColumn';
import { createInitialUiState, gameReducer } from './gameReducer';
import { slotLabel } from './labels';
import { localizedLabel, type AdventureManifest } from '../platform/adventure';
import { brandName } from '../platform/brand';
import { useLanguage } from '../platform/language';
import { LANDSCAPE_TABLET_QUERY, useMediaQuery } from '../platform/useMediaQuery';
import './game-skin.css';
import { GameToolbar } from './components/GameToolbar';
import { themeStyle, useBookTheme, useGamePageBackground } from './gameTheme';

export interface AppProps {
  content: Content;
  saveRepository?: SaveRepository;
  manifest?: AdventureManifest;
  onLibrary?: () => void;
  /** A platform Beállításai (játékmódban az alsó sáv nem látszik, ezért a Menüből érhetők el). */
  onSettings?: () => void;
  initialSlot?: SlotId;
  initialRun?: { state: GameState; rng: RngState };
  bookCover?: ReactNode;
  bookActions?: ReactNode;
  portableHero?: Hero;
  journalOpen?: boolean;
  onJournalChange?: (open: boolean) => void;
  readingSize?: 'default' | 'large' | 'largest';
  onReadingSize?: (size: 'default' | 'large' | 'largest') => void;
  resolveIllustration?: (
    nodeId: string,
  ) => { url: string; alt: string; focus?: string } | undefined;
}

export function App({
  content,
  saveRepository,
  manifest,
  onLibrary,
  onSettings,
  initialSlot,
  initialRun,
  bookCover,
  bookActions,
  portableHero,
  journalOpen,
  onJournalChange,
  readingSize,
  onReadingSize,
  resolveIllustration,
}: AppProps) {
  const { locale, t } = useLanguage();
  const title = manifest ? localizedLabel(manifest.title, locale) : brandName[locale];
  const statLabels =
    manifest &&
    Object.fromEntries(
      Object.entries(manifest.statLabels).map(([id, label]) => [id, localizedLabel(label, locale)]),
    );
  const [presetId, setPresetId] = useState<string>();
  const selectedPreset = content.heroes.find((hero) => hero.id === presetId);
  const selectedHero = selectedPreset ?? portableHero ?? content.heroes[0];
  const customSelected = Boolean(portableHero && !selectedPreset);
  const heroOptions = [
    ...content.heroes.map((hero) => ({ hero, custom: false })),
    ...(portableHero ? [{ hero: portableHero, custom: true }] : []),
  ];
  const [gameDifficulty, setGameDifficulty] = useState(0);
  const repo = useMemo(() => saveRepository ?? new LocalStorageSaveRepository(), [saveRepository]);
  const [ui, dispatch] = useReducer(gameReducer, initialRun, (run) => {
    const initial = createInitialUiState();
    return run
      ? gameReducer(initial, { type: 'LOAD_GAME', gameState: run.state, rng: run.rng })
      : initial;
  });
  const [recapOpen, setRecapOpen] = useState(Boolean(initialSlot));
  const [forkMessage, setForkMessage] = useState('');
  const [forking, setForking] = useState(false);
  const [discoveries, setDiscoveries] = useState(() =>
    manifest && !initialRun ? readDiscoveries(manifest.id) : [],
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [localJournalOpen, setLocalJournalOpen] = useState(false);
  const [journalTab, setJournalTab] = useState<'people' | 'bag' | 'book' | 'map'>('people');
  const showJournal = journalOpen ?? localJournalOpen;
  const sidePanel = useMediaQuery(LANDSCAPE_TABLET_QUERY);
  const setJournalOpen = onJournalChange ?? setLocalJournalOpen;
  const [slots, setSlots] = useState<SaveSlotSummary[]>([]);
  const bookMenuOpen = Boolean(onLibrary) && ui.screen === 'menu';
  const latestSlot = bookMenuOpen
    ? slots
        .filter((slot) => slot.status === 'ok')
        .sort((a, b) => b.metadata.savedAt.localeCompare(a.metadata.savedAt))[0]?.slotId
    : undefined;
  const [initialContent] = useState(content);
  const [loadError, setLoadError] = useState(false);
  const [modalMessage, setModalMessage] = useState<string | null>(null);

  const refreshSlots = async () => {
    const list = await repo.listSlots();
    setSlots(list);
  };

  const openModal = async () => {
    setModalMessage(null);
    await refreshSlots();
    setModalOpen(true);
  };

  useEffect(() => {
    if (!initialSlot) return;
    let active = true;
    void repo
      .load(initialSlot)
      .then((loaded) => {
        if (!active) return;
        if (!canLoadState(initialContent, loaded.state)) {
          setLoadError(true);
          return;
        }
        dispatch({ type: 'LOAD_GAME', gameState: loaded.state, rng: loaded.rng });
      })
      .catch(() => {
        if (active) setLoadError(true);
      });
    return () => {
      active = false;
    };
  }, [initialSlot, repo, initialContent]);

  useEffect(() => {
    if (!bookMenuOpen || modalOpen) return;
    let active = true;
    void repo
      .listSlots()
      .then((available) => {
        if (active) setSlots(available);
      })
      .catch(() => {
        if (active) setSlots([]);
      });
    return () => {
      active = false;
    };
  }, [bookMenuOpen, modalOpen, repo]);

  const currentHero =
    ui.gameState?.customHero ??
    (ui.gameState ? content.heroes.find((h) => h.id === ui.gameState!.heroId) : undefined);
  const currentNode = ui.gameState
    ? content.story.nodes.find((n) => n.id === ui.gameState!.nodeId)
    : undefined;

  const previousId = ui.gameState?.timeline?.at(-1)?.before.nodeId;
  const previousNode = previousId && content.story.nodes.find((node) => node.id === previousId);
  const passage = previousNode && previousNode.compact ? previousNode.text : undefined;
  const image = currentNode ? resolveIllustration?.(currentNode.id) : undefined;
  const playing = ui.screen === 'playing';
  const bookTheme = useBookTheme(manifest?.theme);
  useGamePageBackground(bookTheme?.background);

  // Automentés minden állapotváltozás után játék közben
  useEffect(() => {
    if (ui.screen !== 'playing' || !ui.gameState || !currentHero || !currentNode) return;
    void repo
      .save(AUTOSAVE_SLOT_ID, ui.gameState, ui.rng, {
        nodeTitle: currentNode.title,
        heroName: currentHero.name,
      })
      .catch(() => {
        // A failed autosave must not interrupt play.
      });
  }, [repo, ui.screen, ui.gameState, ui.rng, currentHero, currentNode]);

  function rememberRun() {
    if (!manifest || initialRun || !ui.gameState || !currentHero) return;
    recordDiscovery(manifest.id, ui.gameState, currentHero.name);
    setDiscoveries(readDiscoveries(manifest.id));
  }

  const handleFork = async (index: number) => {
    if (!ui.gameState || !currentHero || !currentNode || forking) return;
    const fork = forkRun(ui.gameState, index, String(Date.now()));
    if (!fork || !canLoadState(content, fork.state)) return;
    setForking(true);
    setForkMessage('');
    try {
      const slots = await repo.listSlots();
      const empty = MANUAL_SLOT_IDS.find((id) =>
        slots.some((slot) => slot.slotId === id && slot.status === 'empty'),
      );
      if (!empty) {
        setForkMessage(
          t(
            'Az új ághoz kell egy szabad kézi mentéshely.',
            'A free manual save slot is needed to fork.',
          ),
        );
        return;
      }
      await repo.save(empty, ui.gameState, ui.rng, {
        nodeTitle: currentNode.title,
        heroName: currentHero.name,
      });
      rememberRun();
      dispatch({ type: 'LOAD_GAME', gameState: fork.state, rng: fork.rng });
      setJournalOpen(false);
    } catch {
      setForkMessage(
        t(
          'A mentés nem sikerült, a jelenlegi menet folytatható.',
          'The save failed. You can continue the current run.',
        ),
      );
    } finally {
      setForking(false);
    }
  };

  // Store each ending once per run, including when leaving it through a menu or reload.
  useEffect(() => {
    if (!manifest || initialRun || !ui.gameState?.endingId || !currentHero) return;
    recordDiscovery(manifest.id, ui.gameState, currentHero.name);
  }, [manifest, initialRun, ui.gameState, currentHero]);

  const knownEndings = content.story.nodes.filter(
    (node) =>
      node.kind === 'ending' &&
      (node.id === ui.gameState?.endingId || discoveries.some((run) => run.ending === node.id)),
  );

  const endingNodes = content.story.nodes.filter((node) => node.kind === 'ending');
  const endingSummary: EndingSummary | undefined = ui.gameState?.endingId
    ? {
        endings: endingNodes.map((node) => ({
          id: node.id,
          title: node.title,
          found:
            node.id === ui.gameState?.endingId || discoveries.some((run) => run.ending === node.id),
          current: node.id === ui.gameState?.endingId,
        })),
        scenes: {
          visited: new Set(ui.gameState.route?.nodeIds ?? [ui.gameState.nodeId]).size,
          total: content.story.nodes.filter((node) => node.kind === 'scene').length,
        },
        hp: { current: ui.gameState.stats.eletero, max: ui.gameState.maxHp },
        checks: {
          passed: (ui.gameState.timeline ?? []).filter((step) => step.outcome === 'success').length,
          total: (ui.gameState.timeline ?? []).filter((step) => step.outcome !== 'chosen').length,
        },
      }
    : undefined;

  // Last step of this run where the player had more than one choice.
  const branchIndex = (() => {
    const timeline = ui.gameState?.timeline ?? [];
    for (let index = timeline.length - 1; index >= 0; index--) {
      const node = content.story.nodes.find(({ id }) => id === timeline[index].before.nodeId);
      if (node?.kind === 'scene' && node.choices.length > 1) return index;
    }
    return undefined;
  })();

  // After a failed check the hero card can still be used on it: replay that step with the card.
  const rerollIndex = (() => {
    const gameState = ui.gameState;
    const timeline = gameState?.timeline ?? [];
    if (!gameState || ui.lastCheck?.success !== false || timeline.length === 0) return undefined;
    let index = timeline.length - 1;
    while (index >= 0 && timeline[index].outcome === 'chosen') index--;
    if (index < 0 || timeline.length - 1 - index > 1 || timeline[index].outcome !== 'failure')
      return undefined;
    const step = timeline[index];
    const route = gameState.route ?? { nodeIds: [step.before.nodeId], partial: true };
    const base: GameState = {
      ...step.before,
      customHero: gameState.customHero,
      route: { ...route, nodeIds: route.nodeIds.slice(0, step.routeLength) },
    };
    return canUseCardOnChoice(content, base, step.choiceId) ? index : undefined;
  })();

  const handleSave = async (slotId: SlotId) => {
    if (!ui.gameState || !currentHero || !currentNode) return;
    try {
      await repo.save(slotId, ui.gameState, ui.rng, {
        nodeTitle: currentNode.title,
        heroName: currentHero.name,
      });
      setModalMessage(`${t('Mentve', 'Saved')}: ${slotLabel(slotId, locale)}.`);
      await refreshSlots();
    } catch (err) {
      setModalMessage(err instanceof Error ? err.message : 'A mentés nem sikerült.');
    }
  };

  const handleLoad = async (slotId: SlotId) => {
    setLoadError(false);
    try {
      const loaded = await repo.load(slotId);
      if (!canLoadState(content, loaded.state)) {
        if (!modalOpen) setLoadError(true);
        setModalMessage(
          t(
            'A mentés nem kompatibilis a kaland jelenlegi változatával.',
            'The save is incompatible with this revision of the adventure.',
          ),
        );
        return;
      }
      dispatch({ type: 'LOAD_GAME', gameState: loaded.state, rng: loaded.rng });
      setRecapOpen(true);
      setModalOpen(false);
    } catch (err) {
      if (!modalOpen) setLoadError(true);
      setModalMessage(err instanceof Error ? err.message : 'A betöltés nem sikerült.');
    }
  };

  const handleDelete = async (slotId: SlotId) => {
    await repo.delete(slotId);
    setModalMessage(`${t('Törölve', 'Deleted')}: ${slotLabel(slotId, locale)}.`);
    await refreshSlots();
  };

  return (
    <div
      className={`${playing ? 'app-shell comic-reader' : 'app-shell comic-adventure'}${bookTheme ? ' game-skin' : ''}`}
      style={themeStyle(bookTheme)}
    >
      {ui.screen === 'menu' && onLibrary && (
        <GameToolbar
          title={title}
          backLabel={t('Vissza a polcra', 'Back to the shelf')}
          onBack={onLibrary}
          menuLabel={t('Menü', 'Menu')}
          menu={onSettings ? [{ label: t('Beállítások', 'Settings'), onClick: onSettings }] : []}
        />
      )}
      {ui.screen === 'menu' && (
        <BookDetails manifest={manifest} title={title} cover={bookCover}>
          {loadError && (
            <p role="alert" className="error-text">
              {t('A mentést nem sikerült betölteni.', 'The save could not be loaded.')}
            </p>
          )}
          {knownEndings.length > 0 && (
            <details className="journey-panel">
              <summary>
                {t('Befejezésalbum', 'Ending album')} · {knownEndings.length} /{' '}
                {content.story.nodes.filter((node) => node.kind === 'ending').length}
              </summary>
              {knownEndings.map((node) => (
                <details key={node.id}>
                  <summary>{node.title}</summary>
                  <p>{node.text}</p>
                </details>
              ))}
            </details>
          )}
          <div className="menu-screen__actions">
            {latestSlot && (
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => void handleLoad(latestSlot)}
              >
                {t('Folytatás', 'Continue')}
              </button>
            )}
            {selectedHero && (
              <button
                type="button"
                className={latestSlot ? 'btn btn--secondary' : 'btn btn--primary'}
                onClick={() => dispatch({ type: 'GO_HERO_SELECT' })}
              >
                {t('Új játék', 'New game')}
              </button>
            )}
            <button type="button" className="btn btn--secondary" onClick={openModal}>
              {t('Betöltés', 'Load')}
            </button>
            {onLibrary && (
              <button type="button" className="btn btn--secondary" onClick={onLibrary}>
                {t('Vissza a Kalandpolcra', 'Back to Adventure Shelf')}
              </button>
            )}
          </div>
          {bookActions}
        </BookDetails>
      )}

      {ui.screen === 'heroSelect' && (
        <GameToolbar
          title={title}
          backLabel={t('Vissza a könyvhöz', 'Back to the book')}
          onBack={() => dispatch({ type: 'GO_MENU' })}
          menuLabel={t('Menü', 'Menu')}
          menu={[
            ...(onSettings ? [{ label: t('Beállítások', 'Settings'), onClick: onSettings }] : []),
            ...(onLibrary
              ? [
                  {
                    label: t('Vissza a Kalandpolcra', 'Back to Adventure Shelf'),
                    onClick: onLibrary,
                  },
                ]
              : []),
          ]}
        />
      )}
      {ui.screen === 'heroSelect' && (
        <HeroSelectScreen
          heroOptions={heroOptions}
          selectedHero={selectedHero}
          customSelected={customSelected}
          statLabels={statLabels}
          showDifficulty={Boolean(manifest)}
          difficulty={gameDifficulty}
          seedInput={ui.seedInput}
          onSelect={setPresetId}
          onDifficulty={setGameDifficulty}
          onSeedInput={(seed) => dispatch({ type: 'SET_SEED_INPUT', seed })}
          onStart={() => {
            if (!selectedHero) return;
            dispatch({
              type: 'START_GAME',
              content,
              fallbackSeed: Date.now(),
              heroId: selectedHero.id,
              customHero: customSelected ? portableHero : undefined,
              difficultyModifier: gameDifficulty,
            });
          }}
          onBack={() => dispatch({ type: 'GO_MENU' })}
        />
      )}

      {ui.screen === 'playing' && ui.gameState && currentHero && currentNode && (
        <>
          <GameToolbar
            title={showJournal ? t('Napló', 'Journal') : title}
            backLabel={t('Vissza', 'Back')}
            onBack={() => {
              if (showJournal) setJournalOpen(false);
              else {
                if (ui.gameState?.endingId) rememberRun();
                dispatch({ type: 'GO_MENU' });
              }
            }}
            menuLabel={t('Menü', 'Menu')}
            menu={
              showJournal
                ? undefined
                : [
                    { label: t('Mentések', 'Saves'), onClick: openModal },
                    {
                      label: t('Napló', 'Journal'),
                      ariaLabel: t('Napló megnyitása', 'Open journal'),
                      onClick: () => setJournalOpen(true),
                    },
                    {
                      label: t('Főmenü', 'Main menu'),
                      onClick: () => {
                        if (ui.gameState?.endingId) rememberRun();
                        dispatch({ type: 'GO_MENU' });
                      },
                    },
                    ...(onSettings
                      ? [{ label: t('Beállítások', 'Settings'), onClick: onSettings }]
                      : []),
                    ...(onLibrary
                      ? [
                          {
                            label: t('Vissza a Kalandpolcra', 'Back to Adventure Shelf'),
                            onClick: () => {
                              if (ui.gameState?.endingId) rememberRun();
                              onLibrary();
                            },
                          },
                        ]
                      : []),
                  ]
            }
          >
            {showJournal && readingSize && onReadingSize && (
              <span
                className="comic-reader-size"
                role="group"
                aria-label={t('Betűméret', 'Text size')}
              >
                <button
                  type="button"
                  className="comic-icon-button"
                  aria-label={t('Kisebb betű', 'Smaller text')}
                  disabled={readingSize === 'default'}
                  onClick={() => onReadingSize(readingSize === 'largest' ? 'large' : 'default')}
                >
                  A−
                </button>
                <button
                  type="button"
                  className="comic-icon-button"
                  aria-label={t('Nagyobb betű', 'Larger text')}
                  disabled={readingSize === 'largest'}
                  onClick={() => onReadingSize(readingSize === 'default' ? 'large' : 'largest')}
                >
                  A+
                </button>
              </span>
            )}
          </GameToolbar>

          {ui.error && (
            <p role="alert" className="error-text">
              {ui.error}
            </p>
          )}

          {showJournal ? (
            <main className="comic-journal" aria-label={t('Napló', 'Journal')}>
              <div
                className="comic-journal-tabs"
                role="group"
                aria-label={t('Naplónézet', 'Journal view')}
              >
                {(
                  [
                    ['people', 'Karakter', 'Character'],
                    ['bag', 'Felszerelés', 'Equipment'],
                    ['book', 'Jegyzetek', 'Notes'],
                    ['map', 'Térkép', 'Map'],
                  ] as const
                ).map(([tab, hu, en]) => (
                  <button
                    key={tab}
                    type="button"
                    aria-pressed={journalTab === tab}
                    onClick={() => setJournalTab(tab)}
                  >
                    <ComicIcon name={tab} />
                    {t(hu, en)}
                  </button>
                ))}
              </div>
              {journalTab === 'people' && (
                <div className="comic-journal-people">
                  <CharacterSheet
                    hero={currentHero}
                    statLabels={statLabels}
                    state={ui.gameState}
                    onUseHealCard={() => dispatch({ type: 'USE_HEAL_CARD', content })}
                  />
                </div>
              )}
              {journalTab === 'bag' && (
                <InventoryPanel itemIds={ui.gameState.items} allItems={content.items} />
              )}
              {journalTab === 'map' && (
                <AdventureProgress
                  state={ui.gameState}
                  nodes={content.story.nodes}
                  runs={discoveries}
                />
              )}
              <section
                className="comic-journal-location"
                aria-label={t('Kaland állapota', 'Adventure status')}
              >
                {image && <img src={image.url} alt="" />}
                <div>
                  <strong>{title}</strong>
                  <p>
                    {t('Jelenlegi helyszín', 'Current location')} · {currentNode.title}
                  </p>
                </div>
              </section>
              {journalTab === 'book' && (
                <>
                  <RunJournal
                    key={ui.gameState.runId}
                    state={ui.gameState}
                    content={content}
                    adventureId={initialRun ? undefined : manifest?.id}
                    imageAt={resolveIllustration}
                    onFork={initialRun || forking ? undefined : (index) => void handleFork(index)}
                  />
                  {forkMessage && <p role="status">{forkMessage}</p>}
                  <button type="button" className="btn btn--secondary" onClick={openModal}>
                    {t('Mentések', 'Saves')}
                  </button>
                </>
              )}
            </main>
          ) : (
            <StoryReadingColumn
              content={content}
              gameState={ui.gameState}
              currentNode={currentNode}
              currentHero={currentHero}
              statLabels={statLabels}
              showLockedChoices={manifest?.showLockedChoices}
              sidePanel={sidePanel}
              recapOpen={recapOpen}
              image={image}
              passage={passage}
              endingSummary={endingSummary}
              lastCheck={ui.lastCheck}
              rerollIndex={rerollIndex}
              branchIndex={branchIndex}
              canBranch={!initialRun && !forking}
              forkMessage={forkMessage}
              onUseHealCard={() => dispatch({ type: 'USE_HEAL_CARD', content })}
              onOpenMap={() => {
                setJournalTab('map');
                setJournalOpen(true);
              }}
              onOpenJournal={() => {
                setJournalTab('people');
                setJournalOpen(true);
              }}
              onChoose={(choiceId, useCard) => {
                setRecapOpen(false);
                dispatch({ type: 'CHOOSE', content, choiceId, useCard });
              }}
              onReroll={(index) => dispatch({ type: 'REROLL_WITH_CARD', content, index })}
              onRestart={() => {
                rememberRun();
                dispatch({ type: 'GO_HERO_SELECT' });
              }}
              onRestartSameHero={() => {
                if (!ui.gameState) return;
                rememberRun();
                dispatch({
                  type: 'START_GAME',
                  content,
                  fallbackSeed: Date.now(),
                  heroId: ui.gameState.heroId,
                  customHero: ui.gameState.customHero,
                  difficultyModifier: ui.gameState.difficultyModifier,
                });
              }}
              onBranch={(index) => void handleFork(index)}
              onMenu={() => {
                rememberRun();
                dispatch({ type: 'GO_MENU' });
              }}
            />
          )}
        </>
      )}

      {modalOpen && (
        <SaveLoadModal
          slots={slots}
          canSave={ui.screen === 'playing' && ui.gameState !== null}
          message={modalMessage}
          onSave={handleSave}
          onLoad={handleLoad}
          onDelete={handleDelete}
          onClose={() => setModalOpen(false)}
          currentTitle={currentNode?.title}
          thumbnail={resolveIllustration}
        />
      )}
    </div>
  );
}

function canLoadState(content: Content, state: GameState): boolean {
  const hero = state.customHero ?? content.heroes.find(({ id }) => id === state.heroId);
  const activeNode = content.story.nodes.find(({ id }) => id === state.nodeId);
  const statKeys = Object.keys(content.heroes[0]?.stats ?? {});
  return Boolean(
    hero &&
    activeNode &&
    state.endingId === (activeNode.kind === 'ending' ? activeNode.id : null) &&
    statKeys.every((stat) => Object.hasOwn(state.stats, stat)) &&
    state.items.every((id) => content.items.some((item) => item.id === id)),
  );
}
