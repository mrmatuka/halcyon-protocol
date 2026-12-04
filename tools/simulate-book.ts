import { checkBook, readAnswers, readBookFiles, simulateBook } from './lib/bookTools';

const dir = process.argv[2];
if (!dir) {
  console.error('Használat: npm run simulate:book -- <könyvtár> [futások száma]');
  process.exit(1);
}
const runs = Number(process.argv[3] ?? 200);
const answers = readAnswers(dir);
const { loaded, problems } = checkBook(readBookFiles(dir), answers);
if (loaded.errors.length) {
  for (const p of problems) console.error(p);
  process.exit(1);
}
const report = simulateBook(loaded, answers, runs);
console.log(`=== Szimuláció (${report.runs} futás, véletlen bot) ===`);
console.log(`Holtpontok: ${report.deadlocks} | Átlagos hossz: ${report.averageSteps} lépés`);
for (const [id, n] of Object.entries(report.endings).sort((a, b) => b[1] - a[1]))
  console.log(`  - ${id}: ${n} (${((n / report.runs) * 100).toFixed(1)}%)`);
