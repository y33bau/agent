// Browser smoke test: node e2e/smoke.mjs  (needs the `playwright` package and a Chromium build).
// Serves the files from disk through request routing, so no web server is started.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, mkdtempSync } from 'node:fs';
import { extname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { chromium } from 'playwright';

const ROOT = new URL('../', import.meta.url).pathname;
const TYPES = {
  '.js': 'text/javascript',
  '.html': 'text/html',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png'
};
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
await context.route('https://app.test/**', route => {
  const path = new URL(route.request().url()).pathname;
  const file = join(ROOT, path === '/' ? 'index.html' : path);
  if (!existsSync(file)) return route.fulfill({ status: 404, body: '' });
  route.fulfill({
    status: 200,
    contentType: TYPES[extname(file)] || 'application/octet-stream',
    body: readFileSync(file)
  });
});
await context.route(/open-meteo/, route => route.abort());
// A spare tab keeps the headless browser alive while the main tab is replaced.
await context.newPage();
let page = await context.newPage();
browser.on('disconnected', () => step !== 'done' && console.error('browser disconnected at step: ' + step));
let step = 'start';
const errors = [];
const watch = target => {
  target.on('pageerror', error => errors.push(error.message));
  target.on('crash', () => errors.push('page crashed'));
  target.on(
    'console',
    message =>
      message.type() === 'error' && !/Failed to load resource/.test(message.text()) && errors.push(message.text())
  );
};
watch(page);
// Stand-in for the folder picker: a directory in the browser's private file system.
await context.addInitScript(() => {
  window.showDirectoryPicker = async () => {
    const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('backups', { create: true });
    for await (const name of dir.keys()) await dir.removeEntry(name);
    return dir;
  };
});
const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('agent_empire_v2')));
const backupFiles = () =>
  page.evaluate(async () => {
    const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('backups'),
      out = [];
    for await (const [name, handle] of dir.entries()) out.push([name, (await handle.getFile()).text()]);
    return Promise.all(out.map(async ([name, text]) => [name, await text]));
  });
const settings = async () => {
  await page.click('.sidebar [data-action=settings]');
  await page.waitForTimeout(200);
};

await page.goto('https://app.test/');
await page.waitForSelector('#nav button');
assert.equal((await page.locator('#nav button').allInnerTexts()).join(','), 'Dziś,Klienci,Oferty,Kalendarz,Więcej');

// New client -> call -> saved in history.
await page.click('[data-action=lead-add]');
await page.fill('input[name=name]', 'Anna Zażółć');
await page.fill('input[name=phone]', '600100200');
await page.click('#lead-form [type=submit]');
await page.waitForTimeout(300);
assert.equal((await stored()).leads.length, 1);
await page.keyboard.press('Escape');
await page.click('[data-action=log-call]');
assert.equal(await page.locator('#modal').evaluate(dialog => dialog.open), true);
await page.keyboard.press('Escape');

// Every main view renders.
for (const tab of ['pipeline', 'offers', 'calendar', 'more', 'today']) {
  await page.click(`[data-tab=${tab}]`);
  assert.ok((await page.locator('#main h1').first().innerText()).length > 0, tab);
}
// Raporty, Szablony and Portale live under „Więcej”.
await page.click('#nav [data-tab=more]');
for (const tab of ['reports', 'templates', 'portals']) {
  await page.click(`#main [data-tab=${tab}]`);
  assert.ok((await page.locator('#main h1').first().innerText()).length > 0, tab);
  await page.click('#nav [data-tab=more]');
}
await page.click('#nav [data-tab=today]');

// Automatic backup, then password protection.
step = 'backup';
await settings();
await page.click('[data-backup=choose]');
await page.waitForTimeout(800);
let files = await backupFiles();
assert.equal(files.length, 1);
assert.match(files[0][0], /^atria-crm-auto-\d{4}-\d{2}-\d{2}\.json$/);
assert.ok(files[0][1].includes('Anna Zażółć'));
await page.click('[data-backup=password]');
await page.fill('#backup-dialog input[name=password]', 'tajne-haslo-1');
await page.fill('#backup-dialog input[name=again]', 'tajne-haslo-1');
await page.click('#backup-dialog [type=submit]');
await page.waitForTimeout(1200);
files = await backupFiles();
assert.ok(files[0][1].includes('atria-crm-encrypted') && !files[0][1].includes('Zażółć'));

step = 'export';
// Encrypted export, wipe, import with a wrong and then the right password.
const download = page.waitForEvent('download');
await page.click('[data-backup=export-encrypted]');
await page.fill('#backup-dialog input[name=password]', 'inne-haslo-22');
await page.fill('#backup-dialog input[name=again]', 'inne-haslo-22');
await page.click('#backup-dialog [type=submit]');
const file = join(mkdtempSync(join(tmpdir(), 'atria-')), 'kopia.json');
await (await download).saveAs(file);
await page.evaluate(() => {
  const state = JSON.parse(localStorage.getItem('agent_empire_v2'));
  state.leads = [];
  localStorage.setItem('agent_empire_v2', JSON.stringify(state));
});
// Forget the stand-in folder: persisting a private-file-system handle across page loads is not what this test is about.
await page.click('[data-backup=stop]');
await page.waitForTimeout(300);
step = 'fresh tab';
// A second tab instead of reload or close: tearing down a page mid-backup crashed headless Chromium in CI.
await page.waitForTimeout(1500);
page = await context.newPage();
watch(page);
await page.goto('https://app.test/');
await page.waitForSelector('#nav button');
await settings();
step = 'import';
await page.setInputFiles('#import-file', file);
await page.fill('#import-password-form input', 'zle-haslo-xx');
await page.click('#import-password-form [type=submit]');
await page.waitForSelector('#import-password-error:not([hidden])');
await page.fill('#import-password-form input', 'inne-haslo-22');
await page.click('#import-password-form [type=submit]');
await page.waitForSelector('[data-action=import-confirm]');
await page.click('[data-action=import-confirm]');
await page.waitForTimeout(400);
assert.deepEqual(
  (await stored()).leads.map(lead => lead.name),
  ['Anna Zażółć']
);

assert.deepEqual(errors, []);
step = 'done';
await browser.close();
console.log('e2e: ok');
