import type { AnyChapterEngine } from './types';

/** Statikus motor-nyilvántartás (nincs dinamikus betöltés). */
const engines = new Map<string, AnyChapterEngine>();

export function registerEngine(engine: AnyChapterEngine): void {
  if (engines.has(engine.id)) throw new Error(`A(z) „${engine.id}" motor már regisztrálva van.`);
  engines.set(engine.id, engine);
}

export function getEngine(id: string): AnyChapterEngine {
  const engine = engines.get(id);
  if (!engine) throw new Error(`Ismeretlen fejezetmotor: „${id}".`);
  return engine;
}

export function hasEngine(id: string): boolean {
  return engines.has(id);
}

/** Csak teszteléshez: kiüríti a nyilvántartást. */
export function resetEnginesForTest(): void {
  engines.clear();
}
