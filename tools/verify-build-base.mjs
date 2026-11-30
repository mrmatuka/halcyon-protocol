import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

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
