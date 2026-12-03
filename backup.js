// Automatic backup to a folder the user picks (File System Access API: Chrome, Edge) and
// password-encrypted manual backups. The folder is best placed inside OneDrive, Google Drive or Dropbox.
import * as C from './core.js';
import {
  AUTO_KEEP,
  autoName,
  checkPassword,
  deriveKey,
  encryptBackup,
  newSalt,
  sealWithKey,
  staleAutoBackups
} from './backup-core.js';

const STATE = 'agent_empire_v2',
  INFO = 'agent_backup_v1',
  GUARD = 'agent_storage_guard_v1',
  DELAY = 20000,
  supported = typeof window.showDirectoryPicker === 'function';
let dir = null,
  secret = null,
  timer,
  running = false,
  dirty = false,
  message = '';

function db() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('atria-crm-backup', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('kv');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function kv(mode, key, value) {
  const base = await db();
  try {
    return await new Promise((resolve, reject) => {
      const store = base.transaction('kv', mode === 'get' ? 'readonly' : 'readwrite').objectStore('kv');
      const request = mode === 'get' ? store.get(key) : mode === 'put' ? store.put(value, key) : store.delete(key);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    base.close();
  }
}
const info = () => {
  try {
    return JSON.parse(localStorage.getItem(INFO)) || {};
  } catch {
    return {};
  }
};
const remember = patch => localStorage.setItem(INFO, JSON.stringify({ ...info(), ...patch }));
const clock = time =>
  new Date(time).toLocaleString('pl-PL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

async function permission(ask = false) {
  if (!dir) return 'none';
  const mode = { mode: 'readwrite' };
  let state = await dir.queryPermission(mode);
  if (state !== 'granted' && ask) state = await dir.requestPermission(mode);
  return state;
}
function validState() {
  const raw = localStorage.getItem(STATE);
  if (!raw) return null;
  try {
    C.validate(JSON.parse(raw));
    return raw;
  } catch {
    // Never overwrite a good backup with data the app itself rejects.
    return null;
  }
}
async function writeBackup() {
  if (running || !dir) return;
  running = true;
  try {
    if ((await permission()) !== 'granted') {
      message = 'Kliknij „Wznów kopie”, aby ponownie zezwolić na zapis w folderze.';
      return;
    }
    const raw = validState();
    if (!raw) {
      message = 'Pominięto kopię: bieżące dane nie przeszły sprawdzenia.';
      return;
    }
    let body = raw;
    if (secret) body = JSON.stringify(await sealWithKey(raw, secret.key, secret.salt, secret.iterations));
    const handle = await dir.getFileHandle(autoName(C.dayKey()), { create: true }),
      writable = await handle.createWritable();
    await writable.write(body);
    await writable.close();
    const names = [];
    for await (const name of dir.keys()) names.push(name);
    for (const name of staleAutoBackups(names)) await dir.removeEntry(name).catch(() => {});
    const now = Date.now();
    remember({ lastAuto: now, encrypted: !!secret });
    try {
      localStorage.setItem(
        GUARD,
        JSON.stringify({ ...JSON.parse(localStorage.getItem(GUARD) || '{}'), lastExport: now })
      );
    } catch {}
    dirty = false;
    message = '';
  } catch (error) {
    message = 'Nie udało się zapisać kopii: ' + (error?.message || 'błąd zapisu') + '.';
  } finally {
    running = false;
    render();
  }
}
function schedule() {
  if (!dir) return;
  dirty = true;
  clearTimeout(timer);
  timer = setTimeout(writeBackup, DELAY);
}
function describe() {
  if (!supported) return 'Automatyczna kopia wymaga przeglądarki Chrome lub Edge na komputerze.';
  if (!dir)
    return 'Nie wybrano folderu. Wskaż folder (najlepiej w OneDrive, Dysku Google lub Dropboksie), a kopia będzie zapisywać się sama.';
  const last = info().lastAuto;
  return (
    'Folder: ' +
    dir.name +
    '. ' +
    (last ? 'Ostatnia kopia: ' + clock(last) + '.' : 'Kopia jeszcze nie powstała.') +
    ' Przechowuję ostatnie ' +
    AUTO_KEEP +
    ' dni. ' +
    (secret ? 'Kopie są szyfrowane hasłem.' : 'Kopie są zapisywane bez szyfrowania.')
  );
}
function button(action, label) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'btn';
  b.dataset.backup = action;
  b.textContent = label;
  return b;
}
async function render() {
  const form = document.getElementById('settings-form');
  if (!form) return;
  let box = document.getElementById('auto-backup');
  if (!box) {
    box = document.createElement('section');
    box.id = 'auto-backup';
    box.style.cssText = 'margin-top:20px;padding-top:20px;border-top:1px solid #ffffff25';
    box.append(
      Object.assign(document.createElement('h3'), { textContent: 'Automatyczna kopia' }),
      Object.assign(document.createElement('p'), { className: 'subtitle subtext' }),
      Object.assign(document.createElement('p'), { className: 'subtitle subtext' }),
      Object.assign(document.createElement('div'), { className: 'row wrap' })
    );
    (document.getElementById('storage-guard') || form).after(box);
  }
  const [text, warning, actions] = [...box.children].slice(1);
  text.textContent = describe();
  warning.textContent = message;
  warning.hidden = !message;
  const wanted = [];
  if (supported) {
    wanted.push(button('choose', dir ? 'Zmień folder' : 'Wybierz folder kopii'));
    if (dir) {
      const state = await permission().catch(() => 'prompt');
      if (state !== 'granted') wanted.push(button('resume', 'Wznów kopie'));
      wanted.push(
        button('now', 'Zrób kopię teraz'),
        button('password', secret ? 'Zmień hasło kopii' : 'Szyfruj kopie hasłem')
      );
      if (secret) wanted.push(button('plain', 'Wyłącz szyfrowanie'));
      wanted.push(button('stop', 'Wyłącz automatyczną kopię'));
    }
  }
  wanted.push(button('export-encrypted', '↓ Pobierz kopię zaszyfrowaną'));
  actions.replaceChildren(...wanted);
}
function askPassword(title, confirmField) {
  return new Promise(resolve => {
    document.getElementById('backup-dialog')?.remove();
    const d = document.createElement('dialog');
    d.id = 'backup-dialog';
    const form = document.createElement('form');
    form.method = 'dialog';
    const heading = Object.assign(document.createElement('h2'), { textContent: title });
    const hint = Object.assign(document.createElement('p'), {
      className: 'subtitle subtext',
      textContent:
        'Co najmniej 8 znaków. Bez hasła nie odczytasz kopii, a ja go nie przechowuję. Zapisz je w menedżerze haseł.'
    });
    const field = (label, name) => {
      const wrap = Object.assign(document.createElement('label'), { className: 'field', textContent: label });
      const input = Object.assign(document.createElement('input'), {
        type: 'password',
        name,
        autocomplete: 'new-password',
        required: true
      });
      wrap.append(input);
      return wrap;
    };
    const error = Object.assign(document.createElement('p'), { className: 'subtitle subtext', hidden: true });
    const ok = Object.assign(document.createElement('button'), {
      className: 'btn gold',
      type: 'submit',
      textContent: 'Zapisz'
    });
    const cancel = Object.assign(document.createElement('button'), {
      className: 'btn',
      type: 'button',
      textContent: 'Anuluj'
    });
    form.append(
      heading,
      hint,
      field('Hasło', 'password'),
      ...(confirmField ? [field('Powtórz hasło', 'again')] : []),
      error,
      ok,
      cancel
    );
    d.append(form);
    document.body.append(d);
    let answered = false;
    const finish = value => {
      if (answered) return;
      answered = true;
      d.close();
      d.remove();
      resolve(value);
    };
    cancel.addEventListener('click', () => finish(null));
    d.addEventListener('cancel', () => finish(null));
    form.addEventListener('submit', event => {
      event.preventDefault();
      const data = new FormData(form),
        password = String(data.get('password'));
      try {
        checkPassword(password);
        if (confirmField && password !== data.get('again')) throw Error('Hasła nie są takie same.');
        finish(password);
      } catch (e) {
        error.textContent = e.message;
        error.hidden = false;
      }
    });
    d.showModal();
  });
}
async function usePassword() {
  const password = await askPassword('Hasło do kopii automatycznych', true);
  if (!password) return;
  const salt = newSalt(),
    key = await deriveKey(password, salt);
  secret = { key, salt, iterations: 250000 };
  await kv('put', 'secret', secret);
  await writeBackup();
}
document.addEventListener('click', async event => {
  const action = event.target.closest?.('[data-backup]')?.dataset.backup;
  if (!action) return;
  try {
    if (action === 'choose') {
      const picked = await window.showDirectoryPicker({
        id: 'atria-crm-backup',
        mode: 'readwrite',
        startIn: 'documents'
      });
      dir = picked;
      await kv('put', 'dir', picked);
      message = '';
      await writeBackup();
    }
    if (action === 'resume') {
      await permission(true);
      await writeBackup();
    }
    if (action === 'now') {
      await permission(true);
      await writeBackup();
    }
    if (action === 'password') await usePassword();
    if (action === 'plain') {
      secret = null;
      await kv('delete', 'secret');
      await writeBackup();
    }
    if (action === 'stop') {
      dir = null;
      clearTimeout(timer);
      await kv('delete', 'dir');
      message = '';
    }
    if (action === 'export-encrypted') {
      const raw = validState();
      if (!raw) throw Error('Nie ma poprawnych danych do wyeksportowania.');
      const password = await askPassword('Hasło do kopii', true);
      if (!password) return;
      const blob = new Blob([JSON.stringify(await encryptBackup(raw, password))], { type: 'application/json' }),
        url = URL.createObjectURL(blob),
        link = document.createElement('a');
      link.href = url;
      link.download = 'atria-crm-kopia-szyfrowana-' + C.dayKey() + '.json';
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      try {
        localStorage.setItem(
          GUARD,
          JSON.stringify({ ...JSON.parse(localStorage.getItem(GUARD) || '{}'), lastExport: Date.now() })
        );
      } catch {}
    }
  } catch (error) {
    if (error?.name !== 'AbortError') message = error?.message || 'Nie udało się wykonać operacji.';
  }
  render();
});
async function start() {
  if (supported) {
    try {
      dir = (await kv('get', 'dir')) || null;
      secret = (await kv('get', 'secret')) || null;
    } catch {
      dir = null;
    }
  }
  const today = C.dayKey();
  // First write of the day, and a final one when the window is hidden or closed after changes.
  if (dir && (!info().lastAuto || C.dayKey(info().lastAuto) !== today)) schedule();
  render();
}
document.addEventListener('app-progress', schedule);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && dirty) writeBackup();
});
// After a browser restart the folder permission must be re-confirmed by a click.
document.addEventListener(
  'click',
  async () => {
    if (!dir) return;
    try {
      if ((await permission()) === 'prompt' && dirty) await permission(true);
    } catch {}
  },
  { once: true }
);
new MutationObserver(() => {
  if (document.getElementById('settings-form') && !document.getElementById('auto-backup')) render();
}).observe(document.body, { childList: true, subtree: true });
start();
