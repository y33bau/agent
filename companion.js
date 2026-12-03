import * as C from './core.js';
import { companion as app } from './app-bridge.js';
import { pickTask, radar, funnel, phoneUrl, appendNote } from './companion-core.js';
const ADHD = document.documentElement.dataset.product === 'adhd',
  KEY = (ADHD ? 'adhd' : 'agent') + '_companion_v1';
const esc = s =>
  String(s ?? '').replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
let extra;
try {
  extra = JSON.parse(localStorage.getItem(KEY)) || {};
} catch {
  extra = {};
}
extra.notes ??= [];
extra.visits ??= [];
let picked = null,
  sprint = [],
  cursor = 0,
  field = false,
  recorder,
  recording = false,
  recordingUrl;
function saveExtra() {
  localStorage.setItem(KEY, JSON.stringify(extra));
  document.dispatchEvent(new Event('companion-progress'));
}
function dialog(title, body) {
  let d = document.getElementById('companion-dialog');
  d?.remove();
  d = document.createElement('dialog');
  d.id = 'companion-dialog';
  d.innerHTML =
    '<div class="modal-head"><h2>' +
    esc(title) +
    '</h2><button class="btn" data-co="close">Zamknij</button></div>' +
    body;
  document.body.append(d);
  d.showModal();
  return d;
}
function mount() {
  const main = document.querySelector('main');
  if (
    !main ||
    (!ADHD && document.body.dataset.mode === 'office' && main.dataset.view === 'more') ||
    main.querySelector('#companion-hub') ||
    (!ADHD && !['field', 'pipeline', 'more'].includes(main.dataset.view))
  )
    return;
  const state = app.read(),
    hub = document.createElement('section');
  hub.id = 'companion-hub';
  hub.className = 'co-hub';
  hub.innerHTML =
    '<div class="co-grid"><section class="life-card"><div class="life-label">JEDNA DECYZJA MNIEJ</div><h2>Co robimy teraz?</h2><div class="life-actions"><select id="co-minutes" aria-label="Dostępny czas"><option value="5">5 minut</option><option value="15">15 minut</option><option value="30">30 minut</option></select><button class="btn" data-co="pick">✧ Wylosuj pierwszy krok</button></div><div id="co-picked" aria-live="polite"></div><p class="life-note">Czas to propozycja według wielkości zadania, nie pomiar.</p></section><section class="life-card"><div class="life-label">ZŁAP POMYSŁ · WRÓĆ DO DZIAŁANIA</div><h2>Parking myśli</h2><form id="co-note"><label class="field">Co chodzi Ci po głowie?<input name="note" maxlength="500" required placeholder="Zapisz i wróć do tego później"></label><button class="btn">＋ Zaparkuj myśl</button></form><button class="btn text" data-co="notes">Otwórz parking (' +
    extra.notes.filter(n => !n.archived).length +
    ')</button></section></div>' +
    (ADHD ? base(state) : agent(state));
  if (!ADHD) {
    const view = main.dataset.view;
    for (const [index, node] of [...hub.children].entries()) {
      if ((view === 'more' ? 0 : view === 'field' ? 1 : 2) !== index) node.remove();
    }
  }
  main.append(hub);
  mountTrip();
}
function base(s) {
  const level = Object.values(s.rooms).reduce((a, b) => a + b, 0),
    names = ['Zacisze odkrywcy', 'Pierwsze światło', 'Miejsce, które rośnie', 'Twoja żywa przystań'];
  return (
    '<section class="life-card co-base" data-level="' +
    level +
    '"><div class="life-label">TWOJA BAZA · ' +
    level +
    '/9 ULEPSZEŃ</div><h2>' +
    names[Math.min(3, Math.floor(level / 3))] +
    '</h2><div class="co-garden" aria-label="Rozwój bazy: ' +
    level +
    ' z 9">' +
    Array.from(
      { length: 9 },
      (_, i) =>
        '<span class="' +
        (i < level ? 'grown' : 'seed') +
        '" aria-hidden="true">' +
        (i < level ? ['🌿', '🪴', '🌳', '💡', '🛋️', '📚', '🔭', '✨', '🌙'][i] : '·') +
        '</span>'
    ).join('') +
    '</div><p class="life-copy">Ulepszenia warsztatu, ogrodu i obserwatorium zapalają kolejne elementy Twojej przystani.</p></section><section class="life-card"><div class="life-label">KOLEKCJA MAŁYCH PRZYGÓD</div><h2>Twoje odkrycia · ' +
    extra.visits.length +
    '</h2><button class="btn" data-co="visits">Zobacz miejsca i własne zdjęcia</button></section>'
  );
}
function agent(s) {
  const list = radar(s.leads, C.dayKey()),
    f = funnel(s.activities);
  return (
    '<section class="life-card"><div class="life-label">DZIAŁAJ W SWOIM RYTMIE</div><h2>Od kontaktu do umowy</h2><div class="life-actions"><button class="btn" data-co="field">↗ Tryb teren</button><button class="btn" data-co="sprint">☎ Sprint 5 kontaktów</button></div><div class="co-funnel">' +
    [
      ['Telefony', f.calls],
      ['Odebrane', f.reached],
      ['Spotkania', f.meetings],
      ['Umowy', f.mandates],
      ['Transakcje', f.sales]
    ]
      .map(([n, v]) => '<div><strong>' + v + '</strong><small>' + n + '</small></div>')
      .join('') +
    '</div><p class="life-note">Odebrane telefony: ' +
    (f.answerRate === null ? 'brak danych' : f.answerRate + '%') +
    '. Liczby dotyczą zapisanych działań od początku — nie dowodzą konwersji tych samych kontaktów.</p></section><section class="life-card"><div class="life-label">NIKT NIE GINIE W CISZY</div><h2>Radar kontaktów</h2>' +
    list
      .slice(0, 5)
      .map(
        l =>
          '<button class="co-lead" data-co="lead" data-id="' +
          esc(l.id) +
          '"><strong>' +
          esc(l.name) +
          '</strong><span>' +
          esc(l.nextAction) +
          '</span><small>' +
          { late: 'Po terminie', today: 'Dzisiaj', later: 'Zaplanowane', none: 'Ustal termin' }[l.urgency] +
          ' · ' +
          esc(l.nextDate || 'brak daty') +
          '</small></button>'
      )
      .join('') +
    (list.length
      ? ''
      : '<p class="life-copy">Dodaj pierwszy kontakt w zakładce CRM. Tutaj pojawi się jego następny krok.</p>') +
    '</section>'
  );
}
function refresh() {
  document.getElementById('companion-hub')?.remove();
  mount();
}
function pick() {
  const s = app.read(),
    day = C.dayKey(),
    minutes = document.getElementById('co-minutes').value;
  picked = pickTask(s.tasks, minutes, s.energy || 'high', t =>
    ADHD ? C.eligible(t, day) && !C.completion(s, t, day) : C.taskAvailable(t, day) && !C.taskDone(s, t, day)
  );
  const root = document.getElementById('co-picked');
  if (!picked) {
    root.textContent = 'Lista jest pusta. Dodaj jeden mały cel albo zrób przerwę.';
    return;
  }
  const done = ADHD ? C.progress(s, picked, day) : C.taskProgress(s, picked, day).map(r => r.step),
    step = picked.steps.findIndex((_, i) => !done.includes(i));
  root.innerHTML =
    '<h3 style="margin-top:18px">' +
    esc(picked.title) +
    '</h3><p class="life-copy">' +
    esc(step >= 0 ? picked.steps[step] : 'Zrób tylko pierwszy ruch. Możesz skończyć po kilku minutach.') +
    '</p><button class="btn" data-co="picked-done" data-step="' +
    step +
    '">✓ ' +
    (step >= 0 ? 'Zrobiłem ten krok' : 'Ukończyłem całe zadanie') +
    '</button>';
}
function notes() {
  dialog(
    'Parking myśli',
    extra.notes
      .filter(n => !n.archived)
      .map(
        n =>
          '<article class="co-lead"><p>' +
          esc(n.text) +
          '</p><div class="life-actions"><button class="btn" data-co="note-task" data-id="' +
          n.id +
          '">Zamień w zadanie</button><button class="btn" data-co="note-archive" data-id="' +
          n.id +
          '">Archiwizuj</button></div></article>'
      )
      .join('') || '<p>Tu jest spokojnie. Zapisz pomysł, gdy się pojawi.</p>'
  );
}
function mountTrip() {
  if (!ADHD) return;
  const root = document.getElementById('life-place');
  if (!root || root.querySelector('[data-co="visit"]')) return;
  const b = document.createElement('button');
  b.className = 'btn';
  b.dataset.co = 'visit';
  b.textContent = '✓ Byłem tutaj — zapisz odkrycie';
  root.append(b);
}
function visits() {
  const d = dialog(
    'Twoje odkrycia',
    extra.visits
      .map(
        v =>
          '<article class="co-lead"><strong>' +
          esc(v.name) +
          '</strong><small>' +
          esc(v.day) +
          '</small><label class="field">Dodaj własne zdjęcie<input type="file" accept="image/*" data-visit-photo="' +
          v.id +
          '"></label><div id="visit-photo-' +
          v.id +
          '"></div></article>'
      )
      .join('') || '<p>Oznacz odwiedzone miejsce na mapie, a pojawi się w kolekcji.</p>'
  );
  extra.visits.forEach(v =>
    loadPhoto(v.id).then(blob => {
      if (!blob) return;
      const url = URL.createObjectURL(blob),
        img = new Image();
      img.src = url;
      img.alt = 'Twoje zdjęcie: ' + v.name;
      img.style.cssText = 'width:100%;max-height:240px;object-fit:cover;border-radius:12px';
      d.querySelector('#visit-photo-' + v.id)?.append(img);
      d.addEventListener('close', () => URL.revokeObjectURL(url), { once: true });
    })
  );
}
function photoDB() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open('wellbeing-photos', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('photos');
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
async function loadPhoto(id) {
  const db = await photoDB();
  return new Promise(resolve => {
    const r = db.transaction('photos').objectStore('photos').get(id);
    r.onsuccess = () => {
      db.close();
      resolve(r.result);
    };
    r.onerror = () => {
      db.close();
      resolve(null);
    };
  });
}
async function savePhoto(id, file) {
  if (file.size > 10 * 1024 * 1024) throw Error('Wybierz zdjęcie do 10 MB.');
  const bitmap = await createImageBitmap(file),
    canvas = document.createElement('canvas'),
    scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
  canvas.width = bitmap.width * scale;
  canvas.height = bitmap.height * scale;
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.82));
  const db = await photoDB();
  await new Promise((resolve, reject) => {
    const t = db.transaction('photos', 'readwrite');
    t.objectStore('photos').put(blob, id);
    t.oncomplete = resolve;
    t.onerror = () => reject(t.error);
  });
  db.close();
}
function lead(id) {
  const l = app.read().leads.find(l => l.id === id);
  if (!l) return;
  field = true;
  const phone = phoneUrl(l.phone),
    url = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(l.area);
  const d = dialog(
    'Tryb teren · ' + l.name,
    '<p class="life-copy">' +
      esc(l.property) +
      ' · ' +
      esc(l.area) +
      '</p><div class="life-actions">' +
      (phone
        ? '<a class="btn gold" href="' + phone + '">☎ Zadzwoń</a>'
        : '<span>Uzupełnij numer telefonu w kontakcie.</span>') +
      '<a class="btn" href="' +
      url +
      '" target="_blank" rel="noopener noreferrer">↗ Otwórz trasę</a></div><form id="co-call" data-id="' +
      esc(l.id) +
      '"><label class="field">Wynik rozmowy<select name="outcome"><option value="reached">Rozmowa</option><option value="noanswer">Nie odebrał</option><option value="declined">Odmowa</option></select></label><label class="field">Następny kontakt<input type="date" name="nextDate" value="' +
      C.dayKey() +
      '" required></label><label class="field">Następny krok<input name="nextAction" maxlength="200" value="' +
      esc(l.nextAction) +
      '" required></label><label class="field">Notatka<textarea name="note" maxlength="300"></textarea></label><button class="btn gold">Zapisz wynik' +
      (sprint.length ? ' i kolejny kontakt' : '') +
      '</button></form><div class="life-actions"><button class="btn" data-co="record">● Nagraj notatkę audio</button></div><p class="life-note" id="co-audio-status">Nagranie pobierzesz jako plik. Nie jest wysyłane do serwera ani transkrybowane.</p><div id="co-audio"></div>' +
      (sprint.length
        ? '<p class="life-note">Sprint: ' +
          (cursor + 1) +
          ' / ' +
          sprint.length +
          '</p><button class="btn" data-co="skip-contact">Pomiń bez punktów</button>'
        : '')
  );
  d.classList.add('co-field');
  d.addEventListener('close', () => {
    if (recording) recorder?.stop();
    if (recordingUrl) URL.revokeObjectURL(recordingUrl);
  });
}
async function record() {
  const status = document.getElementById('co-audio-status');
  if (recording) {
    recorder.stop();
    return;
  }
  if (!navigator.mediaDevices || !globalThis.MediaRecorder) {
    status.textContent = 'Nagrywanie nie jest dostępne w tej przeglądarce. Możesz wpisać notatkę.';
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true }),
      chunks = [];
    recorder = new MediaRecorder(stream);
    recorder.ondataavailable = e => chunks.push(e.data);
    recorder.onstop = () => {
      recording = false;
      stream.getTracks().forEach(t => t.stop());
      const blob = new Blob(chunks, { type: recorder.mimeType });
      recordingUrl = URL.createObjectURL(blob);
      const box = document.getElementById('co-audio');
      if (box) {
        const audio = document.createElement('audio');
        audio.controls = true;
        audio.src = recordingUrl;
        const a = document.createElement('a');
        a.href = recordingUrl;
        a.download = 'notatka-' + Date.now() + (blob.type.includes('mp4') ? '.m4a' : '.webm');
        a.textContent = 'Pobierz nagranie';
        box.replaceChildren(audio, a);
        status.textContent = 'Nagranie gotowe. Pobierz je przed zamknięciem okna.';
      }
    };
    recorder.start();
    recording = true;
    status.textContent = 'Nagrywam… Kliknij przycisk ponownie, aby zatrzymać.';
    setTimeout(() => {
      if (recording) recorder.stop();
    }, 120000);
  } catch {
    status.textContent = 'Nie udało się włączyć mikrofonu. Sprawdź zgodę albo wpisz notatkę.';
  }
}
document.addEventListener('submit', e => {
  if (e.target.id === 'co-note') {
    e.preventDefault();
    const data = new FormData(e.target),
      text = String(data.get('note')).trim();
    if (!text) return;
    extra.notes.push({ id: C.uid(), text, createdAt: Date.now(), archived: false });
    saveExtra();
    refresh();
  }
  if (e.target.id === 'co-call') {
    e.preventDefault();
    const f = e.target,
      data = Object.fromEntries(new FormData(f));
    try {
      app.commit(s => {
        C.logActivity(s, { ...data, type: 'call', leadId: f.dataset.id });
        const l = s.leads.find(l => l.id === f.dataset.id);
        if (data.note) l.notes = appendNote(l.notes, data.note);
      });
      document.getElementById('companion-dialog').close();
      if (sprint.length && ++cursor < sprint.length) lead(sprint[cursor]);
      else {
        sprint = [];
        refresh();
      }
    } catch (err) {
      alert(err.message);
    }
  }
});
document.addEventListener('click', e => {
  const b = e.target.closest('[data-co]');
  if (!b) return;
  const a = b.dataset.co;
  try {
    if (a === 'close') document.getElementById('companion-dialog')?.close();
    if (a === 'pick') pick();
    if (a === 'picked-done' && picked) {
      app.commit(s =>
        C.completeTask(s, picked.id, C.dayKey(), Date.now(), Number(b.dataset.step) < 0 ? null : Number(b.dataset.step))
      );
      picked = null;
      refresh();
    }
    if (a === 'notes') notes();
    if (a === 'note-archive' || a === 'note-task') {
      const n = extra.notes.find(n => n.id === b.dataset.id);
      if (!n) return;
      if (a === 'note-task')
        app.commit(s => s.tasks.push(C.makeTask({ title: n.text, tier: ADHD ? 'micro' : 'small', steps: [] })));
      n.archived = true;
      saveExtra();
      notes();
      refresh();
    }
    if (a === 'visit') {
      const root = document.getElementById('life-place'),
        name = root.querySelector('h3')?.textContent,
        href = root.querySelector('a')?.href;
      if (name && !extra.visits.some(v => v.name === name)) {
        extra.visits.push({ id: C.uid(), name, url: href, day: C.dayKey() });
        saveExtra();
        refresh();
      }
      b.textContent = '✓ Odkrycie zapisane';
    }
    if (a === 'visits') visits();
    if (a === 'lead') lead(b.dataset.id);
    if (a === 'field') {
      sprint = [];
      const l = radar(app.read().leads, C.dayKey())[0];
      if (l) lead(l.id);
      else dialog('Tryb teren', '<p>Najpierw dodaj kontakt z numerem telefonu i następnym krokiem.</p>');
    }
    if (a === 'sprint') {
      sprint = radar(app.read().leads, C.dayKey())
        .slice(0, 5)
        .map(l => l.id);
      cursor = 0;
      if (sprint.length) lead(sprint[0]);
      else dialog('Sprint', '<p>Dodaj kontakty, aby przygotować kolejkę rozmów.</p>');
    }
    if (a === 'skip-contact') {
      if (++cursor < sprint.length) lead(sprint[cursor]);
      else {
        document.getElementById('companion-dialog').close();
        sprint = [];
      }
    }
    if (a === 'record') record();
  } catch (err) {
    alert(err.message);
  }
});
document.addEventListener('change', async e => {
  const id = e.target.dataset.visitPhoto;
  if (!id || !e.target.files[0]) return;
  try {
    await savePhoto(id, e.target.files[0]);
    visits();
  } catch (err) {
    alert(err.message);
  }
});
const css = document.createElement('style');
css.textContent =
  '.co-hub{display:grid;gap:18px;margin:28px 0}.co-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}.co-lead{display:grid;text-align:left;gap:8px;width:100%;padding:18px;margin:12px 0;border:1px solid #ffffff19;border-radius:14px;background:#ffffff04;color:inherit}.co-lead span,.co-lead small{font-size:12px;color:var(--muted)}.co-funnel{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-top:20px}.co-funnel div{padding:14px 8px;background:#d9bd790e;border-radius:12px;text-align:center}.co-funnel strong{display:block;font-size:25px}.co-funnel small{font-size:9px}.co-garden{display:flex;flex-wrap:wrap;gap:15px;padding:25px 0}.co-garden span{font-size:36px;min-width:40px}.co-garden .seed{opacity:.2}.co-base{background:radial-gradient(ellipse at 80% 0,#a9e0c52b,transparent 80%),var(--panel)}.co-field .btn{min-height:48px;font-size:14px}.co-field textarea{min-height:90px}.co-field audio{max-width:100%}#co-minutes{padding:12px;border-radius:10px;background:var(--panel);color:inherit;border:1px solid #ffffff30}@media(max-width:650px){.co-grid{grid-template-columns:1fr}.co-funnel{grid-template-columns:repeat(3,1fr)}}';
document.head.append(css);
new MutationObserver(() => {
  mount();
  mountTrip();
}).observe(document.querySelector('main'), { childList: true, subtree: true });
document.addEventListener('app-progress', () => queueMicrotask(refresh));
window.addEventListener('storage', e => {
  if (e.key === KEY) {
    try {
      extra = JSON.parse(e.newValue) || { notes: [], visits: [] };
      refresh();
    } catch {}
  }
});
mount();
