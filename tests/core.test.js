import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../core.js';
const NOW = new Date('2026-11-17T12:00:00').getTime(),
  DAY = '2026-11-17';
function fixture() {
  const s = C.fresh(NOW),
    l = C.makeLead({ name: 'Kontakt testowy' }, NOW);
  s.leads.push(l);
  return { s, l };
}
test('fresh state is valid and has no invented commission', () => {
  const s = C.fresh(NOW);
  assert.equal(C.totals(s, DAY).commissionGrosz, 0);
  C.validate(s);
});
test('fresh state carries no game fields', () => {
  const s = C.fresh(NOW);
  for (const key of ['tasks', 'claims', 'purchases', 'rewards', 'upgrades', 'buildings', 'legacy'])
    assert.equal(key in s, false, key);
});
test('only reached calls count as conversations and move a new contact forward', () => {
  const { s, l } = fixture();
  C.logActivity(s, { type: 'call', leadId: l.id, outcome: 'noanswer' }, NOW);
  C.logActivity(s, { type: 'call', leadId: l.id, outcome: 'reached' }, NOW);
  assert.equal(C.totals(s, DAY).calls, 2);
  assert.equal(C.totals(s, DAY).conversations, 1);
  assert.equal(l.stage, 'contacted');
  C.validate(s);
});
test('idempotency token prevents a duplicate form submission', () => {
  const { s, l } = fixture();
  C.logActivity(s, { id: 'same', type: 'call', leadId: l.id }, NOW);
  assert.equal(C.logActivity(s, { id: 'same', type: 'call', leadId: l.id }, NOW), null);
  assert.equal(s.activities.length, 1);
});
test('activity requires a lead or description and rejects future dates', () => {
  const s = C.fresh(NOW);
  assert.throws(() => C.logActivity(s, { type: 'call' }, NOW));
  assert.throws(() => C.logActivity(s, { type: 'call', note: 'Test', day: '2026-11-18' }, NOW));
});
test('sale records the exact commission and closes the case', () => {
  const { s, l } = fixture();
  C.logActivity(s, { type: 'sale', leadId: l.id, commission: '8500.25' }, NOW);
  assert.equal(C.totals(s, DAY).commissionGrosz, 850025);
  assert.equal(l.stage, 'won');
  C.validate(s);
});
test('sale requires lead and sane amount, and cannot be recorded twice', () => {
  const { s, l } = fixture();
  assert.throws(() => C.logActivity(s, { type: 'sale', note: 'Test', commission: 100 }, NOW));
  assert.throws(() => C.logActivity(s, { type: 'sale', leadId: l.id, commission: -1 }, NOW));
  assert.throws(() => C.logActivity(s, { type: 'sale', leadId: l.id, commission: 1.001 }, NOW));
  C.logActivity(s, { type: 'sale', leadId: l.id, commission: 0 }, NOW);
  assert.throws(() => C.logActivity(s, { type: 'sale', leadId: l.id, commission: 100 }, NOW));
});
test('changing a pipeline stage by hand does not create a sale', () => {
  const { s, l } = fixture();
  l.stage = 'won';
  assert.equal(C.totals(s, DAY).sales, 0);
});
test('undoing a sale removes its commission from totals but keeps the stage', () => {
  const { s, l } = fixture();
  const a = C.logActivity(s, { type: 'sale', leadId: l.id, commission: 1500 }, NOW);
  C.undoActivity(s, a.id);
  assert.equal(C.totals(s, DAY).commissionGrosz, 0);
  assert.equal(l.stage, 'won');
  assert.throws(() => C.undoActivity(s, a.id));
  C.validate(s);
});
test('due list excludes archived and closed contacts', () => {
  const { s, l } = fixture();
  l.nextDate = '2026-11-16';
  assert.equal(C.dueLeads(s, DAY).length, 1);
  l.stage = 'won';
  assert.equal(C.dueLeads(s, DAY).length, 0);
  l.stage = 'new';
  l.archived = true;
  assert.equal(C.dueLeads(s, DAY).length, 0);
});
test('timer pauses, resumes and survives serialization', () => {
  const s = C.fresh(NOW);
  C.startFocus(s, 5, NOW);
  C.pauseFocus(s, NOW + 60000);
  assert.equal(C.remaining(s.focus, NOW + 999999), 240000);
  C.pauseFocus(s, NOW + 1000000);
  const copy = C.validate(JSON.parse(JSON.stringify(s)));
  assert.equal(C.remaining(copy.focus, NOW + 1060000), 180000);
  assert.equal(C.remaining(copy.focus, NOW + 1300000), 0);
  assert.throws(() => C.startFocus(s, 5, NOW));
});
test('validation rejects duplicate records, invalid dates and bad settings', () => {
  const { s, l } = fixture();
  s.leads.push({ ...l });
  assert.throws(() => C.validate(s));
  s.leads.pop();
  l.nextDate = '2026-99-01';
  assert.throws(() => C.validate(s));
  l.nextDate = DAY;
  s.settings.monthlyGoal = 0;
  assert.throws(() => C.validate(s));
});
test('data saved before the game layer was removed loads and keeps real records', () => {
  const { s, l } = fixture();
  const a = C.logActivity(s, { type: 'sale', leadId: l.id, commission: 1500 }, NOW);
  // Shape of a backup or sync snapshot written by version 2.x.
  Object.assign(s, {
    tasks: [
      { id: 't', title: 'Misja', date: DAY, repeat: 'none', tier: 'small', steps: [], records: [], archived: false }
    ],
    claims: [],
    purchases: [],
    rewards: [{ id: 'r', title: 'Nagroda', cost: 100, archived: false }],
    upgrades: [],
    buildings: { office: 0, studio: 0, network: 0 },
    legacy: { xp: 40, coins: 1450 }
  });
  Object.assign(s.settings, {
    calls: 5,
    conversations: 3,
    meetings: 1,
    bold: true,
    sound: false,
    motion: true,
    game: true
  });
  Object.assign(a, { xp: 250 });
  const loaded = C.normalize(C.validate(JSON.parse(JSON.stringify(s))));
  for (const key of ['tasks', 'claims', 'purchases', 'rewards', 'upgrades', 'buildings', 'legacy'])
    assert.equal(key in loaded, false, key);
  assert.equal('game' in loaded.settings, false);
  assert.equal(loaded.leads.length, 1);
  assert.equal(C.totals(loaded, DAY).commissionGrosz, 150000);
  C.validate(loaded);
});
