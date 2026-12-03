import { validateCrm } from './crm-core.js';
import { validateOffice } from './office-core.js';
export const VERSION = 2;
export const TYPES = {
  call: { label: 'Telefon', short: 'Telefony', icon: 'phone' },
  followup: { label: 'Follow-up', short: 'Follow-upy', icon: 'arrow' },
  meeting: { label: 'Spotkanie', short: 'Spotkania', icon: 'calendar' },
  mandate: { label: 'Pozyskana umowa', short: 'Umowy', icon: 'key' },
  listing: { label: 'Publikacja oferty', short: 'Oferty', icon: 'home' },
  sale: { label: 'Zamknięta transakcja', short: 'Transakcje', icon: 'trophy' }
};
export const STAGES = [
  ['new', 'Nowy kontakt'],
  ['contacted', 'Po rozmowie'],
  ['meeting', 'Spotkanie'],
  ['mandate', 'Umowa'],
  ['listed', 'Oferta'],
  ['won', 'Zamknięty'],
  ['lost', 'Odłożony']
];
export function uid() {
  return globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
}
export function dayKey(time = Date.now()) {
  const d = new Date(time);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
export function isDay(s) {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && dayKey(new Date(s + 'T12:00:00')) === s;
}
export function offsetDay(day, n) {
  const d = new Date(day + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return dayKey(d);
}
export function fresh(now = Date.now()) {
  return {
    version: 2,
    createdAt: now,
    settings: { name: 'Adrian', agency: 'ATRIA', monthlyGoal: 10000 },
    leads: [],
    activities: [],
    focus: null,
    lastVisit: dayKey(now)
  };
}
export const CASE_ROLES = { buyer: 'Kupujący', seller: 'Sprzedający', tenant: 'Najemca', landlord: 'Wynajmujący' };
export function caseDetails(input) {
  const details = {};
  if (Object.hasOwn(CASE_ROLES, input.role)) details.role = input.role;
  for (const [key, max] of [
    ['price', 1000000000],
    ['rooms', 100],
    ['size', 100000]
  ]) {
    if (input[key] === '' || input[key] == null) continue;
    const value = Number(input[key]);
    if (!Number.isSafeInteger(value) || value < 1 || value > max) throw Error('Sprawdź kwotę, metraż i liczbę pokoi.');
    details[key] = value;
  }
  return details;
}
export function matchingCases(lead, leads) {
  if (lead.archived || ['won', 'lost'].includes(lead.stage)) return [];
  const normalize = value => value.trim().toLocaleLowerCase('pl');
  return leads.filter(other => {
    if (other.id === lead.id || other.archived || ['won', 'lost'].includes(other.stage)) return false;
    const [buyer, offer] = ['buyer', 'tenant'].includes(lead.role) ? [lead, other] : [other, lead];
    const offerRole = { buyer: 'seller', tenant: 'landlord' }[buyer.role];
    return (
      !!offerRole &&
      offer.role === offerRole &&
      buyer.price > 0 &&
      offer.price > 0 &&
      offer.price <= buyer.price &&
      !!buyer.area.trim() &&
      normalize(buyer.area) === normalize(offer.area) &&
      normalize(buyer.property) === normalize(offer.property) &&
      (!buyer.rooms || offer.rooms >= buyer.rooms) &&
      (!buyer.size || offer.size >= buyer.size)
    );
  });
}
export function makeLead(input, now = Date.now()) {
  const name = String(input.name || '')
    .trim()
    .slice(0, 100);
  if (!name) throw Error('Nadaj kontaktowi nazwę lub pseudonim.');
  const stage = STAGES.some(s => s[0] === input.stage) ? input.stage : 'new';
  if (input.nextDate && !isDay(input.nextDate)) throw Error('Wybierz poprawną datę kontaktu.');
  return {
    ...caseDetails(input),
    id: uid(),
    name,
    phone: String(input.phone || '')
      .trim()
      .slice(0, 40),
    area: String(input.area || 'Łańcut')
      .trim()
      .slice(0, 100),
    property: String(input.property || 'Mieszkanie')
      .trim()
      .slice(0, 100),
    stage,
    nextDate: input.nextDate || dayKey(now),
    nextAction: String(input.nextAction || 'Wykonaj pierwszy telefon')
      .trim()
      .slice(0, 200),
    notes: String(input.notes || '')
      .trim()
      .slice(0, 2000),
    createdAt: now,
    archived: false
  };
}
export function logActivity(s, input, now = Date.now()) {
  if (!Object.hasOwn(TYPES, input.type)) throw Error('Wybierz rodzaj działania.');
  if (input.id && s.activities.some(a => a.id === input.id)) return null;
  const lead = input.leadId ? s.leads.find(l => l.id === input.leadId && !l.archived) : null;
  if (input.leadId && !lead) throw Error('Ten kontakt nie jest dostępny.');
  const note = String(input.note || '')
    .trim()
    .slice(0, 300);
  if (!lead && !note) throw Error('Wybierz kontakt albo krótko opisz, co zrobiłeś.');
  const date = input.day || dayKey(now);
  if (!isDay(date) || date > dayKey(now)) throw Error('Nie zapisujemy przyszłej aktywności jako wykonanej.');
  if (input.type === 'sale' && !lead) throw Error('Przypisz transakcję do kontaktu.');
  if (
    lead &&
    ['sale', 'mandate', 'listing'].includes(input.type) &&
    s.activities.some(a => !a.voided && a.type === input.type && a.leadId === lead.id)
  )
    throw Error('Ten etap został już zapisany dla tego kontaktu.');
  const commission = input.type === 'sale' ? Number(input.commission) : 0;
  if (
    !Number.isFinite(commission) ||
    commission < 0 ||
    commission > 10000000 ||
    (Math.round(commission * 100) !== commission * 100 &&
      Math.abs(Math.round(commission * 100) - commission * 100) > 0.00001)
  )
    throw Error('Wpisz prowizję w zł, maksymalnie dwa miejsca po przecinku.');
  if (input.nextDate && !isDay(input.nextDate)) throw Error('Nieprawidłowa data następnego kroku.');
  const a = {
    id: input.id || uid(),
    type: input.type,
    leadId: lead?.id || null,
    leadName: lead?.name || '',
    note,
    day: date,
    time: now,
    outcome:
      input.type === 'call'
        ? input.outcome === 'reached'
          ? 'reached'
          : input.outcome === 'declined'
            ? 'declined'
            : 'noanswer'
        : 'done',
    commissionGrosz: Math.round(commission * 100),
    voided: false
  };
  s.activities.push(a);
  if (lead) {
    const stage = { meeting: 'meeting', mandate: 'mandate', listing: 'listed', sale: 'won' }[a.type];
    if (stage) lead.stage = stage;
    else if (a.type === 'call' && a.outcome === 'reached' && lead.stage === 'new') lead.stage = 'contacted';
    if (input.nextDate) lead.nextDate = input.nextDate;
    if (input.nextAction) lead.nextAction = String(input.nextAction).trim().slice(0, 200);
  }
  return a;
}
export function totals(s, from, to = from) {
  const a = s.activities.filter(a => !a.voided && a.day >= from && a.day <= to);
  const count = type => a.filter(x => x.type === type).length;
  return {
    calls: count('call'),
    conversations: a.filter(x => x.type === 'call' && x.outcome === 'reached').length,
    meetings: count('meeting'),
    mandates: count('mandate'),
    listings: count('listing'),
    sales: count('sale'),
    followups: count('followup'),
    commissionGrosz: a.reduce((n, x) => n + x.commissionGrosz, 0)
  };
}
export function undoActivity(s, id) {
  const a = s.activities.find(a => a.id === id && !a.voided);
  if (!a) throw Error('Nie ma takiego wpisu.');
  a.voided = true;
  // Stages are editable planning data; undoing a log does not silently move the pipeline.
}
// Fields of the removed game layer. Old backups and synced snapshots may still carry them.
const REMOVED_KEYS = ['tasks', 'claims', 'purchases', 'rewards', 'upgrades', 'buildings', 'legacy'];
const REMOVED_SETTINGS = ['calls', 'conversations', 'meetings', 'bold', 'sound', 'motion', 'game'];
export function normalize(s) {
  if (!s || typeof s !== 'object') return s;
  for (const key of REMOVED_KEYS) delete s[key];
  if (s.settings) for (const key of REMOVED_SETTINGS) delete s.settings[key];
  return s;
}
export function dueLeads(s, day = dayKey()) {
  return s.leads
    .filter(l => !l.archived && !['won', 'lost'].includes(l.stage) && l.nextDate && l.nextDate <= day)
    .sort((a, b) => a.nextDate.localeCompare(b.nextDate) || a.createdAt - b.createdAt);
}
export function startFocus(s, minutes, now = Date.now()) {
  if (s.focus) throw Error('Blok akwizycji już trwa.');
  if (![5, 15, 25, 45].includes(minutes)) throw Error('Nieprawidłowy czas.');
  s.focus = {
    id: uid(),
    duration: minutes * 60000,
    remaining: minutes * 60000,
    endAt: now + minutes * 60000,
    paused: false
  };
}
export function remaining(f, now = Date.now()) {
  return !f ? 0 : f.paused ? f.remaining : Math.max(0, f.endAt - now);
}
export function pauseFocus(s, now = Date.now()) {
  const f = s.focus;
  if (!f) return;
  if (f.paused) {
    f.endAt = now + f.remaining;
    f.paused = false;
  } else {
    f.remaining = remaining(f, now);
    f.paused = true;
  }
}
export function validate(s) {
  const fail = () => {
      throw Error('Nieprawidłowa kopia danych ATRIA CRM.');
    },
    str = (v, n) => typeof v === 'string' && v.length <= n,
    int = (v, max = 10000000) => Number.isSafeInteger(v) && v >= 0 && v <= max;
  if (!s || s.version !== VERSION || !s.settings) fail();
  for (const key of ['leads', 'activities']) if (!Array.isArray(s[key]) || s[key].length > 100000) fail();
  if (
    !str(s.settings.name, 40) ||
    !str(s.settings.agency, 50) ||
    !int(s.settings.monthlyGoal, 10000000) ||
    s.settings.monthlyGoal < 1
  )
    fail();
  const ids = new Set(),
    leadIds = new Set(),
    checks = x => {
      if (!str(x.id, 100) || !x.id || ids.has(x.id)) fail();
      ids.add(x.id);
    };
  for (const l of s.leads) {
    checks(l);
    leadIds.add(l.id);
    if (
      !str(l.name, 100) ||
      !l.name.trim() ||
      !str(l.phone, 40) ||
      !str(l.area, 100) ||
      !str(l.property, 100) ||
      !str(l.nextAction, 200) ||
      !str(l.notes, 2000) ||
      !STAGES.some(x => x[0] === l.stage) ||
      !isDay(l.nextDate) ||
      typeof l.archived !== 'boolean' ||
      !Number.isFinite(l.createdAt)
    )
      fail();
  }
  for (const lead of s.leads) {
    const details = caseDetails(lead);
    for (const key of ['role', 'price', 'rooms', 'size']) if (lead[key] !== details[key]) fail();
  }
  for (const lead of s.leads)
    if (lead.clientId !== undefined && (!leadIds.has(lead.clientId) || lead.clientId === lead.id)) fail();
  validateCrm(s.crm, s.leads);
  validateOffice(s.office, s.leads, s.crm);
  const milestones = new Set();
  for (const a of s.activities) {
    checks(a);
    if (
      !Object.hasOwn(TYPES, a.type) ||
      !(a.leadId === null || leadIds.has(a.leadId)) ||
      !str(a.leadName, 100) ||
      !str(a.note, 300) ||
      !isDay(a.day) ||
      !Number.isFinite(a.time) ||
      !['reached', 'declined', 'noanswer', 'done'].includes(a.outcome) ||
      !int(a.commissionGrosz, 1000000000) ||
      typeof a.voided !== 'boolean'
    )
      fail();
    if (a.type !== 'sale' && a.commissionGrosz !== 0) fail();
    if (['sale', 'mandate', 'listing'].includes(a.type) && a.leadId && !a.voided) {
      const key = a.leadId + ':' + a.type;
      if (milestones.has(key)) fail();
      milestones.add(key);
    }
  }
  if (s.focus) {
    const f = s.focus;
    if (
      !str(f.id, 100) ||
      ![300000, 900000, 1500000, 2700000].includes(f.duration) ||
      !Number.isFinite(f.remaining) ||
      f.remaining < 0 ||
      f.remaining > f.duration ||
      !Number.isFinite(f.endAt) ||
      typeof f.paused !== 'boolean'
    )
      fail();
  }
  return s;
}
