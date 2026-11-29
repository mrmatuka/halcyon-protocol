import { useEffect, useMemo, useReducer, useState } from 'react';
import type { RngState } from '../engine/rng';
import { MANUAL_SLOT_IDS } from '../persistence/saveRepository';
import { forkRun, readDiscoveries, recordDiscovery } from '../platform/discoveries';
import { RunJournal, RunRecap, SceneEvidence } from './components/RunJournal';
import { canUseCardOnChoice, getAvailableChoices } from '../engine/engine';
import type { Content } from '../engine/validate';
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
import { EndingView } from './components/EndingView';
import { InventoryPanel } from './components/InventoryPanel';
import { SaveLoadModal } from './components/SaveLoadModal';
import { SceneView } from './components/SceneView';
import { createInitialUiState, gameReducer } from './gameReducer';
import { fallbackStatLabel, slotLabel } from './labels';
import { localizedLabel, type AdventureManifest } from '../platform/adventure';
import { brandName } from '../platform/brand';
import { useLanguage } from '../platform/language';

export interface AppProps {
  content: Content;
  saveRepository?: SaveRepository;
  manifest?: AdventureManifest;
  onLibrary?: () => void;
  initialSlot?: SlotId;
  initialRun?: { state: GameState; rng: RngState };
  sampleLimit?: number;
  portableHero?: Hero;
  onCreateCharacter?: () => void;
  journalOpen?: boolean;
  onJournalChange?: (open: boolean) => void;
  resolveIllustration?: (nodeId: string) => { url: string; alt: string } | undefined;
}

