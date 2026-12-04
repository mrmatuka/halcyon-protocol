import { useEffect, useMemo, useReducer, useState, type ReactNode } from 'react';
import type { RngState } from '../engine/core/rng';
import { MANUAL_SLOT_IDS } from '../persistence/saveRepository';
import { forkRun, readDiscoveries, recordDiscovery } from '../platform/discoveries';
import { RunJournal, RunRecap, SceneEvidence } from './components/RunJournal';
import { checkTarget } from '../engine/core/checks';
import { canUseCardOnChoice, getAvailableChoices, getLockedChoices } from '../engine/story/engine';
import { describeCondition } from './lockedChoices';
import type { Content } from '../engine/story/validate';
import { BookDetails } from '../platform/BookDetails';
import { portraitUrl } from '../platform/portraits';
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
import { EndingView, type EndingSummary } from './components/EndingView';
import { InventoryPanel } from './components/InventoryPanel';
import { SaveLoadModal } from './components/SaveLoadModal';
import { GameHud } from './components/GameHud';
import { SceneView } from './components/SceneView';
import { createInitialUiState, gameReducer } from './gameReducer';
import { fallbackStatLabel, slotLabel } from './labels';
import { localizedLabel, type AdventureManifest } from '../platform/adventure';
import { brandName } from '../platform/brand';
import { useLanguage } from '../platform/language';
import { LANDSCAPE_TABLET_QUERY, useMediaQuery } from '../platform/useMediaQuery';

