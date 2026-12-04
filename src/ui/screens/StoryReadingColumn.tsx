import type { ReactNode } from 'react';
import type { CheckResult } from '../../engine/core/checks';
import { checkTarget } from '../../engine/core/checks';
import {
  canUseCardOnChoice,
  getAvailableChoices,
  getLockedChoices,
} from '../../engine/story/engine';
import type { GameState, Hero, StoryNode } from '../../engine/schema';
import { useLanguage } from '../../platform/language';
import { CharacterSheet } from '../components/CharacterSheet';
import { AdventureProgress } from '../components/AdventureProgress';
import { EndingView } from '../components/EndingView';
import { GameHud } from '../components/GameHud';
import { InventoryPanel } from '../components/InventoryPanel';
import { RunRecap, SceneEvidence } from '../components/RunJournal';
import { SceneView } from '../components/SceneView';
import { describeCondition } from '../lockedChoices';

type Content = Parameters<typeof getAvailableChoices>[0];
type EndingSummaryProps = React.ComponentProps<typeof EndingView>['summary'];

export interface StoryReadingColumnProps {
  content: Content;
  gameState: GameState;
  currentNode: StoryNode;
  currentHero: Hero;
  statLabels?: Record<string, string>;
  showLockedChoices?: boolean;
  sidePanel: boolean;
  recapOpen: boolean;
  image?: { url: string; alt: string; focus?: string };
  passage?: string;
  endingSummary?: EndingSummaryProps;
  lastCheck: CheckResult | null;
  rerollIndex?: number;
  branchIndex?: number;
  /** Elágazás engedélyezett (nem importált futás, nincs folyamatban). */
  canBranch: boolean;
  forkMessage: string;
  onUseHealCard: () => void;
  onOpenMap: () => void;
  onOpenJournal: () => void;
  onChoose: (choiceId: string, useCard: boolean) => void;
  onReroll: (index: number) => void;
  onRestart: () => void;
  onRestartSameHero: () => void;
  onBranch: (index: number) => void;
  onMenu: () => void;
}

/** A játék közbeni olvasóoszlop: jelenet vagy befejezés, oldalsáv, haladás. Tiszta megjelenítés, az állapot az `App`-nál marad. */
export function StoryReadingColumn({
  content,
  gameState,
  currentNode,
  currentHero,
  statLabels,
  showLockedChoices,
  sidePanel,
  recapOpen,
  image,
  passage,
  endingSummary,
  lastCheck,
  rerollIndex,
  branchIndex,
  canBranch,
  forkMessage,
  onUseHealCard,
  onOpenMap,
  onOpenJournal,
  onChoose,
  onReroll,
  onRestart,
  onRestartSameHero,
  onBranch,
  onMenu,
}: StoryReadingColumnProps): ReactNode {
  const { t, locale } = useLanguage();
  return (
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
            state={gameState}
            onUseHealCard={onUseHealCard}
          />
          <InventoryPanel itemIds={gameState.items} allItems={content.items} />
        </aside>
      )}
      {recapOpen && <RunRecap state={gameState} content={content} open />}
      <AdventureProgress state={gameState} nodes={content.story.nodes} onOpenMap={onOpenMap} />
      {currentNode.kind === 'scene' ? (
        <SceneView
          node={currentNode}
          choices={getAvailableChoices(content, gameState)}
          lockedChoices={
            showLockedChoices
              ? getLockedChoices(content, gameState).flatMap((choice) =>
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
          onReroll={rerollIndex === undefined ? undefined : () => onReroll(rerollIndex)}
          canUseCard={(choiceId) => canUseCardOnChoice(content, gameState, choiceId)}
          cardName={currentHero.card.name}
          checkTarget={(stat) => checkTarget(gameState, content.items, stat)}
          statLabels={statLabels}
          lastCheck={lastCheck}
          imageUrl={image?.url}
          imageAlt={image?.alt}
          imageFocus={image?.focus}
          passage={passage}
          extras={<SceneEvidence node={currentNode} image={image} />}
          hud={
            <GameHud
              hero={currentHero}
              state={gameState}
              statLabels={statLabels}
              onOpen={onOpenJournal}
            />
          }
          onChoose={onChoose}
        />
      ) : (
        <EndingView
          summary={endingSummary}
          node={currentNode}
          statLabels={statLabels}
          lastCheck={lastCheck}
          imageUrl={image?.url}
          imageAlt={image?.alt}
          imageFocus={image?.focus}
          onRestart={onRestart}
          onReroll={
            rerollIndex === undefined
              ? undefined
              : {
                  label: `${t('Kártya:', 'Card:')} ${currentHero.card.name} – ${t('újradobás', 'reroll')}`,
                  onReroll: () => onReroll(rerollIndex),
                }
          }
          onRestartSameHero={onRestartSameHero}
          onBranch={
            branchIndex === undefined || !canBranch ? undefined : () => onBranch(branchIndex)
          }
          branchMessage={forkMessage}
          onMenu={onMenu}
        />
      )}
    </main>
  );
}
