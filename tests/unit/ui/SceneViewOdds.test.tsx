import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SceneView } from '../../../src/ui/components/SceneView';
import { Language } from '../../../src/platform/language';
import type { Choice, StoryNode } from '../../../src/engine/schema';

const node = { id: 'n1', kind: 'scene', title: 'Zárlat', text: 'Szikrázik a pult.' } as Extract<
  StoryNode,
  { kind: 'scene' }
>;
const choices: Choice[] = [
  { id: 'menj', text: 'Menj tovább', target: 'n2' },
  {
    id: 'kapcsolj',
    text: 'Kapcsold le a főkapcsolót',
    check: { stat: 'reflex' },
    success: { target: 'n3' },
    failure: { target: 'n4' },
  },
];

function renderScene(locale: 'hu' | 'en', target: number | undefined) {
  return render(
    <Language.Provider value={locale}>
      <SceneView
        node={node}
        choices={choices}
        canUseCard={() => false}
        lastCheck={null}
        checkTarget={target === undefined ? undefined : () => target}
        onChoose={() => undefined}
      />
    </Language.Provider>,
  );
}

describe('U10 – próbacímke a választásokon', () => {
  it('csak a próbás választás alatt jelenik meg, célszámmal és esélyel', () => {
    renderScene('hu', 9);
    const labels = screen.getAllByTestId('choice-odds');
    expect(labels).toHaveLength(1);
    expect(labels[0].textContent).toContain('2d6 ≤ 9');
    expect(labels[0].textContent).toContain('kb. 83% esély');
  });

  it('angolul is helyes', () => {
    renderScene('en', 7);
    expect(screen.getByTestId('choice-odds').textContent).toContain('about 58% chance');
  });

  it('célszám nélkül nincs címke', () => {
    renderScene('hu', undefined);
    expect(screen.queryByTestId('choice-odds')).toBeNull();
  });
});
