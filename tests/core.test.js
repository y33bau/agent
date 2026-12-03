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
test('fresh state has no invented commission or coins', () => {
  const s = C.fresh(NOW);
  assert.deepEqual(C.balance(s), { xp: 0, coins: 0, influence: 0 });
  assert.equal(C.totals(s, DAY).commissionGrosz, 0);
  C.validate(s);
});
test('call attempt is rewarded and only reached calls count as conversations', () => {
  const { s, l } = fixture();
  C.logActivity(s, { type: 'call', leadId: l.id, outcome: 'noanswer' }, NOW);
  C.logActivity(s, { type: 'call', leadId: l.id, outcome: 'reached' }, NOW);
  assert.equal(C.totals(s, DAY).calls, 2);
  assert.equal(C.totals(s, DAY).conversations, 1);
  assert.equal(l.stage, 'contacted');
  assert.deepEqual(C.balance(s), { xp: 30, coins: 20, influence: 2 });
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
test('game currency and real commission are completely separate', () => {
  const { s, l } = fixture();
  C.logActivity(s, { type: 'sale', leadId: l.id, commission: '8500.25' }, NOW);
  assert.equal(C.totals(s, DAY).commissionGrosz, 850025);
  assert.equal(C.balance(s).coins, 180);
  assert.equal(l.stage, 'won');
  C.validate(s);
});
test('sale requires lead and sane amount, and cannot be awarded twice', () => {
  const { s, l } = fixture();
  assert.throws(() => C.logActivity(s, { type: 'sale', note: 'Test', commission: 100 }, NOW));
  assert.throws(() => C.logActivity(s, { type: 'sale', leadId: l.id, commission: -1 }, NOW));
  assert.throws(() => C.logActivity(s, { type: 'sale', leadId: l.id, commission: 1.001 }, NOW));
  C.logActivity(s, { type: 'sale', leadId: l.id, commission: 0 }, NOW);
  assert.throws(() => C.logActivity(s, { type: 'sale', leadId: l.id, commission: 100 }, NOW));
});
test('changing a pipeline stage earns neither commission nor XP', () => {
  const { s, l } = fixture();
  l.stage = 'won';
  assert.deepEqual(C.balance(s), { xp: 0, coins: 0, influence: 0 });
  assert.equal(C.totals(s, DAY).sales, 0);
});
test('daily bonus is claimed once per goal per day', () => {
  const { s, l } = fixture();
  s.settings.calls = 1;
  C.logActivity(s, { type: 'call', leadId: l.id, outcome: 'reached' }, NOW);
  C.claim(s, 'calls', DAY, NOW);
  assert.throws(() => C.claim(s, 'calls', DAY, NOW));
  assert.equal(C.balance(s).coins, 35);
  C.validate(s);
});
test('bonus cannot be claimed before the goal', () => {
  assert.throws(() => C.claim(C.fresh(NOW), 'calls', DAY, NOW));
});
test('changing goals does not allow claiming an already claimed bonus', () => {
  const { s, l } = fixture();
  s.settings.calls = 1;
  C.logActivity(s, { type: 'call', leadId: l.id }, NOW);
  C.claim(s, 'calls', DAY, NOW);
  s.settings.calls = 2;
  C.logActivity(s, { type: 'call', leadId: l.id }, NOW);
  assert.throws(() => C.claim(s, 'calls', DAY, NOW));
});
test('an activity supporting a claimed bonus cannot be removed below snapshot goal', () => {
  const { s, l } = fixture();
  s.settings.calls = 1;
  const a = C.logActivity(s, { type: 'call', leadId: l.id }, NOW);
  C.claim(s, 'calls', DAY, NOW);
  s.settings.calls = 10;
  assert.throws(() => C.undoActivity(s, a.id));
  assert.equal(a.voided, false);
});
test('undoing a sale reverses actual revenue and rewards', () => {
  const { s, l } = fixture();
  const a = C.logActivity(s, { type: 'sale', leadId: l.id, commission: 1500 }, NOW);
  C.undoActivity(s, a.id);
  assert.equal(C.totals(s, DAY).commissionGrosz, 0);
  assert.deepEqual(C.balance(s), { xp: 0, coins: 0, influence: 0 });
  assert.equal(l.stage, 'won');
  C.validate(s);
});
test('spent currency prevents undo from producing negative balance', () => {
  const { s, l } = fixture();
  const a = C.logActivity(s, { type: 'sale', leadId: l.id, commission: 1000 }, NOW);
  C.redeem(s, 'nightbrand', NOW);
  assert.throws(() => C.undoActivity(s, a.id));
  assert.equal(a.voided, false);
});
test('step splitting preserves exact total reward', () => {
  const s = C.fresh(NOW),
    t = C.makeTask({ title: 'Misja', tier: 'small', steps: Array.from({ length: 10 }, (_, i) => 'Krok ' + i) }, NOW);
  s.tasks.push(t);
  C.completeTask(s, t.id, DAY, NOW, 0);
  C.completeTask(s, t.id, DAY, NOW, 0);
  C.completeTask(s, t.id, DAY, NOW);
  assert.deepEqual(C.balance(s), { xp: 15, coins: 10, influence: 1 });
  assert.equal(C.taskDone(s, t, DAY), true);
  C.validate(s);
});
test('daily tasks can be rewarded once on each local date', () => {
  const s = C.fresh(NOW),
    t = C.makeTask({ title: 'Codziennie', repeat: 'daily' }, NOW);
  s.tasks.push(t);
  C.completeTask(s, t.id, DAY, NOW);
  C.completeTask(s, t.id, DAY, NOW);
  C.completeTask(s, t.id, '2026-11-18', NOW + 86400000);
  assert.equal(C.balance(s).coins, 50);
});
test('future and archived missions do not award anything', () => {
  const s = C.fresh(NOW),
    t = C.makeTask({ title: 'Misja', date: '2026-12-01' }, NOW);
  s.tasks.push(t);
  assert.equal(C.completeTask(s, t.id, DAY, NOW), null);
  t.date = DAY;
  t.archived = true;
  assert.equal(C.completeTask(s, t.id, DAY, NOW), null);
});
test('task undo restores exact balance and permits completion again', () => {
  const s = C.fresh(NOW),
    t = C.makeTask({ title: 'Misja' }, NOW);
  s.tasks.push(t);
  C.completeTask(s, t.id, DAY, NOW);
  C.undoTask(s, t.id, DAY);
  assert.equal(C.balance(s).coins, 0);
  C.completeTask(s, t.id, DAY, NOW);
  assert.equal(C.balance(s).coins, 25);
});
test('upgrades have fixed costs and maximum level', () => {
  const s = C.fresh(NOW);
  for (let i = 0; i < 56; i++) C.logActivity(s, { type: 'call', note: 'Test' }, NOW);
  C.upgrade(s, 'office', NOW);
  assert.equal(C.upgradeCost(s, 'office'), 18);
  C.upgrade(s, 'office', NOW);
  C.upgrade(s, 'office', NOW);
  assert.equal(C.balance(s).influence, 0);
  assert.throws(() => C.upgrade(s, 'office', NOW));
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
test('legacy migration preserves available wallet, not fake real-world revenue', () => {
  const s = C.migrate(
    { xp: 40, gold: 1450 },
    [
      { title: 'Stare wykonane', xp: 30, completed: true },
      { title: 'Pozostałe', xp: 15 }
    ],
    NOW
  );
  assert.deepEqual(C.balance(s), { xp: 40, coins: 1450, influence: 0 });
  assert.equal(C.totals(s, DAY).commissionGrosz, 0);
  assert.equal(C.taskDone(s, s.tasks[0], DAY), true);
  C.validate(s);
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
test('validation rejects duplicate records, bad amounts, invalid dates and negative wallets', () => {
  const { s, l } = fixture();
  s.leads.push({ ...l });
  assert.throws(() => C.validate(s));
  s.leads.pop();
  l.nextDate = '2026-99-01';
  assert.throws(() => C.validate(s));
  l.nextDate = DAY;
  s.rewards[0].cost = NaN;
  assert.throws(() => C.validate(s));
  s.rewards[0].cost = 180;
  s.purchases.push({ id: 'p', title: 'Bad', cost: 180, day: DAY, time: NOW });
  assert.throws(() => C.validate(s));
});
test('level transitions handle more than one level at a time', () => {
  assert.equal(C.levelInfo(0).level, 1);
  assert.equal(C.levelInfo(150).level, 2);
  assert.equal(C.levelInfo(361).level, 3);
});
