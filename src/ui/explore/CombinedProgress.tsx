import type { Book, HostState } from '../../engine/host/host';
import { getEngine } from '../../engine/host/registry';

/** Fejezetes könyv haladása: bejárt fejezetek és a jelenlegi hely (a fejezetmotor `describe()`-ja alapján). */
export function CombinedProgress({
  book,
  host,
  locale,
}: {
  book: Book;
  host: HostState;
  locale: 'hu' | 'en';
}) {
  const hu = locale === 'hu';
  const { game } = host;
  const total = Object.keys(book.chapters).length;
  const visited = new Set([...game.book.visited, game.book.chapterId]);
  const rows = Object.entries(game.book.chapters).flatMap(([id, saved]) => {
    const chapter = book.chapters[id];
    if (!chapter) return [];
    try {
      const d = getEngine(chapter.engine).describe(chapter.def, saved.state);
      return [{ id, title: d.place ?? d.title, current: id === game.book.chapterId }];
    } catch {
      return [{ id, title: id, current: id === game.book.chapterId }];
    }
  });
  return (
    <details className="combined-progress">
      <summary>
        {hu ? 'Haladás' : 'Progress'} · {visited.size} / {total} {hu ? 'fejezet' : 'chapters'}
      </summary>
      <progress value={visited.size} max={total} aria-label={hu ? 'Fejezetek' : 'Chapters'} />
      <ul>
        {rows.map((r) => (
          <li key={r.id} aria-current={r.current ? 'true' : undefined}>
            {r.title}
            {r.current ? (hu ? ' (itt vagy)' : ' (you are here)') : ''}
          </li>
        ))}
      </ul>
    </details>
  );
}