export function App({
  content,
  saveRepository,
  manifest,
  onLibrary,
  initialSlot,
  initialRun,
  sampleLimit,
  portableHero,
  onCreateCharacter,
  journalOpen,
  onJournalChange,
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
    ...(portableHero ? [{ hero: portableHero, custom: true }] : []),
    ...content.heroes.map((hero) => ({ hero, custom: false })),
  ];
  const [gameDifficulty, setGameDifficulty] = useState(0);
  const repo = useMemo(() => saveRepository ?? new LocalStorageSaveRepository(), [saveRepository]);
  const [ui, dispatch] = useReducer(gameReducer, initialRun, (run) => {
    const initial = createInitialUiState();
    return run ? gameReducer(initial, { type: 'LOAD_GAME', gameState: run.state, rng: run.rng }) : initial;
  });
  const [recapOpen, setRecapOpen] = useState(Boolean(initialSlot));
  const [forkMessage, setForkMessage] = useState('');
  const [forking, setForking] = useState(false);
  const [discoveries, setDiscoveries] = useState(() => manifest && !initialRun ? readDiscoveries(manifest.id) : []);
  const [modalOpen, setModalOpen] = useState(false);
  const [localJournalOpen, setLocalJournalOpen] = useState(false);
  const [journalTab, setJournalTab] = useState<'people' | 'bag' | 'book' | 'map'>('people');
  const showJournal = journalOpen ?? localJournalOpen;
  const setJournalOpen = onJournalChange ?? setLocalJournalOpen;
  const [slots, setSlots] = useState<SaveSlotSummary[]>([]);
  const bookMenuOpen = Boolean(onLibrary) && ui.screen === 'menu';
  const latestSlot = bookMenuOpen
    ? slots.filter((slot) => slot.status === 'ok')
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
    void repo.listSlots()
      .then((available) => {
        if (active) setSlots(available);
      })
      .catch(() => {
        if (active) setSlots([]);
      });
    return () => { active = false; };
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
  const sampleFinished = sampleLimit !== undefined && (ui.gameState?.timeline?.length ?? 0) >= sampleLimit;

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
      const empty = MANUAL_SLOT_IDS.find((id) => slots.some((slot) => slot.slotId === id && slot.status === 'empty'));
      if (!empty) {
        setForkMessage(t('Az új ághoz kell egy szabad kézi mentéshely.', 'A free manual save slot is needed to fork.'));
        return;
      }
      await repo.save(empty, ui.gameState, ui.rng, { nodeTitle: currentNode.title, heroName: currentHero.name });
      rememberRun();
      dispatch({ type: 'LOAD_GAME', gameState: fork.state, rng: fork.rng });
      setJournalOpen(false);
    } catch {
      setForkMessage(t('A mentés nem sikerült, a jelenlegi menet folytatható.', 'The save failed. You can continue the current run.'));
    } finally {
      setForking(false);
    }
  };

  // Store each ending once per run, including when leaving it through a menu or reload.
  useEffect(() => {
    if (!manifest || initialRun || !ui.gameState?.endingId || !currentHero) return;
    recordDiscovery(manifest.id, ui.gameState, currentHero.name);
  }, [manifest, initialRun, ui.gameState, currentHero]);

  const knownEndings = content.story.nodes.filter((node) => node.kind === 'ending' &&
    (node.id === ui.gameState?.endingId || discoveries.some((run) => run.ending === node.id)));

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
        <main className="menu-screen">
          <h1 className="menu-screen__title">{title}</h1>
          {manifest && (
            <p className="muted">
              {localizedLabel(manifest.genre, locale)} ·{' '}
              {
                {
                  easy: t('Könnyű', 'Easy'),
                  normal: t('Normál', 'Normal'),
                  hard: t('Nehéz', 'Hard'),
                }[manifest.difficulty]
              }{' '}
              · {manifest.minutes} {t('perc', 'min')}
            </p>
          )}
          {loadError && (
            <p role="alert" className="error-text">
              {t('A mentést nem sikerült betölteni.', 'The save could not be loaded.')}
            </p>
          )}
          <p className="menu-screen__subtitle">
            {manifest
              ? localizedLabel(manifest.description, locale)
              : t('Elágazó, interaktív kalandjáték.', 'An interactive branching adventure.')}
          </p>
          {knownEndings.length > 0 && (
            <details className="journey-panel">
              <summary>{t('Befejezésalbum', 'Ending album')} · {knownEndings.length} / {content.story.nodes.filter((node) => node.kind === 'ending').length}</summary>
              {knownEndings.map((node) => <details key={node.id}><summary>{node.title}</summary><p>{node.text}</p></details>)}
            </details>
          )}
          <div className="menu-screen__actions">
            {latestSlot && (
              <button type="button" className="btn btn--primary" onClick={() => void handleLoad(latestSlot)}>
                {t('Folytatás', 'Continue')}
              </button>
            )}
            {selectedHero && (
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => dispatch({ type: 'GO_HERO_SELECT' })}
              >
                {t('Új játék', 'New game')}
              </button>
            )}
            {!portableHero && onCreateCharacter && (
              <button type="button" className="btn btn--secondary" onClick={onCreateCharacter}>
                {t('Saját karakter létrehozása', 'Create your character')}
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
        </main>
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
                  {!custom && hero.description && <span>{hero.description}</span>}
                  <span className="hero-card__stats">
                    {Object.entries(hero.stats)
                      .map(
                        ([stat, value]) =>
                          `${statLabels?.[stat] ?? fallbackStatLabel(stat, locale)} ${value}`,
                      )
                      .join(' · ')}
                  </span>
                  <span className="hero-card__stats">{hero.card.description}</span>
                </button>
              );
            })}
          </div>
          {onCreateCharacter && (
            <button type="button" className="btn btn--secondary" onClick={onCreateCharacter}>
              {t('Saját karakter létrehozása', 'Create your character')}
            </button>
          )}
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

          <div className="topbar__actions">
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
              {t('Kaland indítása', 'Start adventure')}
            </button>
            <button
              type="button"
              className="btn btn--secondary"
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
              <div className="comic-journal-tabs" role="group" aria-label={t('Naplónézet', 'Journal view')}>
                {([
                  ['people', 'Társak', 'Companions'],
                  ['bag', 'Eszközök', 'Equipment'],
                  ['book', 'Jegyzetek', 'Notes'],
                  ['map', 'Térkép', 'Map'],
                ] as const).map(([tab, hu, en]) => (
                  <button key={tab} type="button" aria-pressed={journalTab === tab} onClick={() => setJournalTab(tab)}>
                    <ComicIcon name={tab} />
                    {t(hu, en)}
                  </button>
                ))}
              </div>
              {journalTab === 'people' && (
                <div className="comic-journal-people">
                  <h2>{t('Társak', 'Companions')}</h2>
                  <CharacterSheet
                    hero={currentHero}
                    statLabels={statLabels}
                    state={ui.gameState}
                    onUseHealCard={() => dispatch({ type: 'USE_HEAL_CARD', content })}
                  />
                </div>
              )}
              {(journalTab === 'people' || journalTab === 'bag') && (
                <InventoryPanel itemIds={ui.gameState.items} allItems={content.items} />
              )}
              {journalTab === 'map' && (
                <AdventureProgress state={ui.gameState} nodes={content.story.nodes} runs={discoveries} />
              )}
              <section className="comic-journal-location" aria-label={t('Kaland állapota', 'Adventure status')}>
                {image && <img src={image.url} alt="" />}
                <div>
                  <strong>{title}</strong>
                  <p>{t('Jelenlegi helyszín', 'Current location')} · {currentNode.title}</p>
                </div>
              </section>
              {journalTab === 'book' && (
                <>
                  <RunJournal key={ui.gameState.runId} state={ui.gameState} content={content} adventureId={initialRun ? undefined : manifest?.id} imageAt={resolveIllustration} onFork={initialRun || forking ? undefined : (index) => void handleFork(index)} />
                  {forkMessage && <p role="status">{forkMessage}</p>}
                  <button type="button" className="btn btn--secondary" onClick={openModal}>
                    {t('Mentés / Betöltés', 'Save / load')}
                  </button>
                </>
              )}
            </main>
          ) : (
            <main className="reading-column">
                {recapOpen && <RunRecap state={ui.gameState} content={content} open />}
                <AdventureProgress
                  state={ui.gameState}
                  nodes={content.story.nodes}
                  onOpenMap={() => {
                    setJournalTab('map');
                    setJournalOpen(true);
                  }}
                />
                {sampleFinished ? (
                  <section className="scene-card">
                    <h2>{t('A beleolvasás véget ért', 'End of the sample')}</h2>
                    <button type="button" className="btn btn--primary" onClick={onLibrary}>{t('Vissza a Kalandpolcra', 'Back to Adventure Shelf')}</button>
                  </section>
                ) : currentNode.kind === 'scene' ? (
                  <SceneView
                    node={currentNode}
                    choices={getAvailableChoices(content, ui.gameState)}
                    canUseCard={(choiceId) => canUseCardOnChoice(content, ui.gameState!, choiceId)}
                    cardName={currentHero.card.name}
                    statLabels={statLabels}
                    lastCheck={ui.lastCheck}
                    imageUrl={image?.url}
                    imageAlt={image?.alt}
                    passage={passage}
                    extras={<SceneEvidence node={currentNode} image={image} />}
                    onChoose={(choiceId, useCard) => {
                      setRecapOpen(false);
                      dispatch({ type: 'CHOOSE', content, choiceId, useCard });
                    }}
                  />
                ) : (
                  <EndingView
                    node={currentNode}
                    statLabels={statLabels}
                    lastCheck={ui.lastCheck}
                    imageUrl={image?.url}
                    imageAlt={image?.alt}
                    onRestart={() => {
                      rememberRun();
                      dispatch({ type: 'GO_HERO_SELECT' });
                    }}
                    onMenu={() => {
                      rememberRun();
                      dispatch({ type: 'GO_MENU' });
                    }}
                  />
                )}
              <button type="button" className="btn btn--secondary comic-save" onClick={openModal}>
                {t('Mentés / Betöltés', 'Save / load')}
              </button>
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
