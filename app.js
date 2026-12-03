import * as C from './core.js';
import { crmData } from './crm-core.js';
import { decryptBackup, isEncryptedBackup } from './backup-core.js';
import { clientSections, offersView } from './crm-ui.js';
import { createCrmActions } from './crm-actions.js';
import {
  calendarView,
  callButton,
  clientTab,
  clientTabs,
  contactBar,
  reportsView,
  templatesView,
  timelineExtras,
  todaySections
} from './office-ui.js';
import { createOfficeActions } from './office-actions.js';
const KEY = 'agent_empire_v2',
  $ = s => document.querySelector(s),
  esc = s =>
    String(s ?? '').replace(
      /[&<>"']/g,
      c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );
const paths = {
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  phone: 'M8 3H4a1 1 0 0 0-1 1c0 9.4 7.6 17 17 17a1 1 0 0 0 1-1v-4l-5-2-2 2a13 13 0 0 1-6-6l2-2z',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  calendar: 'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16m-11 4h2v2H9z',
  key: 'M14 4a5 5 0 1 1-4 8L3 19v3h4v-3h3v-3l3-3M16 7h.01',
  home: 'm3 11 9-8 9 8M5 10v11h14V10M10 21v-7h4v7',
  building: 'M5 22V6h10v16M15 11h5v11M3 22h19M8 10h4m-4 4h4m-4 4h4M8 2h4v4',
  trophy: 'M7 3h10v7a5 5 0 0 1-10 0zm10 1h4v3a4 4 0 0 1-4 4M7 4H3v3a4 4 0 0 0 4 4m5 4v5m-5 1h10',
  chart: 'M4 20h17M6 16v-4m6 4V8m6 8V3',
  users: 'M9 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M2 21v-2a6 6 0 0 1 12 0v2M17 4a4 4 0 0 1 0 8m1 3a6 6 0 0 1 4 6',
  spark: 'm12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z',
  settings: 'M5 7h14m-9 0V4m0 6V7m-5 5h14m-4 0V9m0 6v-3M5 17h14m-9 0v-3m0 6v-3',
  document: 'M5 2h10l4 4v16H5zm10 0v5h4M8 12h8m-8 4h6',
  plus: 'M12 5v14M5 12h14',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2',
  check: 'm5 12 4 4L19 6'
};
function icon(name) {
  return (
    '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="' + (paths[name] || paths.spark) + '"/></svg>'
  );
}
let state,
  tab = 'today',
  calOffset = 0,
  reportPeriod = 'month',
  leadFilter = 'active',
  search = '',
  notice = '',
  loadFailed = false,
  saveFailed = false,
  toastTimer,
  lastTrigger,
  ringed = null,
  pendingImport = null,
  installPrompt = null;
try {
  const raw = localStorage.getItem(KEY);
  if (raw) state = C.normalize(C.validate(JSON.parse(raw)));
  else {
    state = C.fresh();
    localStorage.setItem(KEY, JSON.stringify(state));
  }
} catch {
  state = C.fresh();
  loadFailed = true;
  notice =
    'Nie udało się odczytać danych. Oryginalny zapis pozostaje nienaruszony. W ustawieniach możesz go pobrać lub wczytać poprawną kopię.';
}
const today = () => C.dayKey(),
  money = n =>
    new Intl.NumberFormat('pl-PL', { style: 'currency', currency: 'PLN', maximumFractionDigits: 2 }).format(n / 100);
function save() {
  if (loadFailed) return false;
  try {
    const raw = JSON.stringify(state);
    if (localStorage.getItem(KEY) !== raw) localStorage.setItem(KEY, raw);
    saveFailed = false;
    if (typeof document.dispatchEvent === 'function') document.dispatchEvent(new Event('app-progress'));
    return true;
  } catch {
    saveFailed = true;
    toast('Nie udało się zapisać danych. Pobierz kopię w ustawieniach.');
    return false;
  }
}
function toast(text) {
  $('#toast').textContent = text;
  $('#toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('#toast').classList.remove('show'), 4500);
}
function act(fn) {
  try {
    fn();
  } catch (e) {
    toast(e.message || 'Nie udało się wykonać działania.');
  }
}
function dateLabel(day) {
  return new Date(day + 'T12:00:00').toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' });
}
function datePill(day) {
  return (
    '<span class="date-pill ' +
    (day < today() ? 'overdue' : '') +
    '">' +
    (day === today() ? 'Dzisiaj' : day < today() ? 'Do kontaktu · ' + dateLabel(day) : dateLabel(day)) +
    '</span>'
  );
}
function officeHeader(title, subtitle, actions = '', agency = '') {
  return (
    '<header class="office-intro' +
    (agency ? ' office-home' : ' office-section-header') +
    '"><div class="office-intro-content">' +
    (agency ? '<p class="office-agency">' + esc(agency) + '</p>' : '') +
    '<h1>' +
    title +
    '</h1>' +
    (subtitle ? '<p class="subtitle">' + subtitle + '</p>' : '') +
    (actions ? '<div class="row wrap office-intro-actions">' + actions + '</div>' : '') +
    '</div></header>'
  );
}
function heading(title, subtitle, action, label) {
  return officeHeader(
    title,
    subtitle,
    action ? '<button class="btn gold" data-action="' + action + '">' + icon('plus') + label + '</button>' : ''
  );
}
function leadCard(lead) {
  const id = esc(lead.id);
  const stage = C.STAGES.find(([key]) => key === lead.stage)[1];
  const role = C.CASE_ROLES[lead.role];
  return (
    '<article class="panel lead-card crm-record-card"><div class="section-head"><span class="stage-badge">' +
    (role ? role + ' · ' : '') +
    stage +
    '</span>' +
    datePill(lead.nextDate) +
    '</div>' +
    '<h3>' +
    esc(lead.name) +
    '</h3><p class="record-facts">' +
    [lead.property, lead.area].filter(Boolean).map(esc).join(' · ') +
    '</p>' +
    '<div class="next-action"><small>NASTĘPNY KROK</small>' +
    esc(lead.nextAction || 'Ustal kolejny krok') +
    '</div>' +
    '<div class="crm-card-actions record-footer"><button class="btn ghost" data-action="client-card" data-id="' +
    id +
    '">Otwórz kartę</button>' +
    '' +
    callButton(lead) +
    '<button class="btn ghost" data-action="log-lead" data-id="' +
    id +
    '">Zapisz wynik</button></div></article>'
  );
}
let crmView = 'leads',
  offerFilter = 'all',
  offerSearch = '';
function pipelineView() {
  const showingOffers = crmView === 'offers';
  const workspace =
    heading('CRM nieruchomości', 'Sprawy klientów, terminy kontaktu i oferty.') +
    '<div class="crm-workspace-bar">' +
    '<button class="btn gold" data-action="' +
    (showingOffers ? 'crm-offer-pick' : 'lead-add') +
    '">' +
    icon('plus') +
    (showingOffers ? 'Nowa oferta' : 'Dodaj lead') +
    '</button></div>';
  if (showingOffers) return workspace + offersView(state, offerFilter, offerSearch);
  const counts = C.STAGES.filter(x => x[0] !== 'lost')
    .map(
      ([id, title]) =>
        '<button class="stage-count filter ' +
        (leadFilter === 'stage:' + id ? 'active' : '') +
        '" data-lead-filter="stage:' +
        id +
        '"><strong>' +
        state.leads.filter(l => !l.archived && l.stage === id).length +
        '</strong>' +
        title +
        '</button>'
    )
    .join('');
  let leads = state.leads.filter(l => (leadFilter === 'archive' ? l.archived : !l.archived));
  if (leadFilter === 'active') leads = leads.filter(l => !['won', 'lost'].includes(l.stage));
  if (['late', 'today', 'later'].includes(leadFilter)) {
    const day = today();
    leads = leads
      .filter(
        l =>
          !['won', 'lost'].includes(l.stage) &&
          (leadFilter === 'late' ? l.nextDate < day : leadFilter === 'today' ? l.nextDate === day : l.nextDate > day)
      )
      .sort((a, b) => a.nextDate.localeCompare(b.nextDate));
  }
  if (leadFilter.startsWith('role:')) leads = leads.filter(l => l.role === leadFilter.slice(5));
  if (leadFilter.startsWith('stage:')) leads = leads.filter(l => l.stage === leadFilter.slice(6));
  if (leadFilter === 'won') leads = leads.filter(l => l.stage === 'won');
  const emails = new Map(crmData(state).profiles.map(profile => [profile.clientId, profile.email]));
  leads = leads.filter(l =>
    [l.name, l.phone, l.area, l.property, emails.get(l.clientId || l.id)]
      .join(' ')
      .toLocaleLowerCase('pl')
      .includes(search.trim().toLocaleLowerCase('pl'))
  );
  const filters = [
    ['active', 'W toku'],
    ['late', 'Zaległe'],
    ['today', 'Dzisiaj'],
    ['later', 'Nadchodzące']
  ];
  const extraFilters = [
    ['all', 'Wszystkie'],
    ['won', 'Zamknięte'],
    ['archive', 'Archiwum']
  ];
  const filterButton = ([id, label]) =>
    '<button class="filter ' +
    (leadFilter === id ? 'active' : '') +
    '" aria-pressed="' +
    (leadFilter === id) +
    '" data-lead-filter="' +
    id +
    '">' +
    label +
    '</button>';
  return (
    workspace +
    '<div class="crm-toolbar"><label class="field">Szukaj kontaktu<input class="search" type="search" placeholder="Nazwisko, telefon, e-mail lub rejon" value="' +
    esc(search) +
    '"></label>' +
    '<div class="crm-quick">' +
    filters.map(filterButton).join('') +
    '</div>' +
    '<details ' +
    (leadFilter.startsWith('stage:') || leadFilter.startsWith('role:') || extraFilters.some(([id]) => id === leadFilter)
      ? 'open'
      : '') +
    '><summary>Więcej filtrów i etapy</summary>' +
    '<div class="filters">' +
    extraFilters
      .concat(Object.entries(C.CASE_ROLES).map(([id, label]) => ['role:' + id, label]))
      .map(filterButton)
      .join('') +
    '</div><div class="pipeline-summary">' +
    counts +
    '</div></details></div>' +
    (leads.length
      ? '<div class="lead-grid crm-record-grid" id="lead-grid">' + leads.map(leadCard).join('') + '</div>'
      : '<section class="panel crm-empty"><h2>Brak kontaktów w tym widoku</h2><p class="subtitle">Dodaj lead lub zmień filtr.</p></section>')
  );
}
function moreView() {
  const stats = C.totals(state, today().slice(0, 7) + '-01', today());
  const p = Math.min(100, (stats.commissionGrosz / (state.settings.monthlyGoal * 100)) * 100);
  const storageStatus = loadFailed
    ? 'Zapis wstrzymany'
    : saveFailed
      ? 'Błąd zapisu'
      : navigator.onLine
        ? ''
        : 'Tryb offline';
  return (
    heading('Więcej', 'Narzędzia biura i ustawienia.') +
    '<div class="office-menu-grid" aria-label="Narzędzia biura">' +
    tabs
      .slice(NAV_COUNT)
      .map(
        ([id, title, symbol]) =>
          '<button class="office-menu-tile" data-tab="' +
          id +
          '">' +
          icon(symbol) +
          '<span>' +
          title +
          '</span></button>'
      )
      .join('') +
    '<button class="office-menu-tile" data-action="office-import">' +
    icon('plus') +
    '<span>Import leadów</span></button><button class="office-menu-tile" data-action="settings">' +
    icon('settings') +
    '<span>Ustawienia</span></button></div>' +
    (storageStatus ? '<p class="notice">' + storageStatus + '</p>' : '') +
    '<div class="office-more-grid">' +
    '<section class="panel money-panel"><div class="section-head"><h2>Prowizje miesiąca</h2>' +
    icon('chart') +
    '</div><div class="money-number">' +
    money(stats.commissionGrosz) +
    '</div><p class="money-caption">Rzeczywiste kwoty wpisane przy zamkniętych transakcjach.' +
    '</p><div class="target-line"><span>Twój cel: ' +
    money(state.settings.monthlyGoal * 100) +
    '</span><span>' +
    Math.round(p) +
    '%</span></div><div class="track"><div class="fill" style="width:' +
    p +
    '%"></div></div><button class="btn text" data-action="log-sale" style="margin-top:12px">Zapisz transakcję ↗</button></section>' +
    '</div>'
  );
}
function caseSummary(lead) {
  const seeker = ['buyer', 'tenant'].includes(lead.role);
  const fields = [
    C.CASE_ROLES[lead.role],
    lead.price && (seeker ? 'Budżet do ' : 'Cena ') + money(lead.price * 100),
    lead.size && (seeker ? 'Od ' : '') + lead.size + ' m²',
    lead.rooms && (seeker ? 'Od ' : '') + lead.rooms + ' pok.'
  ].filter(Boolean);
  return fields.length ? '<p class="subtitle">' + esc(fields.join(' · ')) + '</p>' : '';
}
function caseDetailsForm(lead) {
  const roleOptions = Object.entries(C.CASE_ROLES).map(
    ([id, label]) => '<option value="' + id + '" ' + (lead?.role === id ? 'selected' : '') + '>' + label + '</option>'
  );
  const fields = [
    ['price', 'Cena lub maks. budżet (zł)', 1000000000],
    ['size', 'Metraż lub minimum (m²)', 100000],
    ['rooms', 'Pokoje lub minimum', 100]
  ];
  return (
    '<details ' +
    (lead?.role ? 'open' : '') +
    '><summary>Szczegóły sprawy</summary><label class="field">Rola klienta<select name="role"><option value="">Wybierz rolę</option>' +
    roleOptions.join('') +
    '</select></label>' +
    '<div class="form-grid">' +
    fields
      .map(
        ([name, label, max]) =>
          '<label class="field">' +
          label +
          '<input type="number" inputmode="numeric" min="1" max="' +
          max +
          '" name="' +
          name +
          '" value="' +
          esc(lead?.[name] ?? '') +
          '"></label>'
      )
      .join('') +
    '</div>' +
    '<p class="subtitle">Dla najmu podaj miesięczną kwotę. Do dopasowania używamy nazwy rejonu i rodzaju nieruchomości.</p></details>'
  );
}
function clientCard(id, view = 'overview') {
  const lead = state.leads.find(item => item.id === id);
  if (!lead) return;
  const clientId = lead.clientId || lead.id;
  const cases = state.leads.filter(item => (item.clientId || item.id) === clientId);
  const ids = new Set(cases.map(item => item.id));
  const matches = C.matchingCases(lead, state.leads);
  const matchingPanel = lead.role
    ? '<h3>Pasujące sprawy</h3>' +
      (matches.length
        ? matches
            .map(
              item =>
                '<section class="panel"><button class="btn text" data-action="client-card" data-id="' +
                esc(item.id) +
                '">' +
                esc(item.name + ' · ' + item.property + ' · ' + item.area) +
                '</button>' +
                caseSummary(item) +
                '</section>'
            )
            .join('')
        : '<p>Uzupełnij rejon, rodzaj i kwotę w obu sprawach. Dopasowania uwzględniają też podane minimum metrażu i pokoi.</p>')
    : '';

  const history = state.activities
    .filter(item => ids.has(item.leadId) && !item.voided)
    .map(item => ({
      time: item.time,
      html:
        '<article class="crm-entry"><strong>' +
        esc(C.TYPES[item.type].label) +
        '</strong><small>' +
        esc(item.day) +
        ' · ' +
        esc({ reached: 'Rozmowa', noanswer: 'Brak odpowiedzi', declined: 'Odmowa', done: 'Zapisano' }[item.outcome]) +
        '</small>' +
        (item.note ? '<p class="crm-copy">' + esc(item.note) + '</p>' : '') +
        '</article>'
    }));
  const overview =
    '<div class="row wrap crm-case-actions"><button class="btn" data-action="lead-edit" data-id="' +
    esc(id) +
    '">Edytuj sprawę</button><button class="btn" data-action="case-add" data-id="' +
    esc(id) +
    '">Dodaj sprawę</button><button class="btn" data-action="log-lead" data-id="' +
    esc(id) +
    '">Zapisz kontakt</button></div><h3>Sprawy i nieruchomości</h3>' +
    cases
      .map(
        item =>
          '<section class="panel"><button class="btn text" data-action="client-card" data-id="' +
          esc(item.id) +
          '">' +
          esc(item.property + ' · ' + item.area) +
          '</button>' +
          caseSummary(item) +
          '<p>' +
          esc(C.STAGES.find(([stage]) => stage === item.stage)[1]) +
          ' · ' +
          esc(item.nextDate) +
          ' · ' +
          esc(item.nextAction) +
          '</p><p>' +
          esc(item.notes) +
          '</p></section>'
      )
      .join('') +
    matchingPanel;
  const client = state.leads.find(item => item.id === clientId) || lead;
  const profileEntry = crmData(state).profiles.find(entry => entry.clientId === clientId);
  const fullHistory = history.concat(timelineExtras(state, lead));
  modal(
    client.name,
    contactBar(client, profileEntry) +
      clientSections(state, lead, fullHistory, view, overview, {
        tabs: clientTabs(lead),
        render: section => clientTab(state, lead, section)
      })
  );
}
const OFFICE_TABS = [
  ['today', 'Dziś', 'grid'],
  ['pipeline', 'Klienci', 'users'],
  ['offers', 'Oferty', 'home'],
  ['calendar', 'Kalendarz', 'calendar'],
  ['reports', 'Raporty', 'chart'],
  ['more', 'Więcej', 'settings'],
  ['templates', 'Szablony', 'document'],
  ['portals', 'Portale', 'building']
];
const NAV_COUNT = 6,
  tabs = OFFICE_TABS;
function resolveTab(id) {
  return tabs.some(([key]) => key === id) ? id : 'today';
}
function todayView() {
  const day = today();
  return (
    (notice ? '<div class="notice">' + esc(notice) + '</div>' : '') +
    officeHeader(
      'Dziś',
      '',
      '<button class="btn gold" data-action="lead-add">' +
        icon('plus') +
        'Dodaj lead</button><button class="btn ghost" data-action="office-viewing-add">' +
        icon('calendar') +
        'Zaplanuj prezentację</button>',
      state.settings.agency
    ) +
    '<section class="panel dashboard-weather office-today-weather" id="dashboard-weather" aria-label="Data i pogoda"></section>' +
    todaySections(state, day)
  );
}
function officeCalendarView() {
  return (
    heading('Kalendarz', 'Kontakty, prezentacje i kończące się umowy.', 'office-viewing-add', 'Zaplanuj prezentację') +
    calendarView(state, today(), calOffset)
  );
}
function officeReportsView() {
  return (
    heading('Raporty', 'Lejek, źródła leadów, prezentacje i prowizje.') + reportsView(state, today(), reportPeriod)
  );
}
function officeTemplatesView() {
  return (
    heading(
      'Szablony wiadomości',
      'Gotowe teksty SMS i e-mail z danymi klienta.',
      'office-template-add',
      'Nowy szablon'
    ) + templatesView(state)
  );
}
function render() {
  tab = resolveTab(tab);
  if (document.body.dataset) document.body.dataset.mode = 'office';
  if (tab === 'offers') crmView = 'offers';
  else if (tab === 'pipeline') crmView = 'leads';
  $('#nav').innerHTML = tabs
    .slice(0, NAV_COUNT)
    .map(
      ([id, title, i]) =>
        '<button class="nav-item ' +
        (id === tab || (id === 'more' && tabs.slice(NAV_COUNT).some(item => item[0] === tab)) ? 'active' : '') +
        '" data-tab="' +
        id +
        '" ' +
        (id === tab || (id === 'more' && tabs.slice(NAV_COUNT).some(item => item[0] === tab))
          ? 'aria-current="page"'
          : '') +
        '>' +
        icon(i) +
        '<span>' +
        title +
        '</span></button>'
    )
    .join('');
  $('#main').setAttribute?.('data-view', tab);
  $('#main').innerHTML = {
    portals: () => heading('Portale', 'Strona biura, Facebook i serwisy ogłoszeniowe.'),
    more: moreView,
    today: todayView,
    offers: pipelineView,
    calendar: officeCalendarView,
    reports: officeReportsView,
    templates: officeTemplatesView,
    pipeline: pipelineView
  }[tab]();
  state.lastVisit = today();
  save();
  renderFocus();
}
function modal(title, body) {
  lastTrigger = document.activeElement;
  $('#modal-content').innerHTML =
    '<div class="modal-head"><h2 id="modal-title">' +
    esc(title) +
    '</h2><button class="icon-btn" data-action="close" aria-label="Zamknij">×</button></div>' +
    body;
  if (!$('#modal').open) $('#modal').showModal();
  $('#modal').scrollTop = 0;
}
function close() {
  if ($('#modal').open) $('#modal').close();
  if (lastTrigger?.isConnected) lastTrigger.focus();
}
function leadForm(id, source) {
  const l = state.leads.find(l => l.id === id);
  modal(
    l ? 'Edytuj sprawę' : source ? 'Nowa sprawa klienta' : 'Nowy lead',
    '<form id="lead-form" data-id="' +
      esc(id || '') +
      '" data-client="' +
      esc(source?.clientId || source?.id || '') +
      '"><label class="field">Nazwa lub pseudonim<input name="name" maxlength="100" required value="' +
      esc((l || source)?.name || '') +
      '" placeholder="Np. Właściciel · mieszkanie centrum" autofocus></label><div class="form-grid"><label class="field">Telefon (opcjonalnie)<input name="phone" type="tel" maxlength="40" value="' +
      esc((l || source)?.phone || '') +
      '"></label><label class="field">Rejon<input name="area" maxlength="100" value="' +
      esc(l?.area || 'Łańcut') +
      '"></label></div><div class="form-grid"><label class="field">Nieruchomość<input name="property" maxlength="100" value="' +
      esc(l?.property || 'Mieszkanie') +
      '"></label><label class="field">Etap<select name="stage">' +
      C.STAGES.map(
        ([v, x]) => '<option value="' + v + '" ' + (l?.stage === v ? 'selected' : '') + '>' + x + '</option>'
      ).join('') +
      '</select></label></div><div class="form-grid"><label class="field">Następny kontakt<input name="nextDate" type="date" required value="' +
      esc(l?.nextDate || today()) +
      '"></label><label class="field">Konkretny następny krok<input name="nextAction" maxlength="200" value="' +
      esc(l?.nextAction || 'Wykonaj pierwszy telefon') +
      '"></label></div>' +
      caseDetailsForm(l) +
      '<label class="field">Notatka<textarea name="notes" maxlength="2000" placeholder="Co warto pamiętać przed rozmową?">' +
      esc(l?.notes || '') +
      '</textarea><small>Dane zapisują się na urządzeniu; po włączeniu synchronizacji trafiają też do szyfrowanej chmury. Zapis etapu nie nalicza punktów ani prowizji.</small></label><div class="form-actions">' +
      (l
        ? '<button class="btn danger" type="button" data-action="lead-archive" data-id="' +
          esc(l.id) +
          '">' +
          (l.archived ? 'Przywróć' : 'Archiwizuj') +
          '</button>'
        : '') +
      '<button class="btn gold" type="submit">Zapisz sprawę</button></div></form>'
  );
}
function logForm(type = null, leadId = null) {
  if (!type) {
    modal(
      'Jaki ruch wykonałeś?',
      '<p class="subtitle">Prowizja pojawi się dopiero po wpisaniu transakcji.</p><div class="choice-grid">' +
        Object.entries(C.TYPES)
          .map(
            ([id, t]) =>
              '<button class="choice" data-action="log-type" data-id="' +
              id +
              '">' +
              icon(t.icon) +
              '<strong>' +
              t.label +
              '</strong>' +
              '</button>'
          )
          .join('') +
        '</div>'
    );
    return;
  }
  const t = C.TYPES[type],
    lead = state.leads.find(l => l.id === leadId);
  modal(
    type === 'call' ? 'Zapisz wynik telefonu' : t.label + ' — dobry ruch.',
    '<form id="activity-form" data-type="' +
      type +
      '" data-token="' +
      C.uid() +
      '"><label class="field">Kontakt' +
      (type === 'sale' ? ' (wymagany)' : '') +
      '<select name="leadId" ' +
      (type === 'sale' ? 'required' : '') +
      '><option value="">' +
      (type === 'sale' ? 'Wybierz kontakt' : 'Bez przypisania — opiszę działanie') +
      '</option>' +
      state.leads
        .filter(l => !l.archived)
        .map(
          l =>
            '<option value="' + esc(l.id) + '" ' + (leadId === l.id ? 'selected' : '') + '>' + esc(l.name) + '</option>'
        )
        .join('') +
      '</select></label>' +
      (type === 'call'
        ? '<label class="field">Wynik telefonu<select name="outcome"><option value="reached">Odebrał</option><option value="noanswer">Nie odebrał</option><option value="callback">Oddzwoni</option><option value="declined">Odmowa</option></select></label>'
        : '') +
      (type === 'sale'
        ? '<label class="field">Rzeczywista prowizja z tej transakcji (zł)<input name="commission" type="number" min="0" max="10000000" step=".01" required placeholder="Np. 8500"><small>Wpisz uzgodnioną kwotę. To nie jest prognoza ani żeton gry.</small></label>'
        : '') +
      '<label class="field">Krótki opis<input name="note" maxlength="300" placeholder="' +
      (lead ? 'Np. właściciel potwierdził termin' : 'Np. telefon w sprawie mieszkania w centrum') +
      '"><small>Wymagany, jeśli nie przypisujesz kontaktu.</small></label><label class="field">Data wykonania<input name="day" type="date" required max="' +
      today() +
      '" value="' +
      today() +
      '"></label>' +
      (type === 'call'
        ? '<div class="row wrap followup-shortcuts" aria-label="Szybki termin kontaktu"><button type="button" class="btn ghost" data-action="followup-date" data-id="1">Jutro</button><button type="button" class="btn ghost" data-action="followup-date" data-id="3">Za 3 dni</button><button type="button" class="btn ghost" data-action="followup-date">Wybierz datę</button></div>'
        : '') +
      (type !== 'sale'
        ? '<div class="form-grid"><label class="field">Następny kontakt (opcjonalnie)<input name="nextDate" type="date" value="' +
          esc(lead?.nextDate || '') +
          '"></label><label class="field">Następny krok<input name="nextAction" maxlength="200" value="' +
          esc(lead?.nextAction || '') +
          '" placeholder="Np. wysłać propozycję spotkania"></label></div>'
        : '') +
      '<div class="form-actions"><button class="btn" type="button" data-action="close">Anuluj</button><button class="btn gold" type="submit">Zapisz wykonane działanie</button></div></form>'
  );
}
function settings() {
  modal(
    'Ustawienia biura',
    '<form id="settings-form"><div class="form-grid"><label class="field">Imię<input name="name" maxlength="40" value="' +
      esc(state.settings.name) +
      '"></label><label class="field">Biuro<input name="agency" maxlength="50" value="' +
      esc(state.settings.agency) +
      '"></label></div><div class="form-grid"><label class="field">Cel prowizji / miesiąc (zł)<input name="monthlyGoal" type="number" min="1" max="10000000" step="1" required value="' +
      state.settings.monthlyGoal +
      '"></label></div>' +
      '<div class="form-actions"><button class="btn gold" type="submit">Zapisz ustawienia</button></div></form><hr style="border:0;border-top:1px solid var(--line);margin:24px 0"><button class="btn ghost" data-action="notifications" style="width:100%;margin-bottom:20px">Powiadomienia i przypomnienia</button><h3>Kopia danych</h3><p class="subtitle">Kontakty i historia są lokalne. Eksportuj kopię, zanim zmienisz urządzenie lub wyczyścisz przeglądarkę. Kopia zawiera dane CRM i linki do dokumentów. Załączone pliki pobierz osobno z kart klientów.</p><div class="row wrap" style="margin-top:14px"><button class="btn" data-action="export">↓ Pobierz kopię (bez hasła)</button><button class="btn" data-action="import">↑ Wczytaj kopię</button>' +
      (loadFailed ? '<button class="btn danger" data-action="raw-export">Pobierz oryginalny zapis</button>' : '') +
      '</div><input id="import-file" type="file" accept=".json,application/json" hidden><p class="subtitle tiny">Instalacja na iPhonie: Safari → Udostępnij → Do ekranu początkowego. Offline działa po pierwszym pełnym otwarciu.</p>' +
      (installPrompt
        ? '<button class="btn ghost" style="margin-top:12px" data-action="install">Zainstaluj aplikację</button>'
        : '') +
      '<p class="subtitle tiny">Prowizje są Twoimi wpisami, bez integracji z bankiem lub CRM.</p>'
  );
}
function renderFocus() {
  const f = state.focus,
    bar = $('#focus-bar');
  bar.hidden = !f;
  if (!f) return;
  const left = C.remaining(f),
    seconds = Math.ceil(left / 1000),
    text = String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
  document.title = left === 0 ? 'Blok zakończony — ATRIA CRM' : text + ' — ATRIA CRM';
  const sig = [f.id, f.paused, left === 0].join('|');
  if (bar.dataset.sig === sig && bar.querySelector('.focus-time')) {
    bar.querySelector('.focus-time').textContent = text;
    return;
  }
  bar.dataset.sig = sig;
  bar.innerHTML =
    '<span class="focus-time" role="timer">' +
    text +
    '</span><div class="focus-caption"><strong>' +
    (left === 0 ? 'Blok zakończony.' : 'Blok akwizycji') +
    '</strong><small>' +
    (f.paused ? 'Pauza. Wracasz, kiedy chcesz.' : 'Jeden kontakt. Potem następny.') +
    '</small></div>' +
    (left === 0
      ? '<button class="btn small gold" data-action="focus-finish">Gotowe</button>'
      : '<button class="btn small" data-action="focus-pause">' + (f.paused ? 'Wznów' : 'Pauza') + '</button>') +
    '<button class="icon-btn" data-action="focus-stop" aria-label="Zakończ blok">×</button>';
  if (left === 0 && ringed !== f.id) {
    ringed = f.id;
    toast('Blok skończony. Zapisz wykonane działania i zrób przerwę.');
  }
}
function download(raw, name) {
  const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' })),
    a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function rawBackup() {
  return (
    localStorage.getItem(KEY) ||
    JSON.stringify(
      {
        realestate_agent: localStorage.getItem('realestate_agent'),
        realestate_quests: localStorage.getItem('realestate_quests')
      },
      null,
      2
    )
  );
}
function offerImport(data) {
  pendingImport = C.normalize(C.validate(data));
  modal(
    'Wczytać tę kopię?',
    '<p class="subtitle">Zastąpi aktualne dane: ' +
      pendingImport.leads.length +
      ' kontaktów i ' +
      pendingImport.activities.length +
      ' działań. Najpierw pobierzemy obecną kopię bezpieczeństwa.</p><div class="form-actions"><button class="btn" data-action="close">Anuluj</button><button class="btn gold" data-action="import-confirm">Wczytaj kopię</button></div>'
  );
}
let encryptedImport = null;
function askImportPassword(envelope) {
  encryptedImport = envelope;
  modal(
    'Kopia jest zaszyfrowana',
    '<form id="import-password-form"><label class="field">Hasło do kopii<input name="password" type="password" autocomplete="current-password" required autofocus></label><p class="subtitle" id="import-password-error" role="alert" hidden></p><div class="form-actions"><button class="btn" type="button" data-action="close">Anuluj</button><button class="btn gold" type="submit">Odszyfruj</button></div></form>'
  );
}
function commitState(update) {
  if (loadFailed) throw Error('Najpierw odzyskaj oryginalny zapis w ustawieniach.');
  const previous = state,
    next = structuredClone(state);
  update(next);
  C.validate(next);
  state = next;
  if (!save()) {
    state = previous;
    throw Error('Nie udało się zapisać danych.');
  }
  render();
}
const officeActions = createOfficeActions({
  getState: () => state,
  commit: commitState,
  modal,
  close,
  clientCard,
  toast,
  logForm
});
const crmActions = createCrmActions({
  getState: () => state,
  uid: C.uid,
  modal,
  clientCard,
  toast,
  commit(update) {
    const previous = state,
      next = structuredClone(state);
    update(next);
    C.validate(next);
    state = next;
    if (!save()) {
      state = previous;
      throw Error('Nie udało się zapisać danych CRM.');
    }
    render();
  }
});
document.addEventListener('click', e => {
  const button = e.target.closest('button');
  if (!button) return;
  act(() => {
    if (button.dataset.tab) {
      tab = button.dataset.tab;
      if (button.dataset.queue) {
        leadFilter = button.dataset.queue;
        crmView = 'leads';
      }
      render();
      $('#main').focus();
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    if (button.dataset.leadFilter) {
      leadFilter = button.dataset.leadFilter;
      render();
      return;
    }
    const action = button.dataset.action,
      id = button.dataset.id;
    if (action === 'crm-view') {
      crmView = id;
      tab = id === 'offers' ? 'offers' : 'pipeline';
      render();
      document.querySelector('[data-action=crm-view][aria-pressed=true]')?.focus();
      return;
    }
    if (action?.startsWith('crm-')) {
      crmActions.onAction(action, id).catch(error => toast(error.message));
      return;
    }
    if (action === 'office-cal-shift') {
      calOffset = Number(id) || 0;
      render();
      return;
    }
    if (action === 'office-period') {
      reportPeriod = id;
      render();
      return;
    }
    if (action?.startsWith('office-')) {
      Promise.resolve()
        .then(() => officeActions.onAction(action, id, button))
        .catch(error => toast(error.message));
      return;
    }
    switch (action) {
      case 'close':
        close();
        break;
      case 'settings':
        settings();
        break;
      case 'lead-add':
        leadForm();
        break;
      case 'client-card':
        clientCard(id, button.dataset.section);
        break;
      case 'client-view':
        clientCard(id, button.dataset.section);
        $('#modal-content [aria-pressed=true]')?.focus();
        break;
      case 'case-add':
        leadForm(
          null,
          state.leads.find(item => item.id === id)
        );
        break;
      case 'lead-edit':
        leadForm(id);
        break;
      case 'lead-archive': {
        const l = state.leads.find(l => l.id === id);
        l.archived = !l.archived;
        save();
        close();
        render();
        toast(l.archived ? 'Kontakt w archiwum. Możesz go przywrócić.' : 'Kontakt przywrócony.');
        break;
      }
      case 'log':
        logForm();
        break;
      case 'log-call':
        logForm('call');
        break;
      case 'log-sale':
        logForm('sale');
        break;
      case 'log-type':
        logForm(id);
        break;
      case 'followup-date': {
        const field = button.form?.elements.nextDate;
        if (!field) break;
        if (id) {
          const date = new Date();
          date.setHours(12, 0, 0, 0);
          date.setDate(date.getDate() + Number(id));
          field.value = C.dayKey(date);
        } else {
          field.focus();
          try {
            field.showPicker?.();
          } catch {}
        }
        break;
      }
      case 'log-lead':
        logForm('call', id);
        break;
      case 'activity-undo':
        modal(
          'Cofnąć ten wpis?',
          '<p class="subtitle">Wpis i wpisana prowizja znikną z raportów. Etap kontaktu pozostanie do ręcznej korekty.</p><div class="form-actions"><button class="btn" data-action="close">Anuluj</button><button class="btn ghost" data-action="activity-undo-confirm" data-id="' +
            esc(id) +
            '">Cofnij wpis</button></div>'
        );
        break;
      case 'activity-undo-confirm':
        C.undoActivity(state, id);
        save();
        close();
        render();
        toast('Wpis cofnięty. Jeśli potrzeba, popraw etap kontaktu.');
        break;
      case 'focus':
        if (state.focus) {
          toast('Twój blok już trwa. Timer jest na dole.');
          break;
        }
        modal(
          'Odkładamy rozpraszacze.',
          '<p class="subtitle">Wybierz blok. Działania zapisujesz osobno — sam czas nie daje punktów.</p><div class="choice-grid">' +
            [5, 15, 25, 45]
              .map(
                n =>
                  '<button class="choice" data-action="focus-start" data-id="' +
                  n +
                  '">' +
                  icon('clock') +
                  '<strong>' +
                  n +
                  ' minut</strong><small>' +
                  (n === 5 ? 'Pierwszy ruch.' : 'Telefony i follow-upy.') +
                  '</small></button>'
              )
              .join('') +
            '</div>'
        );
        break;
      case 'focus-start':
        C.startFocus(state, Number(id));
        save();
        close();
        renderFocus();
        break;
      case 'focus-pause':
        C.pauseFocus(state);
        save();
        renderFocus();
        break;
      case 'focus-stop':
        modal(
          'Zakończyć blok?',
          '<p class="subtitle">Zapisane działania zostają. Nie ma kary za przerwę.</p><div class="form-actions"><button class="btn" data-action="close">Wracam do bloku</button><button class="btn ghost" data-action="focus-finish">Zakończ blok</button></div>'
        );
        break;
      case 'focus-finish':
        state.focus = null;
        save();
        close();
        render();
        document.title = 'ATRIA CRM · Biuro nieruchomości';
        toast('Blok zakończony. Zapisz działania, których jeszcze nie dodałeś.');
        break;
      case 'export':
        download(JSON.stringify(state, null, 2), 'atria-crm-kopia-' + today() + '.json');
        break;
      case 'raw-export':
        download(rawBackup(), 'atria-crm-oryginalny-zapis.json');
        break;
      case 'import':
        $('#import-file').click();
        break;
      case 'import-confirm':
        if (pendingImport) {
          download(rawBackup(), 'atria-crm-przed-importem-' + today() + '.json');
          localStorage.setItem(KEY, JSON.stringify(pendingImport));
          state = pendingImport;
          pendingImport = null;
          loadFailed = false;
          saveFailed = false;
          notice = 'Kopia wczytana.';
          close();
          render();
          toast('Dane przywrócone.');
        }
        break;
      case 'install':
        installPrompt?.prompt();
        installPrompt = null;
        break;
    }
  });
});
document.addEventListener('input', e => {
  if (e.target.matches('.search')) {
    if (crmView === 'offers') offerSearch = e.target.value;
    else search = e.target.value;
    const value = e.target.selectionStart;
    render();
    const input = $('.search');
    input?.focus();
    input?.setSelectionRange(value, value);
  }
});
document.addEventListener('change', e => {
  try {
    if (officeActions.onChange(e.target)) return;
  } catch (error) {
    toast(error.message);
    if (e.target.type === 'checkbox') e.target.checked = !e.target.checked;
    return;
  }
  if (e.target.name === 'offer-status-filter') {
    offerFilter = e.target.value;
    render();
    document.querySelector('[name=offer-status-filter]')?.focus();
  }
  if (e.target.id === 'import-file') {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 15000000) {
      toast('Kopia jest za duża. Maksymalnie 15 MB.');
      return;
    }
    e.target.value = '';
    file
      .text()
      .then(raw =>
        act(() => {
          const parsed = JSON.parse(raw);
          if (isEncryptedBackup(parsed)) askImportPassword(parsed);
          else offerImport(parsed);
        })
      )
      .catch(() => toast('Nie udało się odczytać pliku.'));
  }
});
document.addEventListener('submit', e => {
  if (e.target.id?.startsWith('office-') && e.target.id !== 'office-compose-form') {
    e.preventDefault();
    if (e.target.dataset.saving) return;
    e.target.dataset.saving = 'true';
    officeActions
      .onSubmit(e.target)
      .catch(error => toast(error.message))
      .finally(() => {
        delete e.target.dataset.saving;
      });
    return;
  }
  if (e.target.id === 'office-compose-form') {
    e.preventDefault();
    return;
  }
  if (['crm-record-form', 'crm-pick-form'].includes(e.target.id)) {
    e.preventDefault();
    const submit = e.target.querySelector('[type=submit]');
    if (e.target.dataset.saving) return;
    e.target.dataset.saving = 'true';
    if (submit) submit.disabled = true;
    crmActions
      .onSubmit(e.target)
      .catch(error => toast(error.message))
      .finally(() => {
        delete e.target.dataset.saving;
        if (submit) submit.disabled = false;
      });
    return;
  }
  if (e.target.id === 'import-password-form') {
    e.preventDefault();
    const password = String(new FormData(e.target).get('password'));
    decryptBackup(encryptedImport, password)
      .then(text => {
        encryptedImport = null;
        offerImport(JSON.parse(text));
      })
      .catch(error => {
        const box = $('#import-password-error');
        box.textContent = error.message;
        box.hidden = false;
      });
    return;
  }
  if (!['lead-form', 'activity-form', 'settings-form'].includes(e.target.id)) return;
  e.preventDefault();
  act(() => {
    const form = e.target,
      data = new FormData(form),
      values = Object.fromEntries(data);
    if (form.id === 'lead-form') {
      const next = structuredClone(state),
        lead = C.makeLead(values);
      const old = next.leads.find(item => item.id === form.dataset.id);
      if (form.dataset.id && !old) throw Error('Sprawa klienta jest niedostępna.');
      const clientId = old?.clientId || old?.id || form.dataset.client || lead.id;
      if (old) {
        for (const key of ['role', 'price', 'size', 'rooms']) delete old[key];
        Object.assign(old, lead, { id: old.id, createdAt: old.createdAt, archived: old.archived });
      } else {
        if (form.dataset.client) lead.clientId = clientId;
        next.leads.push(lead);
      }
      for (const item of next.leads.filter(item => (item.clientId || item.id) === clientId)) {
        item.name = lead.name;
        item.phone = lead.phone;
      }
      C.validate(next);
      const previous = state;
      state = next;
      if (!save()) {
        state = previous;
        return;
      }
      render();
      clientCard(old?.id || lead.id);
      toast('Sprawa zapisana.');
    }
    if (form.id === 'activity-form') {
      if (form.dataset.type === 'call' && values.outcome === 'callback') {
        values.outcome = 'reached';
        values.note = ('Klient oddzwoni. ' + values.note.trim()).trim();
      }
      const a = C.logActivity(state, { ...values, id: form.dataset.token, type: form.dataset.type });
      if (a) {
        save();
        close();
        render();
        toast('Zapisano w historii.');
      }
    }
    if (form.id === 'settings-form') {
      const next = {
        name: String(values.name || '')
          .trim()
          .slice(0, 40),
        agency: String(values.agency || '')
          .trim()
          .slice(0, 50),
        monthlyGoal: Number(values.monthlyGoal)
      };
      C.validate({ ...state, settings: next });
      state.settings = next;
      save();
      close();
      render();
      toast('Ustawienia zapisane.');
    }
  });
});
$('#modal').addEventListener('click', e => {
  if (e.target === $('#modal')) {
    const r = $('#modal').getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
  }
});
window.addEventListener('online', render);
window.addEventListener('offline', render);
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  installPrompt = e;
});
window.addEventListener('storage', e => {
  if (e.key === KEY && e.newValue)
    act(() => {
      state = C.normalize(C.validate(JSON.parse(e.newValue)));
      close();
      render();
      toast('Dane odświeżone z drugiej karty.');
    });
});
let lastDay = today();
setInterval(() => {
  renderFocus();
  if (lastDay !== today()) {
    lastDay = today();
    render();
  }
}, 1000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    renderFocus();
    if (lastDay !== today()) {
      lastDay = today();
      render();
    }
  }
});
render();
function offlineReady() {
  try {
    if (localStorage.getItem('atria_offline_notice')) return;
    localStorage.setItem('atria_offline_notice', '1');
  } catch {}
  toast('ATRIA CRM działa teraz także offline.');
}
if ('serviceWorker' in navigator && location.protocol !== 'file:')
  navigator.serviceWorker
    .register('./sw.js')
    .then(reg => {
      if (navigator.serviceWorker.controller) return;
      if (reg.active) offlineReady();
      else
        reg.addEventListener('updatefound', () =>
          reg.installing?.addEventListener('statechange', e => {
            if (e.target.state === 'activated') offlineReady();
          })
        );
    })
    .catch(() => toast('Tryb offline chwilowo niedostępny. Zapis lokalny nadal działa.'));