export interface AppProps {
  content: Content;
  saveRepository?: SaveRepository;
  manifest?: AdventureManifest;
  onLibrary?: () => void;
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
    <div className={playing ? 'app-shell comic-reader' : 'app-shell comic-adventure'}>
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
        <main className="hero-screen">
          <h1>{t('Kaland előkészítése', 'Prepare adventure')}</h1>
          <div
            className="hero-grid"
            role="group"
            aria-label={t('Karakterválasztás', 'Choose a hero')}
          >
            {heroOptions.map(({ hero, custom }) => {
              const selected = custom === customSelected && selectedHero?.id === hero.id;
              return (
                <button
                  type="button"
                  key={custom ? 'custom' : `preset:${hero.id}`}
                  aria-pressed={selected}
                  className={selected ? 'hero-card hero-card--selected' : 'hero-card'}
                  onClick={() => setPresetId(custom ? undefined : hero.id)}
                >
                  {hero.portrait && (
                    <img className="profile-portrait" src={portraitUrl(hero.portrait)} alt="" />
                  )}
                  <strong>{hero.name}</strong>
                  <span className="hero-card__role">
                    {custom && `${t('Saját karakter', 'Custom character')} · `}
                    {hero.role}
                  </span>
                  {selected ? (
                    <>
                      <span className="hero-card__stats hero-stats">
                        {Object.entries(hero.stats).map(([stat, value]) => (
                          <span key={stat} className="hero-stat">
                            <span>
                              {statLabels?.[stat] ?? fallbackStatLabel(stat, locale)} {value}
                            </span>
                            <span className="hero-stat__bar" aria-hidden="true">
                              <span
                                style={{
                                  width: `${Math.min(100, Math.round((value / 12) * 100))}%`,
                                }}
                              />
                            </span>
                          </span>
                        ))}
                      </span>
                      <span className="hero-card__stats">{hero.card.description}</span>
                    </>
                  ) : (
                    <span className="hero-card__top">
                      {t('Erősségei:', 'Strengths:')}{' '}
                      {Object.entries(hero.stats)
                        .sort((a, b) => b[1] - a[1])
                        .slice(0, 2)
                        .map(
                          ([stat, value]) =>
                            `${statLabels?.[stat] ?? fallbackStatLabel(stat, locale)} ${value}`,
                        )
                        .join(', ')}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {manifest && (
            <label className="seed-row">
              {t('Játékmód', 'Difficulty mode')}
              <select
                value={gameDifficulty}
                onChange={(event) => setGameDifficulty(Number(event.target.value))}
              >
                <option value={2}>{t('Könnyű (+2 a próbákhoz)', 'Easy (+2 to checks)')}</option>
                <option value={0}>{t('Normál', 'Normal')}</option>
                <option value={-2}>{t('Nehéz (−2 a próbákhoz)', 'Hard (−2 to checks)')}</option>
              </select>
            </label>
          )}
          <details className="hero-advanced">
            <summary>{t('Haladó beállítások', 'Advanced settings')}</summary>
            <div className="seed-row">
              <label htmlFor="seed-input">{t('Seed (opcionális):', 'Seed (optional):')}</label>
              <input
                id="seed-input"
                type="text"
                value={ui.seedInput}
                placeholder={t('Üresen véletlen', 'Leave empty for a random seed')}
                onChange={(e) => dispatch({ type: 'SET_SEED_INPUT', seed: e.target.value })}
              />
            </div>
          </details>

          <div className="topbar__actions hero-actions">
            <button
              type="button"
              className="btn btn--primary"
              disabled={!selectedHero}
              onClick={() => {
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
            >
              {selectedHero
                ? `${t('Kaland indítása', 'Start adventure')} – ${selectedHero.name}`
                : t('Kaland indítása', 'Start adventure')}
            </button>
            <button
              type="button"
              className="btn btn--secondary"
              data-android-back
              onClick={() => dispatch({ type: 'GO_MENU' })}
            >
              {t('Vissza', 'Back')}
            </button>
          </div>
        </main>
      )}

      {ui.screen === 'playing' && ui.gameState && currentHero && currentNode && (
        <>
          <header className="comic-reader-header">
            <button
              type="button"
              className="comic-icon-button"
              aria-label={t('Vissza', 'Back')}
              data-android-back
              onClick={() => {
                if (showJournal) setJournalOpen(false);
                else {
                  if (ui.gameState?.endingId) rememberRun();
                  dispatch({ type: 'GO_MENU' });
                }
              }}
            >
              <ComicIcon name="back" />
            </button>
            <span>{showJournal ? t('Napló', 'Journal') : title}</span>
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
            {!showJournal && (
              <button
                type="button"
                className="comic-icon-button comic-reader-journal"
                aria-label={t('Mentések', 'Saves')}
                onClick={openModal}
              >
                <ComicIcon name="save" />
                <small>{t('Mentések', 'Saves')}</small>
              </button>
            )}
            {!showJournal && (
              <button
                type="button"
                className="comic-icon-button comic-reader-journal"
                aria-label={t('Napló megnyitása', 'Open journal')}
                onClick={() => setJournalOpen(true)}
              >
                <ComicIcon name="book" />
                <small>{t('Napló', 'Journal')}</small>
              </button>
            )}
          </header>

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
            <main
              className={
                sidePanel && currentNode.kind === 'scene'
                  ? 'reading-column reading-column--with-side'
                  : 'reading-column'
              }
            >
              {sidePanel && currentNode.kind === 'scene' && (
                <aside
                  className="side-panel"
                  data-testid="side-panel"
                  aria-label={t('Karakter és felszerelés', 'Character and gear')}
                >
                  <CharacterSheet
                    hero={currentHero}
                    statLabels={statLabels}
                    state={ui.gameState}
                    onUseHealCard={() => dispatch({ type: 'USE_HEAL_CARD', content })}
                  />
                  <InventoryPanel itemIds={ui.gameState.items} allItems={content.items} />
                </aside>
              )}
              {recapOpen && <RunRecap state={ui.gameState} content={content} open />}
              <AdventureProgress
                state={ui.gameState}
                nodes={content.story.nodes}
                onOpenMap={() => {
                  setJournalTab('map');
                  setJournalOpen(true);
                }}
              />
              {currentNode.kind === 'scene' ? (
                <SceneView
                  node={currentNode}
                  choices={getAvailableChoices(content, ui.gameState)}
                  lockedChoices={
                    manifest?.showLockedChoices
                      ? getLockedChoices(content, ui.gameState).flatMap((choice) =>
                          choice.condition
                            ? [
                                {
                                  id: choice.id,
                                  text: choice.text,
                                  reason: describeCondition(choice.condition, {
                                    heroes: content.heroes,
                                    items: content.items,
                                    statLabels,
                                    locale,
                                  }),
                                },
                              ]
                            : [],
                        )
                      : undefined
                  }
                  onReroll={
                    rerollIndex === undefined
                      ? undefined
                      : () => dispatch({ type: 'REROLL_WITH_CARD', content, index: rerollIndex })
                  }
                  canUseCard={(choiceId) => canUseCardOnChoice(content, ui.gameState!, choiceId)}
                  cardName={currentHero.card.name}
                  checkTarget={(stat) => checkTarget(ui.gameState!, content.items, stat)}
                  statLabels={statLabels}
                  lastCheck={ui.lastCheck}
                  imageUrl={image?.url}
                  imageAlt={image?.alt}
                  imageFocus={image?.focus}
                  passage={passage}
                  extras={<SceneEvidence node={currentNode} image={image} />}
                  hud={
                    <GameHud
                      hero={currentHero}
                      state={ui.gameState}
                      statLabels={statLabels}
                      onOpen={() => {
                        setJournalTab('people');
                        setJournalOpen(true);
                      }}
                    />
                  }
                  onChoose={(choiceId, useCard) => {
                    setRecapOpen(false);
                    dispatch({ type: 'CHOOSE', content, choiceId, useCard });
                  }}
                />
              ) : (
                <EndingView
                  summary={endingSummary}
                  node={currentNode}
                  statLabels={statLabels}
                  lastCheck={ui.lastCheck}
                  imageUrl={image?.url}
                  imageAlt={image?.alt}
                  imageFocus={image?.focus}
                  onRestart={() => {
                    rememberRun();
                    dispatch({ type: 'GO_HERO_SELECT' });
                  }}
                  onReroll={
                    rerollIndex === undefined
                      ? undefined
                      : {
                          label: `${t('Kártya:', 'Card:')} ${currentHero.card.name} – ${t('újradobás', 'reroll')}`,
                          onReroll: () =>
                            dispatch({ type: 'REROLL_WITH_CARD', content, index: rerollIndex }),
                        }
                  }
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
                  onBranch={
                    branchIndex === undefined || initialRun || forking
                      ? undefined
                      : () => void handleFork(branchIndex)
                  }
                  branchMessage={forkMessage}
                  onMenu={() => {
                    rememberRun();
                    dispatch({ type: 'GO_MENU' });
                  }}
                />
              )}
            </main>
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
