import type { Choice } from '../engine/schema';

export function choiceTargets(choice: Choice) {
  return 'target' in choice ? [choice.target] : [choice.success.target, choice.failure.target];
}

export function choiceEffects(choice: Choice) {
  return 'target' in choice
    ? (choice.effects ?? [])
    : [...(choice.success.effects ?? []), ...(choice.failure.effects ?? [])];
}
