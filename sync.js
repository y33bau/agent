import * as C from './core.js';
import { authToken, seal, unseal } from './sync-crypto.js';
const APP = document.documentElement.dataset.product === 'adhd' ? 'adhd' : 'agent',
  STATE = APP === 'adhd' ? 'synapse_v2' : 'agent_empire_v2',
  EXTRA = APP + '_companion_v1',
  CONFIG = APP + '_sync_v1',
  URL_BASE = 'https://wellbeing-sync.ad-szelag.workers.dev';
let config;
try {
  config = JSON.parse(localStorage.getItem(CONFIG)) || {};
} catch {
  config = {};
}
let busy = false,
  pending,
  status = 'Niepołączono',
  debounce;
function snapshot() {
  const raw = localStorage.getItem(STATE);
  if (!raw) throw Error('Najpierw otwórz aplikację.');
  C.validate(JSON.parse(raw));
  return {
    version: 1,
    app: APP,
    state: JSON.parse(raw),
    extra: JSON.parse(localStorage.getItem(EXTRA) || '{"notes":[],"visits":[]}')
  };
}
// Keep only a SHA-256 of the last synced snapshot: a full copy doubled the localStorage usage.
const fingerprint = async s =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(s)))), b =>
    b.toString(16).padStart(2, '0')
  ).join('');
