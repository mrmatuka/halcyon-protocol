import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseAdventure } from '../src/platform/adventure';
import {
  checkBook,
  deductionReport,
  isCombinedBook,
  readAnswers,
  readBookFiles,
  readWalkthrough,
} from './lib/bookTools';

const directories = process.argv.slice(2);
if (!directories.length) {
  console.error('Usage: npm run validate:adventure -- adventures/<id>');
  process.exit(1);
}

function readJson(directory: string, name: string, optional = false): unknown {
  try {
    return JSON.parse(readFileSync(join(directory, name + '.json'), 'utf8').replace(/^\uFEFF/, ''));
  } catch (error) {
    if (optional && (error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
}

for (const directory of directories) {
  if (isCombinedBook(directory)) {
    try {
      const report = checkBook(
        readBookFiles(directory),
        readAnswers(directory),
        readWalkthrough(directory),
      );
      console.log(
        `Fejezetes könyv ${directory}: ${report.solver?.status ?? 'nem futott a megoldó'}` +
          (report.solver
            ? `, ${report.solver.states} állapot, tanúút ${report.solver.witness.length} lépés`
            : ''),
      );
      for (const line of deductionReport(report.loaded)) console.log(line);
      if (report.walkthrough)
        console.log(
          `Végigjátszás: ${report.walkthrough.ending ?? 'nem ért véget'} (várt: ${report.walkthrough.expected})`,
        );
      if (report.unreachedEndings.length)
        console.warn(`Nem elért befejezések: ${report.unreachedEndings.join(', ')}`);
      for (const problem of report.problems) console.error(problem);
      if (report.problems.length) process.exitCode = 1;
    } catch (error) {
      console.error(error instanceof Error ? error.message : error);
      process.exitCode = 1;
    }
    continue;
  }
  try {
    const directoryImages = readdirSync(join(directory), { withFileTypes: true }).some(
      (entry) => entry.isDirectory() && entry.name === 'images',
    )
      ? readdirSync(join(directory, 'images'), { withFileTypes: true })
      : [];
    const images = Object.fromEntries(
      directoryImages
        .filter((entry) => entry.isFile())
        .map(({ name }) => [`images/${name}`, join(directory, 'images', name)]),
    );
    const adventure = parseAdventure(
      {
        manifest: readJson(directory, 'manifest'),
        heroes: readJson(directory, 'heroes'),
        items: readJson(directory, 'items'),
        nodes: readJson(directory, 'nodes'),
        illustrations: readJson(directory, 'illustrations', true),
        translations: readJson(directory, 'translations', true),
      },
      images,
    );
    console.log(`OK: ${adventure.manifest.id}, ${adventure.content.story.nodes.length} nodes.`);
    const missing = adventure.content.story.nodes
      .flatMap((node) => [
        `node.${node.id}.title`,
        `node.${node.id}.text`,
        ...(node.kind === 'scene' ? node.choices.map(({ id }) => `choice.${id}`) : []),
      ])
      .filter((key) => !Object.hasOwn(adventure.translations, key));
    if (missing.length)
      console.warn(
        `${adventure.manifest.id}: ${missing.length} missing secondary-language entries (${missing.join(', ')}).`,
      );
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
