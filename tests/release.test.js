import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const version = JSON.parse(read('package.json')).version;
test('package, service worker cache and update notice share one version', () => {
  assert.equal(read('sw.js').match(/const CACHE = 'atria-crm-v([^']+)'/)?.[1], version);
  assert.equal(read('updates.js').match(/const VERSION = '([^']+)'/)?.[1], version);
});
test('every file the app loads is precached by the service worker', () => {
  const core = read('sw.js').match(/const CORE = \[([\s\S]*?)\]/)[1];
  const cached = new Set([...core.matchAll(/'\.\/([^']*)'/g)].map(m => m[1]));
  const html = read('index.html');
  for (const [, src] of html.matchAll(/(?:src|href)="\.\/([^"]+)"/g))
    if (/\.(js|css)$/.test(src)) assert.ok(cached.has(src), src + ' missing from CORE');
  // Modules imported by those scripts must be available offline too.
  for (const file of readdirSync(new URL('../', import.meta.url)).filter(f => f.endsWith('.js') && f !== 'sw.js'))
    for (const [, dep] of read(file).matchAll(/from '\.\/([^']+)'/g))
      assert.ok(cached.has(dep), dep + ' (from ' + file + ')');
});
test('removed game layer is not referenced by the app shell', () => {
  for (const name of ['index.html', 'sw.js', 'app.js'])
    assert.doesNotMatch(
      read(name),
      /companion|app-bridge|GAME_TABS|C\.(balance|claim|redeem|upgrade|completeTask)/,
      name
    );
});
