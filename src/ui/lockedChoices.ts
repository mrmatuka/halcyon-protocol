import type { Condition, Hero, Item } from '../engine/schema';
import { fallbackStatLabel } from './labels';

interface Context {
  heroes: Hero[];
  items: Item[];
  statLabels?: Record<string, string>;
  locale: 'hu' | 'en';
}

/** Short, spoiler-light description of what a locked choice needs. */
export function describeCondition(condition: Condition, ctx: Context): string {
  const hu = ctx.locale === 'hu';
  switch (condition.type) {
    case 'hero': {
      const name = ctx.heroes.find(({ id }) => id === condition.heroId)?.name;
      return name
        ? hu
          ? `Csak ${name} számára`
          : `Only for ${name}`
        : hu
          ? 'Egy másik hősnek'
          : 'For another hero';
    }
    case 'hasItem': {
      const name = ctx.items.find(({ id }) => id === condition.itemId)?.name;
      return name
        ? hu
          ? `Kell hozzá: ${name}`
          : `Needs: ${name}`
        : hu
          ? 'Egy tárgy kell hozzá'
          : 'An item is needed';
    }
    case 'flag':
      return condition.value === false
        ? hu
          ? 'Egy korábbi döntés elzárta'
          : 'An earlier decision closed this off'
        : hu
          ? 'Egy korábbi döntés kell hozzá'
          : 'An earlier decision is needed';
    case 'statAtLeast': {
      const label =
        ctx.statLabels?.[condition.stat] ?? fallbackStatLabel(condition.stat, ctx.locale);
      return hu ? `${label} legalább ${condition.value}` : `${label} at least ${condition.value}`;
    }
    case 'counterAtLeast':
    case 'counterBelow':
      return hu ? 'Egy korábbi felderítés kell hozzá' : 'Earlier progress is needed';
    case 'hasClue':
      return hu ? 'Egy nyom kell hozzá' : 'A clue is needed';
    case 'clockBefore':
      return hu ? 'Csak határidő előtt' : 'Only before the deadline';
    case 'all':
      return condition.conditions.map((entry) => describeCondition(entry, ctx)).join(' · ');
    case 'any':
      return (
        (hu ? 'Valamelyik: ' : 'Any of: ') +
        condition.conditions.map((entry) => describeCondition(entry, ctx)).join(' / ')
      );
    case 'not':
      return hu ? 'Egy feltétel miatt nem elérhető' : 'Unavailable because of a condition';
  }
}
