import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';

const [expectedBase] = process.argv.slice(2);
assert.match(expectedBase, /^\/(?:[^/]+\/)?$/);
const html = await readFile('dist/index.html', 'utf8');
const assets = JSON.parse(await readFile('dist/asset-manifest.json', 'utf8'));
const entry = assets['index.html'];

for (const path of ['manifest.webmanifest', 'icons/icon-192.png', entry.file, ...entry.css]) {
  assert.ok(html.includes('"' + expectedBase + path), 'Missing URL: ' + expectedBase + path);
  await readFile('dist/' + path);
}
for (const name of ['manifest.webmanifest', 'manifest.en.webmanifest']) {
  const manifest = JSON.parse(await readFile('dist/' + name, 'utf8'));
  const base = new URL(expectedBase, 'https://example.test');
  assert.equal(new URL(manifest.start_url, base).href, base.href);
  assert.equal(new URL(manifest.scope, base).href, base.href);
}
await readFile('dist/offline-worker.js');
// Size guard: lazy screens keep the entry bundle small (was 161 KB gzip before code splitting).
const entryGzip = gzipSync(await readFile('dist/' + entry.file)).length;
assert.ok(
  entryGzip < 130 * 1024,
  'Entry bundle too large: ' + Math.round(entryGzip / 1024) + ' KB gzip',
);
