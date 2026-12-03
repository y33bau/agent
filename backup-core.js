// Encrypted backups and rotation rules. Pure functions: no DOM, usable in tests.
export const FORMAT = 'atria-crm-encrypted';
export const ITERATIONS = 250000;
export const MIN_PASSWORD = 8;
export const AUTO_KEEP = 14;
const bytes = text => new TextEncoder().encode(text);
const toBase64 = data => {
  let text = '';
  for (const n of new Uint8Array(data)) text += String.fromCharCode(n);
  return btoa(text);
};
const fromBase64 = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

export function checkPassword(password) {
  if (typeof password !== 'string' || [...password].length < MIN_PASSWORD)
    throw Error('Hasło musi mieć co najmniej ' + MIN_PASSWORD + ' znaków.');
}
export async function deriveKey(password, salt, iterations = ITERATIONS) {
  const material = await crypto.subtle.importKey('raw', bytes(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}
export const newSalt = () => crypto.getRandomValues(new Uint8Array(16));
// A non-extractable key derived once can be kept in IndexedDB, so the password itself is never stored.
export async function sealWithKey(text, key, salt, iterations = ITERATIONS) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes(text));
  return {
    format: FORMAT,
    version: 1,
    kdf: 'PBKDF2-SHA256',
    iterations,
    salt: toBase64(salt),
    iv: toBase64(iv),
    cipher: toBase64(cipher)
  };
}
export async function encryptBackup(text, password) {
  checkPassword(password);
  const salt = newSalt();
  return sealWithKey(text, await deriveKey(password, salt), salt);
}
export function isEncryptedBackup(value) {
  return (
    !!value &&
    typeof value === 'object' &&
    value.format === FORMAT &&
    value.version === 1 &&
    Number.isSafeInteger(value.iterations) &&
    ['salt', 'iv', 'cipher'].every(k => typeof value[k] === 'string' && BASE64.test(value[k]))
  );
}
export async function decryptBackup(envelope, password) {
  if (!isEncryptedBackup(envelope) || envelope.iterations < 100000 || envelope.iterations > 2000000)
    throw Error('To nie jest szyfrowana kopia ATRIA CRM.');
  try {
    const key = await deriveKey(String(password), fromBase64(envelope.salt), envelope.iterations);
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64(envelope.iv) },
      key,
      fromBase64(envelope.cipher)
    );
    return new TextDecoder().decode(plain);
  } catch {
    throw Error('Nieprawidłowe hasło lub uszkodzony plik.');
  }
}
const AUTO_NAME = /^atria-crm-auto-\d{4}-\d{2}-\d{2}\.json$/;
export const autoName = day => 'atria-crm-auto-' + day + '.json';
// Names of automatic backups beyond the newest `keep`. Files with any other name are never listed.
export function staleAutoBackups(names, keep = AUTO_KEEP) {
  return names
    .filter(name => AUTO_NAME.test(name))
    .sort()
    .reverse()
    .slice(keep);
}
