import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import * as C from '../core.js';
import { crmData } from '../crm-core.js';
import { clientSections, offersView } from '../crm-ui.js';
import { createCrmActions } from '../crm-actions.js';
import { decryptBackup, isEncryptedBackup } from '../backup-core.js';
import * as OUI from '../office-ui.js';
import { createOfficeActions } from '../office-actions.js';
const source = readFileSync(new URL('../app.js', import.meta.url), 'utf8').replace(/^import[^;]*;$/gm, '');
function boot(initial = {}) {
  const items = new Map(Object.entries(initial)),
    nodes = new Map();
  const node = () => ({
    innerHTML: '',
    textContent: '',
    hidden: false,
    open: false,
    dataset: {},
    classList: { toggle() {}, add() {}, remove() {} },
    addEventListener() {},
    querySelector() {
      return null;
    },
    showModal() {
      this.open = true;
    },
    close() {
      this.open = false;
    },
    focus() {}
  });
  const document = {
    querySelector: s => {
      if (!nodes.has(s)) nodes.set(s, node());
      return nodes.get(s);
    },
    querySelectorAll: () => [],
    addEventListener() {},
    body: node(),
    activeElement: null,
    title: ''
  };
  const localStorage = { getItem: k => items.get(k) ?? null, setItem: (k, v) => items.set(k, v) };
  const context = vm.createContext({
    C,
    crmData,
    clientSections,
    offersView,
    createCrmActions,
    decryptBackup,
    isEncryptedBackup,
    ...OUI,
    createOfficeActions,
    document,
    localStorage,
    navigator: { onLine: true },
    location: { protocol: 'https:' },
    window: { addEventListener() {} },
    setInterval() {},
    setTimeout() {},
    clearTimeout() {},
    matchMedia: () => ({ matches: false })
  });
  vm.runInContext(
    source +
      '\n;globalThis.api={getState:()=>state,todayView,pipelineView,moreView,officeCalendarView,officeReportsView,officeTemplatesView,leadForm,logForm,settings};',
    context
  );
  return { api: context.api, nodes, items };
}
test('fresh startup renders useful zero-state and saves a valid state', () => {
  const { nodes, items } = boot();
  assert.match(nodes.get('#main').innerHTML, /dashboard-weather/);
  assert.doesNotMatch(nodes.get('#nav').innerHTML, /Teren|Misje|Imperium|Nagrody/);
  C.validate(JSON.parse(items.get('agent_empire_v2')));
});
test('every view renders with real activities', () => {
  const s = C.fresh(),
    l = C.makeLead({ name: 'Kontakt testowy' });
  s.leads.push(l);
  C.logActivity(s, { type: 'call', leadId: l.id, outcome: 'reached' });
  const { api } = boot({ agent_empire_v2: JSON.stringify(s) });
  for (const name of [
    'todayView',
    'pipelineView',
    'moreView',
    'officeCalendarView',
    'officeReportsView',
    'officeTemplatesView'
  ])
    assert.ok(api[name]().length > 100, name);
});
test('contact names and notes are escaped in pipeline and forms', () => {
  const s = C.fresh(),
    title = '<img src=x onerror=alert(1)>',
    l = C.makeLead({ name: title, notes: title });
  s.leads.push(l);
  const { api, nodes } = boot({ agent_empire_v2: JSON.stringify(s) });
  assert.equal(api.pipelineView().includes(title), false);
  api.leadForm(l.id);
  assert.ok(nodes.get('#modal-content').innerHTML.includes('&lt;img'));
});
test('corrupt stored data remains untouched', () => {
  const { items, nodes } = boot({ agent_empire_v2: 'BROKEN' });
  assert.equal(items.get('agent_empire_v2'), 'BROKEN');
  assert.match(nodes.get('#main').innerHTML, /Oryginalny zapis/);
});
test('settings offer no game options', () => {
  const { api, nodes } = boot();
  api.settings();
  const html = nodes.get('#modal-content').innerHTML;
  assert.match(html, /monthlyGoal/);
  assert.doesNotMatch(html, /XP|żeton|Tryb gry|Dzienny kontrakt|name="game"/);
});
test('data saved by the game version loads without its game fields', () => {
  const s = C.fresh(),
    l = C.makeLead({ name: 'Kontakt testowy' });
  s.leads.push(l);
  C.logActivity(s, { type: 'sale', leadId: l.id, commission: 1000 });
  Object.assign(s, {
    tasks: [],
    claims: [],
    purchases: [],
    rewards: [],
    upgrades: [],
    buildings: {},
    legacy: { xp: 1, coins: 2 }
  });
  Object.assign(s.settings, { calls: 5, game: true });
  const { api, items } = boot({ agent_empire_v2: JSON.stringify(s) });
  const saved = JSON.parse(items.get('agent_empire_v2'));
  assert.equal(saved.leads.length, 1);
  for (const key of ['tasks', 'claims', 'purchases', 'rewards', 'upgrades', 'buildings', 'legacy'])
    assert.equal(key in saved, false, key);
  assert.equal('game' in saved.settings, false);
  assert.equal(C.totals(api.getState(), C.dayKey()).commissionGrosz, 100000);
});
test('active acquisition timer appears after reopening', () => {
  const s = C.fresh();
  C.startFocus(s, 15);
  const { nodes } = boot({ agent_empire_v2: JSON.stringify(s) });
  assert.equal(nodes.get('#focus-bar').hidden, false);
  assert.match(nodes.get('#focus-bar').innerHTML, /Blok akwizycji/);
});
