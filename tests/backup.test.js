import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../backup-core.js';
test('encrypted backup round-trips with the right password only', async () => {
  const text = JSON.stringify({ version: 2, leads: [{ name: 'Zażółć gęślą jaźń' }] });
  const envelope = await B.encryptBackup(text, 'tajne-haslo-1');
  assert.equal(B.isEncryptedBackup(envelope), true);
  assert.equal(envelope.cipher.includes('Zażółć'), false);
  assert.equal(await B.decryptBackup(envelope, 'tajne-haslo-1'), text);
  await assert.rejects(B.decryptBackup(envelope, 'zle-haslo-123'), /Nieprawidłowe hasło/);
});
test('tampered ciphertext is rejected', async () => {
  const envelope = await B.encryptBackup('{"a":1}', 'tajne-haslo-1');
  const raw = Buffer.from(envelope.cipher, 'base64');
  raw[0] ^= 1;
  await assert.rejects(B.decryptBackup({ ...envelope, cipher: raw.toString('base64') }, 'tajne-haslo-1'));
});
test('short passwords and foreign files are refused', async () => {
  await assert.rejects(B.encryptBackup('{}', 'krotkie'), /co najmniej/);
  assert.equal(B.isEncryptedBackup({ version: 2, leads: [] }), false);
  await assert.rejects(B.decryptBackup({ version: 2 }, 'tajne-haslo-1'), /nie jest szyfrowana/);
});
test('a key derived once can seal several backups that the password still opens', async () => {
  const salt = B.newSalt(),
    key = await B.deriveKey('tajne-haslo-1', salt);
  const one = await B.sealWithKey('pierwsza', key, salt),
    two = await B.sealWithKey('druga', key, salt);
  assert.notEqual(one.iv, two.iv);
  assert.equal(await B.decryptBackup(one, 'tajne-haslo-1'), 'pierwsza');
  assert.equal(await B.decryptBackup(two, 'tajne-haslo-1'), 'druga');
});
test('rotation removes only old automatic backups', () => {
  const names = ['notatki.json', 'atria-crm-auto-2026-12-01.json', 'atria-crm-kopia-2026-01-01.json'];
  for (let d = 1; d <= 20; d++) names.push('atria-crm-auto-2026-11-' + String(d).padStart(2, '0') + '.json');
  const stale = B.staleAutoBackups(names);
  assert.equal(stale.length, 21 - B.AUTO_KEEP);
  assert.ok(stale.every(n => n.startsWith('atria-crm-auto-')));
  assert.equal(stale.includes('atria-crm-auto-2026-12-01.json'), false);
  assert.equal(stale.includes('atria-crm-auto-2026-11-01.json'), true);
});
