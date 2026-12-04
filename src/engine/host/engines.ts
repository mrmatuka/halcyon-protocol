import { deductionEngine } from '../deduction/engine';
import { explorationEngine } from '../explore/engine';
import { storyEngine } from '../story/chapterEngine';
import { townEngine } from '../town/engine';
import { hasEngine, registerEngine } from './registry';

/** A beépített motorok statikus regisztrációja (idempotens). */
export function registerBuiltinEngines(): void {
  if (!hasEngine(storyEngine.id)) registerEngine(storyEngine);
  if (!hasEngine(explorationEngine.id)) registerEngine(explorationEngine);
  if (!hasEngine(deductionEngine.id)) registerEngine(deductionEngine);
  if (!hasEngine(townEngine.id)) registerEngine(townEngine);
}