function remember() {
  localStorage.setItem(CONFIG, JSON.stringify(config));
}
async function encrypt(s) {
  return seal(s, config.code);
}
async function decrypt(e) {
  const s = await unseal(e, config.code);
  if (s.app !== APP || s.version !== 1) throw Error('Nieprawidłowy zapis synchronizacji.');
  C.validate(s.state);
  if (!Array.isArray(s.extra?.notes) || !Array.isArray(s.extra?.visits)) throw Error('Nieprawidłowe dane dodatków.');
  return s;
}
async function request(method = 'GET', body) {
  const auth = await authToken(config.code);
  const res = await fetch(URL_BASE + '/v1/' + APP, {
    method,
    headers: {
      Authorization: 'Bearer ' + auth,
      'X-Service-Key': config.code.split('.')[0],
      ...(body ? { 'Content-Type': 'application/json' } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(15000)
  });
  if (!res.ok && res.status !== 409) throw Error('Serwer synchronizacji: ' + res.status);
  return { conflict: res.status === 409, data: await res.json() };
}
function display() {
  document.querySelectorAll('[data-sync-status]').forEach(e => (e.textContent = status));
  document.querySelectorAll('[data-sync-remote]').forEach(e => (e.hidden = !pending));
}
function backup() {
  const key = APP + '_sync_backups',
    items = JSON.parse(localStorage.getItem(key) || '[]');
  items.unshift({ time: Date.now(), snapshot: snapshot() });
  localStorage.setItem(key, JSON.stringify(items.slice(0, 3)));
}
async function sync() {
  if (busy || !config.code || !navigator.onLine) return;
  busy = true;
  status = 'Sprawdzam…';
  display();
  try {
    const local = snapshot(),
      raw = await fingerprint(local),
      remote = (await request()).data;
    if (remote.revision === config.revision && raw === config.baseline) {
      status = 'Wszystko aktualne';
      return;
    }
    if (remote.envelope && remote.revision !== config.revision) {
      const other = await decrypt(remote.envelope);
      if ((await fingerprint(other)) === raw) {
        config.revision = remote.revision;
        config.baseline = raw;
        remember();
        status = 'Wszystko aktualne';
        return;
      }
      pending = { remote, snapshot: other };
      status = 'Zmiany z drugiego urządzenia czekają na decyzję';
      return;
    }
    const result = await request('PUT', { revision: remote.revision, envelope: await encrypt(local) });
    if (result.conflict) {
      pending = { remote: result.data, snapshot: await decrypt(result.data.envelope) };
      status = 'Zmiany na obu urządzeniach — wybierz wersję';
      return;
    }
    config.revision = result.data.revision;
    config.baseline = raw;
    remember();
    status = 'Zapisano w chmurze · ' + new Date().toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
  } catch (e) {
    status = navigator.onLine
      ? 'Synchronizacja niedostępna. Dane są nadal lokalne.'
      : 'Offline — dane pozostają na urządzeniu';
  } finally {
    busy = false;
    display();
  }
}
function mount() {
  const form = document.getElementById('settings-form');
  if (!form || document.getElementById('sync-settings')) return;
  const section = document.createElement('section');
  section.id = 'sync-settings';
  section.style.cssText = 'margin-top:20px;padding-top:20px;border-top:1px solid #ffffff25';
  section.innerHTML =
    '<h3>Telefon ↔ komputer</h3><p class="subtitle subtext">Szyfrowana synchronizacja zadań, postępu, kontaktów, parkingu myśli i odkryć. Zdjęcia i pliki audio pozostają na urządzeniu. Kod parowania działa w obu aplikacjach — wpisz ten sam na drugim urządzeniu.</p><p data-sync-status role="status"></p><div class="life-actions row wrap"><button type="button" class="btn" data-sync="new">Utwórz kod parowania</button><button type="button" class="btn" data-sync="pair">Wpisz kod z drugiego urządzenia</button><button type="button" class="btn" data-sync="check">Synchronizuj teraz</button><button type="button" class="btn" data-sync="code">Pokaż mój kod</button><button type="button" class="btn" data-sync="disconnect">Odłącz to urządzenie</button></div><div data-sync-remote hidden><p class="subtitle subtext">Są różne wersje danych. Przed zastąpieniem zapisu zachowamy lokalną kopię. Pobranie wersji z chmury odświeży aplikację — najpierw zapisz formularze.</p><button type="button" class="btn" data-sync="pull">Użyj wersji z chmury</button><button type="button" class="btn" data-sync="push">Zachowaj moją wersję</button></div><button type="button" class="btn text" data-sync="backups">Pobierz kopie sprzed synchronizacji</button>';
  form.after(section);
  display();
}
function codeDialog(mode) {
  const old = document.getElementById('sync-dialog');
  old?.remove();
  const d = document.createElement('dialog');
  d.id = 'sync-dialog';
  const heading = document.createElement('h2');
  heading.textContent = mode === 'pair' ? 'Połącz drugie urządzenie' : 'Twój prywatny kod parowania';
  const p = document.createElement('p');
  p.textContent =
    'Kod otwiera dostęp do Twoich danych. Zachowaj go dla siebie. Utrata kodu uniemożliwia odczyt chmury.';
  p.className = 'subtitle subtext';
  const input = document.createElement('textarea');
  input.setAttribute('aria-label', 'Kod parowania');
  input.style.cssText = 'width:100%;min-height:90px;margin:18px 0;background:#0003;color:inherit';
  input.value = mode === 'pair' ? '' : config.code || '';
  input.readOnly = mode !== 'pair';
  const confirm = document.createElement('button');
  confirm.className = 'btn';
  confirm.textContent = mode === 'pair' ? 'Połącz' : 'Zamknij';
  confirm.addEventListener('click', () => {
    if (mode === 'pair') {
      if (busy) {
        p.textContent = 'Poczekaj na zakończenie bieżącej synchronizacji.';
        return;
      }
      const code = input.value.trim();
      if (!/^[A-Za-z0-9_-]{24,128}\.[a-f0-9]{64}$/.test(code)) {
        p.textContent = 'Nieprawidłowy kod. Skopiuj cały kod parowania z drugiego urządzenia.';
        return;
      }
      config = { code, revision: null, baseline: null };
      pending = null;
      remember();
      sync();
    }
    d.close();
  });
  const close = document.createElement('button');
  close.className = 'btn';
  close.textContent = 'Anuluj';
  close.addEventListener('click', () => d.close());
  d.append(heading, p, input, confirm, close);
  document.body.append(d);
  d.showModal();
}
document.addEventListener('click', async e => {
  const a = e.target.closest('[data-sync]')?.dataset.sync;
  if (!a) return;
  if (busy && ['new', 'pair', 'pull', 'push', 'disconnect'].includes(a)) {
    status = 'Poczekaj na zakończenie bieżącej synchronizacji.';
    display();
    return;
  }
  try {
    if (a === 'new') {
      if (config.code) {
        codeDialog('show');
        return;
      }
      let token;
      try {
        token = JSON.parse(localStorage.getItem(APP + '_reminders_v1') || '{}').token;
      } catch {}
      if (!token || token.length < 24) {
        status =
          'Najpierw podłącz usługę powiadomień w ustawieniach — synchronizacja korzysta z tego samego prywatnego klucza usługi.';
        display();
        return;
      }
      config = {
        code:
          token +
          '.' +
          Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join(''),
        revision: null,
        baseline: null
      };
      remember();
      codeDialog('show');
      sync();
    }
    if (a === 'pair') codeDialog('pair');
    if (a === 'code') codeDialog('show');
    if (a === 'check') {
      if (!config.code) {
        status = 'Najpierw utwórz lub wpisz kod parowania';
        display();
      } else await sync();
    }
    if (a === 'disconnect') {
      config = {};
      pending = null;
      localStorage.removeItem(CONFIG);
      status = 'Odłączono to urządzenie. Dane lokalne zostają.';
      display();
    }
    if (a === 'pull' && pending) {
      backup();
      localStorage.setItem(STATE, JSON.stringify(pending.snapshot.state));
      localStorage.setItem(EXTRA, JSON.stringify(pending.snapshot.extra));
      config.revision = pending.remote.revision;
      config.baseline = await fingerprint(pending.snapshot);
      remember();
      location.reload();
    }
    if (a === 'push' && pending && !busy) {
      busy = true;
      backup();
      const local = snapshot(),
        r = await request('PUT', { revision: pending.remote.revision, envelope: await encrypt(local) });
      if (r.conflict) {
        pending = { remote: r.data, snapshot: await decrypt(r.data.envelope) };
        status = 'Dane znów się zmieniły. Wybierz ponownie.';
      } else {
        config.revision = r.data.revision;
        config.baseline = await fingerprint(local);
        pending = null;
        remember();
        status = 'Twoja wersja zapisana';
      }
      busy = false;
      display();
    }
    if (a === 'backups') {
      const blob = new Blob([localStorage.getItem(APP + '_sync_backups') || '[]'], { type: 'application/json' }),
        url = URL.createObjectURL(blob),
        link = document.createElement('a');
      link.href = url;
      link.download = APP + '-kopie-synchronizacji.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
  } catch {
    busy = false;
    status = 'Nie udało się wykonać operacji. Dane lokalne pozostają.';
    display();
  }
});
function schedule() {
  clearTimeout(debounce);
  debounce = setTimeout(sync, 2500);
}
document.addEventListener('app-progress', schedule);
document.addEventListener('companion-progress', schedule);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) sync();
});
window.addEventListener('online', sync);
setInterval(sync, 60000);
new MutationObserver(mount).observe(document.body, { childList: true, subtree: true });
mount();
sync();
