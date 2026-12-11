'use strict';
/* Trio: Reminders + Notes + Calendar in one app.
   Everything is saved on this device (IndexedDB). The three parts share one data store,
   so a change in one place shows up everywhere straight away. */

// ---------------------------------------------------------------- helpers
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const pad = n => String(n).padStart(2, '0');
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const pYMD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const todayStr = () => ymd(new Date());
const hm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const toDT = (date, time) => { const d = pYMD(date); if (time) { const [h, m] = time.split(':').map(Number); d.setHours(h, m, 0, 0); } return d; };
const dtStr = d => `${ymd(d)}T${hm(d)}`;
const dayDiff = (a, b) => Math.round((pYMD(a) - pYMD(b)) / 864e5);
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = !!navigator.standalone || matchMedia('(display-mode: standalone)').matches;

function fmtTime(t) { if (!t) return ''; return toDT('2000-01-01', t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }
function fmtHour(h) { const d = new Date(2000, 0, 1, h); return d.toLocaleTimeString([], { hour: 'numeric' }); }
function fmtDay(s) {
  const diff = dayDiff(s, todayStr());
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  const d = pYMD(s);
  if (diff > 1 && diff < 7) return d.toLocaleDateString([], { weekday: 'long' });
  const o = { weekday: 'short', day: 'numeric', month: 'short' };
  if (d.getFullYear() !== new Date().getFullYear()) o.year = 'numeric';
  return d.toLocaleDateString([], o);
}
const fmtLong = s => pYMD(s).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
const fmtFull = ms => new Date(ms).toLocaleString([], { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' });
function fmtStamp(ms) {
  const d = new Date(ms), diff = dayDiff(todayStr(), ymd(d));
  if (diff === 0) return fmtTime(hm(d));
  if (diff === 1) return 'Yesterday';
  if (diff < 7) return d.toLocaleDateString([], { weekday: 'long' });
  return d.toLocaleDateString([], { day: 'numeric', month: 'numeric', year: '2-digit' });
}

const COLORS = { red: '#ff3b30', orange: '#ff9500', yellow: '#ffcc00', green: '#34c759', teal: '#30b0c7', blue: '#007aff', indigo: '#5856d6', purple: '#af52de', pink: '#ff2d55', brown: '#a2845e', gray: '#8e8e93' };
const col = c => COLORS[c] || COLORS.blue;
const LIST_ICONS = ['📋', '🛒', '🏠', '💼', '🎁', '❤️', '⭐', '📚', '💪', '✈️', '💊', '🐾', '🎓', '💡', '🎉', '🍽️', '🚗', '💰'];
const REPEATS = [['none', 'Never'], ['daily', 'Every Day'], ['weekdays', 'Weekdays'], ['weekly', 'Every Week'], ['fortnightly', 'Every 2 Weeks'], ['monthly', 'Every Month'], ['yearly', 'Every Year']];
const ALERTS = [['', 'None'], ['0', 'At time of event'], ['5', '5 minutes before'], ['15', '15 minutes before'], ['30', '30 minutes before'], ['60', '1 hour before'], ['120', '2 hours before'], ['1440', '1 day before']];
const PRIOS = [[0, 'None'], [1, 'Low'], [2, 'Medium'], [3, 'High']];
const repLabel = k => (REPEATS.find(x => x[0] === k) || [0, ''])[1];

// ---------------------------------------------------------------- icons
const P = {
  chevL: '<path d="M15 5l-7 7 7 7"/>', chevR: '<path d="M9 5l7 7-7 7"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  flag: '<path d="M5 21V4h11l-2 4 2 4H5"/>', flagF: '<path d="M5 21V4h11l-2 4 2 4H5" fill="currentColor"/>',
  tray: '<path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1 3h6l1-3h5"/>',
  note: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 11h7M9 15h7"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  pin: '<path d="M12 16v6M8 3h8l-1 6 3 4H6l3-4z"/>',
  share: '<path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 12v8h14v-8"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-5-5-9 8"/>',
  checklist: '<circle cx="5" cy="7" r="2.2"/><circle cx="5" cy="17" r="2.2"/><path d="M10.5 7H21M10.5 17H21"/>',
  bullets: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.3" fill="currentColor" stroke="none"/><circle cx="4.5" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="4.5" cy="18" r="1.3" fill="currentColor" stroke="none"/>',
  repeat: '<path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12"/><path d="M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  more: '<circle cx="12" cy="12" r="9.5"/><circle cx="7.6" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="16.4" cy="12" r="1.2" fill="currentColor" stroke="none"/>',
  compose: '<path d="M12 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M18.5 2.5a2.1 2.1 0 0 1 3 3L12 15l-4 1 1-4z"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  remTab: '<circle cx="5" cy="6" r="1.8"/><circle cx="5" cy="12" r="1.8"/><circle cx="5" cy="18" r="1.8"/><path d="M10 6h10M10 12h10M10 18h10"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.3"/>',
  star: '<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>',
  calToday: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M16 3v4M8 3v4M3 10h18"/><circle cx="12" cy="15.5" r="1.8" fill="currentColor" stroke="none"/>',
};
const ic = (n, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`;
const ricon = (n, color) => `<span class="ricon" style="background:${color}">${ic(n)}</span>`;

// ---------------------------------------------------------------- storage
const DB = {
  db: null,
  open() { return new Promise(res => { try { const r = indexedDB.open('trio', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => { this.db = r.result; res(); }; r.onerror = () => res(); } catch (e) { res(); } }); },
  get(k) { return new Promise(res => { if (!this.db) return res(null); try { const t = this.db.transaction('kv').objectStore('kv').get(k); t.onsuccess = () => res(t.result ?? null); t.onerror = () => res(null); } catch (e) { res(null); } }); },
  set(k, v) { return new Promise(res => { if (!this.db) return res(); try { const tx = this.db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = () => res(); tx.onerror = () => res(); } catch (e) { res(); } }); },
};
let S = null;
let saveT = null;
function save() { clearTimeout(saveT); saveT = setTimeout(persist, 250); }
async function persist() {
  clearTimeout(saveT);
  if (!S) return;
  const data = JSON.stringify(S);
  await DB.set('state', data);
  try { localStorage.setItem('trio-state', data); } catch (e) { try { localStorage.removeItem('trio-state'); } catch (e2) { } }
}

const WELCOME = `<div>Welcome to Trio 👋</div><div>Your reminders, notes and calendar live together here, and they stay in sync.</div><div><br></div><h2>Try these</h2><ul class="checklist"><li class="checked">Open Trio</li><li>Type “Gym tomorrow 6am” in the box on the Today tab</li><li>Tick the ☑ button above to make a checklist</li><li>Tap “To Reminders” to send unticked items to Reminders</li></ul><div><br></div><h2>How the 3 parts connect</h2><ul><li>Reminders with a date show up in Calendar.</li><li>Open any event and tap <b>Create meeting notes</b>.</li><li>Ticking a checklist item here also ticks its reminder, and the other way round.</li><li>Search on the Today tab looks through everything.</li></ul>`;

function mkRem(o) {
  return Object.assign({ id: uid(), title: '', notes: '', url: '', listId: S ? S.settings.defList : null, due: null, time: null, repeat: 'none', priority: 0, flagged: false, tags: [], subtasks: [], done: false, doneAt: null, noteId: null, eventId: null, created: Date.now() }, o);
}
function seed(samples) {
  const s = {
    v: 1,
    lists: [{ id: uid(), name: 'Personal', color: 'blue', icon: '📋' }, { id: uid(), name: 'Work', color: 'orange', icon: '💼' }, { id: uid(), name: 'Shopping', color: 'green', icon: '🛒' }],
    reminders: [], folders: [{ id: uid(), name: 'Notes' }, { id: uid(), name: 'Personal' }], notes: [],
    calendars: [{ id: uid(), name: 'Home', color: 'blue', visible: true }, { id: uid(), name: 'Work', color: 'red', visible: true }],
    events: [], settings: {},
  };
  s.settings = { theme: 'auto', weekStart: 1, remOnCal: true, defList: s.lists[0].id, defCal: s.calendars[0].id, defFolder: s.folders[0].id, hideInstall: false };
  if (samples) {
    const t = todayStr(), now = Date.now();
    const note = { id: uid(), folderId: s.folders[0].id, pinned: true, created: now, updated: now, html: WELCOME };
    s.notes.push(note);
    s.reminders.push(mkRem({ title: 'Try the quick add box on Today', notes: 'Type something like “Call mum tomorrow 5pm”', listId: s.lists[0].id, due: t, flagged: true }));
    s.reminders.push(mkRem({ title: 'Milk', listId: s.lists[2].id }));
    s.reminders.push(mkRem({ title: 'Bread', listId: s.lists[2].id }));
    s.events.push({ id: uid(), title: 'Plan the week', location: '', allDay: false, start: `${t}T18:00`, end: `${t}T18:30`, repeat: 'weekly', repeatUntil: '', calId: s.calendars[0].id, alert: '15', url: '', notes: '', noteId: note.id, exdates: [], created: now });
  }
  return s;
}
function normalize(s) {
  ['lists', 'reminders', 'folders', 'notes', 'calendars', 'events'].forEach(k => { if (!Array.isArray(s[k])) s[k] = []; });
  s.settings = Object.assign({ theme: 'auto', weekStart: 1, remOnCal: true, defList: null, defCal: null, defFolder: null, hideInstall: false }, s.settings || {});
  if (!s.lists.length) s.lists.push({ id: uid(), name: 'Reminders', color: 'blue', icon: '📋' });
  if (!s.calendars.length) s.calendars.push({ id: uid(), name: 'Calendar', color: 'red', visible: true });
  if (!s.folders.length) s.folders.push({ id: uid(), name: 'Notes' });
  if (!s.lists.some(l => l.id === s.settings.defList)) s.settings.defList = s.lists[0].id;
  if (!s.calendars.some(c => c.id === s.settings.defCal)) s.settings.defCal = s.calendars[0].id;
  if (!s.folders.some(f => f.id === s.settings.defFolder)) s.settings.defFolder = s.folders[0].id;
  s.reminders.forEach(r => { r.tags ||= []; r.subtasks ||= []; if (!s.lists.some(l => l.id === r.listId)) r.listId = s.settings.defList; });
  s.events.forEach(e => { e.exdates ||= []; if (!s.calendars.some(c => c.id === e.calId)) e.calId = s.settings.defCal; });
  return s;
}
function purgeTrash() { const lim = Date.now() - 30 * 864e5; S.notes = S.notes.filter(n => !n.deleted || n.deleted > lim); }

// lookups
const listById = id => S.lists.find(l => l.id === id);
const remById = id => S.reminders.find(r => r.id === id);
const noteById = id => S.notes.find(n => n.id === id);
const evById = id => S.events.find(e => e.id === id);
const calById = id => S.calendars.find(c => c.id === id);
const folderById = id => S.folders.find(f => f.id === id);
const listColor = id => col(listById(id)?.color);
const calColor = id => col(calById(id)?.color);

// ---------------------------------------------------------------- UI state
const ui = {
  tab: 'today', rem: [], notes: [], cal: { view: 'month', sel: todayStr(), month: todayStr().slice(0, 7) },
  q: '', noteQ: '', qaType: 'reminder', justDone: new Set(), showDone: false,
};
const vis = r => !r.done || ui.justDone.has(r.id);
const remSort = (a, b) => (a.done - b.done) || ((a.due || '9999') + (a.time || '99')).localeCompare((b.due || '9999') + (b.time || '99')) || (b.priority || 0) - (a.priority || 0) || a.created - b.created;
function isOverdue(r) {
  if (r.done || !r.due) return false;
  const t = todayStr();
  return r.due < t || (r.due === t && r.time && r.time < hm(new Date()));
}

// ---------------------------------------------------------------- note text helpers
const txtCache = new Map();
function noteText(n) {
  const k = n.id + ':' + n.updated + ':' + n.html.length;
  let v = txtCache.get(k);
  if (v == null) {
    const d = document.createElement('div');
    d.innerHTML = n.html.replace(/<img[^>]*>/gi, ' ').replace(/<\/(p|h\d|li|div)>|<br\s*\/?>/gi, '$&\n');
    v = d.textContent;
    txtCache.set(k, v);
  }
  return v;
}
function noteTS(n) {
  const lines = noteText(n).split('\n').map(s => s.trim()).filter(Boolean);
  return [lines[0] || 'New Note', lines.slice(1).join(' ').slice(0, 140)];
}
const noteTitle = n => noteTS(n)[0];
const noteThumb = n => (n.html.match(/<img[^>]+src="([^"]+)"/i) || [])[1] || '';
const noteBlank = n => !noteText(n).trim() && !/<img/i.test(n.html);

// ---------------------------------------------------------------- natural language
const WD = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const US = /^en-US/i.test(navigator.language || '');
function parseNL(input) {
  let s = ' ' + input + ' ';
  const out = { date: null, time: null, end: null, repeat: 'none', tags: [], priority: 0 };
  const now = new Date(), T = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const take = (re, fn) => { const m = s.match(re); if (m) { s = s.replace(m[0], ' '); fn(m); return true; } return false; };
  const toH = (h, mi, ap) => { h = +h; mi = +(mi || 0); ap = ap && ap.toLowerCase(); if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0; return (h > 23 || mi > 59) ? null : `${pad(h)}:${pad(mi)}`; };
  const nextWd = (i, allowToday) => { let d = new Date(T); if (!allowToday) d = addDays(d, 1); while (d.getDay() !== i) d = addDays(d, 1); return d; };
  const futureDate = (y, m, d) => { let x = new Date(y ?? T.getFullYear(), m, d); if (y == null && x < T) x = new Date(T.getFullYear() + 1, m, d); return x; };

  s = s.replace(/(^|\s)#([\p{L}\p{N}_-]+)/gu, (_, a, t) => { out.tags.push(t); return ' '; });
  take(/\s(!{1,3})(?=\s)/, m => out.priority = m[1].length);
  take(/\b(?:every|each)\s+(other\s+week|day|weekday|week|fortnight|month|year|mon\w*|tue\w*|wed\w*|thu\w*|fri\w*|sat\w*|sun\w*)\b/i, m => {
    const w = m[1].toLowerCase();
    const map = { day: 'daily', weekday: 'weekdays', week: 'weekly', fortnight: 'fortnightly', month: 'monthly', year: 'yearly' };
    if (/^other/.test(w)) out.repeat = 'fortnightly';
    else if (map[w]) out.repeat = map[w];
    else { out.repeat = 'weekly'; const i = WD.indexOf(w.slice(0, 3)); if (i >= 0) out.date = ymd(nextWd(i, true)); }
  });
  take(/\b(daily|weekly|monthly|yearly|fortnightly)\b/i, m => out.repeat = m[1].toLowerCase());

  // time ranges first: "5-6pm", "11am to 1pm", "14:00-15:30"
  take(/\b(?:from\s+)?(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?\s*(?:-|–|to|until)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)\b/i, m => {
    out.end = toH(m[4], m[5], m[6]);
    let st = toH(m[1], m[2], m[3] || m[6]);
    if (!m[3] && st && out.end && st > out.end) st = toH(m[1], m[2], m[6].toLowerCase() === 'pm' ? 'am' : 'pm');
    out.time = st;
  }) ||
    take(/\b(\d{1,2})[:.](\d{2})\s*(?:-|–|to)\s*(\d{1,2})[:.](\d{2})\b/, m => { out.time = toH(m[1], m[2]); out.end = toH(m[3], m[4]); }) ||
    take(/\b(?:at\s+|@\s*)?(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)\b/i, m => out.time = toH(m[1], m[2], m[3])) ||
    take(/(?:\bat\s+|@\s*)(\d{1,2})(?::(\d{2}))?\b/i, m => { let h = +m[1]; if (!m[2] && h >= 1 && h <= 7) h += 12; out.time = toH(h, m[2]); }) ||
    take(/\b(\d{1,2}):(\d{2})\b/, m => out.time = toH(m[1], m[2])) ||
    take(/\b(noon|midday)\b/i, () => out.time = '12:00') ||
    take(/\bmidnight\b/i, () => out.time = '00:00');

  take(/\b(?:this\s+)?(morning|afternoon|evening|tonight)\b/i, m => {
    const w = m[1].toLowerCase();
    if (!out.time) out.time = { morning: '09:00', afternoon: '15:00', evening: '18:00', tonight: '20:00' }[w];
    if (w === 'tonight' && !out.date) out.date = ymd(T);
  });

  // dates
  take(/\bday after tomorrow\b/i, () => out.date = ymd(addDays(T, 2))) ||
    take(/\b(today)\b/i, () => out.date = ymd(T)) ||
    take(/\b(tomorrow|tmrw|tmr)\b/i, () => out.date = ymd(addDays(T, 1))) ||
    take(/\bin\s+(\d+|a|an|one|two|three|four|five)\s+(day|week|month|year)s?\b/i, m => {
      const n = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5 }[m[1].toLowerCase()] || +m[1];
      const u = m[2].toLowerCase(); let d = new Date(T);
      if (u === 'day') d = addDays(T, n); else if (u === 'week') d = addDays(T, 7 * n); else if (u === 'month') d.setMonth(d.getMonth() + n); else d.setFullYear(d.getFullYear() + n);
      out.date = ymd(d);
    }) ||
    take(/\bnext\s+(week|month|year)\b/i, m => {
      const u = m[1].toLowerCase(); let d = new Date(T);
      if (u === 'week') d = addDays(T, 7); else if (u === 'month') d.setMonth(d.getMonth() + 1); else d.setFullYear(d.getFullYear() + 1);
      out.date = ymd(d);
    }) ||
    take(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?:\s+(\d{4}))?\b/i, m => out.date = ymd(futureDate(m[3] ? +m[3] : null, MON.indexOf(m[2].toLowerCase().slice(0, 3)), +m[1]))) ||
    take(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?\b/i, m => out.date = ymd(futureDate(m[3] ? +m[3] : null, MON.indexOf(m[1].toLowerCase().slice(0, 3)), +m[2]))) ||
    take(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/, m => {
      let d = +m[1], mo = +m[2]; if (US) [d, mo] = [mo, d];
      let y = m[3] ? +m[3] : null; if (y != null && y < 100) y += 2000;
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) out.date = ymd(futureDate(y, mo - 1, d));
    }) ||
    take(/\b(?:on\s+)?the\s+(\d{1,2})(?:st|nd|rd|th)\b/i, m => { let d = new Date(T.getFullYear(), T.getMonth(), +m[1]); if (d < T) d = new Date(T.getFullYear(), T.getMonth() + 1, +m[1]); out.date = ymd(d); }) ||
    take(/\b(?:on\s+)?(?:(next|this)\s+)?(mon|tue|tues|wed|weds|thu|thur|thurs|fri|sat|sun)(?:day|nesday|sday|urday|rsday)?\b/i, m => {
      const i = WD.indexOf(m[2].toLowerCase().slice(0, 3)); let d = nextWd(i, false);
      if ((m[1] || '').toLowerCase() === 'next' && dayDiff(ymd(d), ymd(T)) < 2) d = addDays(d, 7);
      out.date = ymd(d);
    });

  if (out.time && !out.date) out.date = (out.time < hm(now) && !out.end) ? ymd(addDays(T, 1)) : ymd(T);
  if (out.repeat !== 'none' && !out.date) out.date = ymd(T);
  let title = s.replace(/\s+/g, ' ').trim();
  for (let i = 0; i < 3; i++) title = title.replace(/[\s,]+(on|at|by|from|for|in|the|due|every|each|and|,)$/i, '').replace(/^(on|at|by)\s+/i, '').trim();
  out.title = title;
  return out;
}

// ---------------------------------------------------------------- events & recurrence
const evStartDate = ev => ev.allDay ? pYMD(ev.start) : toDT(ev.start.slice(0, 10), ev.start.slice(11, 16));
const evEndDate = ev => ev.allDay ? addDays(pYMD((ev.end || ev.start).slice(0, 10)), 1) : toDT((ev.end || ev.start).slice(0, 10), (ev.end || ev.start).slice(11, 16));
function nthDate(s0, rep, n) {
  if (rep === 'daily') return addDays(s0, n);
  if (rep === 'weekly') return addDays(s0, 7 * n);
  if (rep === 'fortnightly') return addDays(s0, 14 * n);
  if (rep === 'monthly' || rep === 'yearly') {
    const d = new Date(s0); const day = s0.getDate();
    if (rep === 'monthly') d.setMonth(s0.getMonth() + n, 1); else d.setFullYear(s0.getFullYear() + n, s0.getMonth(), 1);
    d.setDate(day);
    return d.getDate() === day ? d : null;
  }
  return null;
}
function occurrences(ev, from, to) {
  const s0 = evStartDate(ev), e0 = evEndDate(ev);
  const dur = Math.max(e0 - s0, 0);
  const rep = ev.repeat || 'none';
  const out = [];
  const until = ev.repeatUntil ? addDays(pYMD(ev.repeatUntil), 1) : null;
  const ex = ev.exdates || [];
  const push = d => { const e = new Date(d.getTime() + dur); if ((e > from || (dur === 0 && d >= from)) && !ex.includes(ymd(d))) out.push({ ev, start: d, end: e }); };
  if (rep === 'none') { if (s0 < to) push(s0); return out; }
  if (rep === 'weekdays') {
    let cur = new Date(s0);
    const gap = Math.floor((from - s0 - dur) / 864e5) - 2;
    if (gap > 0) cur = addDays(s0, gap);
    for (let i = 0; i < 1500 && cur < to; i++) {
      if (until && cur >= until) break;
      const wd = cur.getDay();
      if ((wd > 0 && wd < 6) || cur.getTime() === s0.getTime()) push(cur);
      cur = addDays(cur, 1);
    }
    return out;
  }
  const per = { daily: 1, weekly: 7, fortnightly: 14 }[rep];
  let n = per ? Math.max(0, Math.floor((from - s0 - dur) / (per * 864e5)) - 1) : 0;
  if (rep === 'monthly') n = Math.max(0, (from.getFullYear() - s0.getFullYear()) * 12 + from.getMonth() - s0.getMonth() - 2);
  if (rep === 'yearly') n = Math.max(0, from.getFullYear() - s0.getFullYear() - 1);
  for (let i = 0; i < 1500; i++, n++) {
    const d = nthDate(s0, rep, n);
    if (!d) continue;
    if (d >= to || (until && d >= until)) break;
    push(d);
  }
  return out;
}
function eventsBetween(from, to) {
  const visCal = new Set(S.calendars.filter(c => c.visible !== false).map(c => c.id));
  return S.events.filter(e => visCal.has(e.calId)).flatMap(e => occurrences(e, from, to))
    .sort((a, b) => (b.ev.allDay - a.ev.allDay) || (a.start - b.start) || a.ev.title.localeCompare(b.ev.title));
}
const occOnDay = ds => { const f = pYMD(ds); return eventsBetween(f, addDays(f, 1)); };
function nextDate(ds, rep) {
  const d = pYMD(ds);
  if (rep === 'daily') return ymd(addDays(d, 1));
  if (rep === 'weekdays') { let x = addDays(d, 1); while (x.getDay() === 0 || x.getDay() === 6) x = addDays(x, 1); return ymd(x); }
  if (rep === 'weekly') return ymd(addDays(d, 7));
  if (rep === 'fortnightly') return ymd(addDays(d, 14));
  if (rep === 'monthly' || rep === 'yearly') {
    const day = d.getDate();
    const n = rep === 'monthly' ? new Date(d.getFullYear(), d.getMonth() + 1, 1) : new Date(d.getFullYear() + 1, d.getMonth(), 1);
    const last = new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate();
    n.setDate(Math.min(day, last));
    return ymd(n);
  }
  return ds;
}
function evWhen(ev) {
  if (ev.allDay) return fmtDay(ev.start.slice(0, 10)) + ' · all-day';
  return `${fmtDay(ev.start.slice(0, 10))}, ${fmtTime(ev.start.slice(11, 16))}`;
}

// ---------------------------------------------------------------- shared row builders
function swipeRow(front, actions) {
  return `<div class="sw"><div class="swa">${actions.map(a => `<button class="${a.cls}" data-act="${a.act}" data-id="${a.id}">${esc(a.label)}</button>`).join('')}</div><div class="swf">${front}</div></div>`;
}
function remRow(r, opts = {}) {
  const c = listColor(r.listId), list = listById(r.listId);
  const meta = [];
  if (r.due) meta.push(`<span class="${isOverdue(r) ? 'red' : ''}">${esc(fmtDay(r.due))}${r.time ? ', ' + esc(fmtTime(r.time)) : ''}</span>`);
  if (r.repeat && r.repeat !== 'none') meta.push(ic('repeat', 'sm'));
  if (opts.showList && list) meta.push(`<span style="color:${c}">${esc(list.name)}</span>`);
  (r.tags || []).forEach(t => meta.push(`<span class="tag">#${esc(t)}</span>`));
  if (r.subtasks?.length) meta.push(`<span>${ic('remTab', 'sm')} ${r.subtasks.filter(s => s.done).length}/${r.subtasks.length}</span>`);
  if (r.noteId && noteById(r.noteId)) meta.push(ic('note', 'sm'));
  if (r.eventId && evById(r.eventId)) meta.push(ic('cal', 'sm'));
  if (r.url) meta.push(ic('link', 'sm'));
  const pr = r.priority ? `<span class="prio" style="--c:${c}">${'!'.repeat(r.priority)}</span> ` : '';
  const front = `<div class="row rrow ${r.done ? 'done' : ''}" style="--inset:52px">
    <button class="chk ${r.done ? 'on' : ''}" style="--c:${c}" data-act="toggleRem" data-id="${r.id}" aria-label="${r.done ? 'Mark not done' : 'Mark done'}"></button>
    <div class="rtxt" data-act="openRem" data-id="${r.id}"><div class="rt">${pr}${esc(r.title || 'New Reminder')}</div>${r.notes ? `<div class="rnote">${esc(r.notes.split('\n')[0])}</div>` : ''}${meta.length ? `<div class="rm">${meta.join('')}</div>` : ''}</div>
    ${r.flagged ? `<span class="flag">${ic('flagF')}</span>` : ''}</div>`;
  if (opts.noSwipe) return front;
  return swipeRow(front, [{ label: r.flagged ? 'Unflag' : 'Flag', cls: 'orange', act: 'flagRem', id: r.id }, { label: 'Delete', cls: 'red', act: 'delRem', id: r.id }]);
}
function evTimes(o, ds) {
  const ev = o.ev;
  if (ev.allDay) return ['all-day', ''];
  const sd = ymd(o.start), ed = ymd(new Date(Math.max(o.end - 1, o.start)));
  if (sd === ds && ed === ds) return [fmtTime(hm(o.start)), fmtTime(hm(o.end))];
  if (sd === ds) return [fmtTime(hm(o.start)), ''];
  if (ed === ds) return ['ends', fmtTime(hm(o.end))];
  return ['all-day', ''];
}
function evRow(o, ds) {
  const ev = o.ev, c = calColor(ev.calId), [t1, t2] = evTimes(o, ds);
  const extra = (ev.noteId && noteById(ev.noteId) ? ic('note', 'sm') : '') + (ev.repeat && ev.repeat !== 'none' ? ' ' + ic('repeat', 'sm') : '');
  return `<div class="row erow" data-act="openEvent" data-id="${ev.id}" data-occ="${ymd(o.start)}" style="--inset:94px"><div class="et"><div>${esc(t1)}</div><div class="sub">${esc(t2)}</div></div><span class="ebar" style="background:${c}"></span><div class="grow"><div class="rt">${esc(ev.title || 'New Event')}</div>${ev.location || extra ? `<div class="rm">${esc(ev.location || '')} ${extra}</div>` : ''}</div></div>`;
}
const sh2 = (title, right = '', cls = '') => `<div class="sh2"><h2 class="${cls}">${esc(title)}</h2>${right}</div>`;
function noteCard(n) {
  const [t, s] = noteTS(n);
  return `<button class="ncard" data-act="openNote" data-id="${n.id}"><b>${esc(t)}</b><p>${esc(s || 'No additional text')}</p><small>${esc(fmtStamp(n.updated))}</small></button>`;
}
function noteRow(n, inTrash) {
  const [t, s] = noteTS(n), th = noteThumb(n);
  const acts = inTrash
    ? [{ label: 'Recover', cls: 'blue', act: 'restoreNote', id: n.id }, { label: 'Delete', cls: 'red', act: 'purgeNote', id: n.id }]
    : [{ label: n.pinned ? 'Unpin' : 'Pin', cls: 'yellow', act: 'pinNote', id: n.id }, { label: 'Delete', cls: 'red', act: 'delNote', id: n.id }];
  return swipeRow(`<div class="row nrow" data-act="openNote" data-id="${n.id}"><div class="grow"><div class="n1">${esc(t)}</div><div class="n2"><b>${esc(fmtStamp(n.updated))}</b>${esc(s || 'No additional text')}</div></div>${th ? `<img class="thumb" src="${esc(th)}" alt="">` : ''}</div>`, acts);
}
function dayAgenda(ds, opts = {}) {
  const occ = occOnDay(ds);
  const rems = S.settings.remOnCal ? S.reminders.filter(r => r.due === ds && (opts.allRems || vis(r))).sort(remSort) : [];
  if (!occ.length && !rems.length) return opts.empty === false ? '' : `<div class="group"><div class="empty">${opts.emptyText || 'No events'}</div></div>`;
  return `<div class="group">${occ.map(o => evRow(o, ds)).join('')}${rems.map(r => remRow(r, { showList: true })).join('')}</div>`;
}

// ---------------------------------------------------------------- render
function nav({ left = '', title = '', right = '', small = false, extra = '' }) {
  return `<header class="nav ${small ? 'small' : ''}"><div class="navbar"><div class="nl">${left}</div><div class="nt">${esc(title)}</div><div class="nr">${right}</div></div>${extra}</header>`;
}
const backBtn = (label, act = 'back') => `<button class="back" data-act="${act}">${ic('chevL')}<span>${esc(label)}</span></button>`;
function screenKey() {
  if (ui.tab === 'reminders') return 'r' + JSON.stringify(ui.rem[ui.rem.length - 1] || null);
  if (ui.tab === 'notes') return 'n' + JSON.stringify(ui.notes[ui.notes.length - 1] || null);
  if (ui.tab === 'calendar') return 'c' + ui.cal.view + (ui.cal.view === 'day' ? ui.cal.sel : '');
  return ui.tab;
}
function render() {
  if (!S) return;
  flushEditor();
  document.body.dataset.tab = ui.tab;
  const key = screenKey();
  const old = $('#main .content');
  const st = old && old.dataset.key === key ? old.scrollTop : null;
  let html = '';
  if (ui.tab === 'today') html = vToday();
  else if (ui.tab === 'reminders') html = vReminders();
  else if (ui.tab === 'notes') html = vNotes();
  else html = vCalendar();
  $('#main').innerHTML = html;
  const c = $('#main .content');
  if (c) {
    c.dataset.key = key;
    if (st != null) c.scrollTop = st; else firstScroll(c);
    c.addEventListener('scroll', () => onScroll(c), { passive: true });
    onScroll(c);
  }
  $$('.tab').forEach(t => t.classList.toggle('on', t.dataset.tab === ui.tab));
  mountEditor();
}
function onScroll(c) { const h = $('#main .nav'); if (h) h.classList.toggle('scrolled', c.scrollTop > 28); }
function firstScroll(c) {
  const tl = $('.tl', c);
  if (tl) { const n = new Date(); const h = ui.cal.sel === todayStr() ? Math.max(0, n.getHours() - 1) : 7; c.scrollTop = tl.getBoundingClientRect().top - c.getBoundingClientRect().top + c.scrollTop + h * 56 - 8; }
}
function canAutoRender() {
  const a = document.activeElement;
  return !SH && !$('#asheet.open') && !(a && a.matches && a.matches('input:not([type=checkbox]),textarea,[contenteditable=true]'));
}
function safeRender() { if (canAutoRender()) render(); }
function refresh() { render(); rerenderSheet(); }

// ---------------------------------------------------------------- TODAY
const QA_PH = { reminder: 'e.g. Call mum tomorrow 5pm', event: 'e.g. Lunch with Sam Fri 1-2pm', note: 'Start a note…' };
function vToday() {
  const t = todayStr();
  let h = nav({ title: 'Today', right: `<button class="ib" data-act="settings" aria-label="Settings">${ic('gear')}</button>` });
  h += `<div class="content"><h1 class="lt">Today</h1><div class="ltsub">${esc(fmtLong(t))}</div>`;
  h += `<div class="searchbar">${ic('search')}<input id="q" type="search" placeholder="Search reminders, notes, events" value="${esc(ui.q)}" autocomplete="off" enterkeyhint="search"></div>`;
  h += `<div id="results">${ui.q.trim() ? searchHTML(ui.q) : ''}</div><div id="dash" ${ui.q.trim() ? 'hidden' : ''}>${dashHTML()}</div></div>`;
  return h;
}
function dashHTML() {
  const t = todayStr();
  let h = '';
  if (isIOS && !standalone && !S.settings.hideInstall) h += `<div class="hint"><button class="x" data-act="hideInstall" aria-label="Close">${ic('x')}</button><b>Put Trio on your Home Screen</b><br>In Safari, tap Share ${ic('share', 'sm')} then <b>Add to Home Screen</b>. It will open like a normal app and work offline.</div>`;
  h += `<div class="group qa"><div class="qa-types">${['reminder', 'event', 'note'].map(k => `<button data-act="qaType" data-v="${k}" class="${ui.qaType === k ? 'on' : ''}">${cap(k)}</button>`).join('')}</div>
    <div class="qa-row"><input id="qa" placeholder="${QA_PH[ui.qaType]}" autocomplete="off" enterkeyhint="done"><button class="qa-go" data-act="qaAdd" aria-label="Add">${ic('plus')}</button></div><div class="qa-hint" id="qaHint"></div></div>`;
  const occ = occOnDay(t);
  const rems = S.reminders.filter(r => vis(r) && r.due && r.due <= t).sort(remSort);
  h += `<div class="stats">
    <button class="stat" data-act="goCal" data-d="${t}" data-v="day"><i style="background:var(--red)"></i><b>${occ.length}</b><span>Events</span></button>
    <button class="stat" data-act="openListTab" data-id="today"><i style="background:var(--blue)"></i><b>${rems.filter(r => !r.done).length}</b><span>Due today</span></button>
    <button class="stat" data-act="goNotes"><i style="background:var(--notes)"></i><b>${S.notes.filter(n => !n.deleted).length}</b><span>Notes</span></button></div>`;
  h += sh2('Schedule', `<button data-act="newEvent" data-d="${t}">Add</button>`);
  h += occ.length ? `<div class="group">${occ.map(o => evRow(o, t)).join('')}</div>` : `<div class="group"><div class="empty">Nothing scheduled today.</div></div>`;
  h += sh2('Reminders', `<button data-act="openListTab" data-id="today">See all</button>`);
  h += rems.length ? `<div class="group">${rems.map(r => remRow(r, { showList: true })).join('')}</div>` : `<div class="group"><div class="empty">All done for today 🎉</div></div>`;
  const up = upcomingHTML(1, 7, 12);
  if (up) h += sh2('Coming up') + up;
  const rn = S.notes.filter(n => !n.deleted).sort((a, b) => (b.pinned - a.pinned) || b.updated - a.updated).slice(0, 10);
  h += sh2('Notes', `<button data-act="newNote">New</button>`);
  h += rn.length ? `<div class="ncards">${rn.map(noteCard).join('')}</div>` : `<div class="group"><div class="empty">No notes yet.</div></div>`;
  return h;
}
function upcomingHTML(startOff, days, max) {
  let h = '', count = 0;
  for (let i = startOff; i < startOff + days && count < max; i++) {
    const ds = ymd(addDays(new Date(), i));
    const occ = occOnDay(ds).slice(0, max - count);
    const rems = S.settings.remOnCal ? S.reminders.filter(r => r.due === ds && vis(r)).sort(remSort).slice(0, Math.max(0, max - count - occ.length)) : [];
    if (!occ.length && !rems.length) continue;
    count += occ.length + rems.length;
    h += `<div class="dayh">${esc(fmtDay(ds))}</div><div class="group">${occ.map(o => evRow(o, ds)).join('')}${rems.map(r => remRow(r, { showList: true })).join('')}</div>`;
  }
  return h;
}
function hl(text, q) {
  text = String(text || '');
  const i = text.toLowerCase().indexOf(q);
  if (i < 0) return esc(text);
  return esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
}
function searchHTML(raw) {
  const q = raw.trim().toLowerCase();
  if (!q) return '';
  const rs = S.reminders.filter(r => [r.title, r.notes, (r.tags || []).map(t => '#' + t).join(' '), (r.subtasks || []).map(s => s.title).join(' ')].join(' ').toLowerCase().includes(q)).sort(remSort).slice(0, 40);
  const ns = S.notes.filter(n => !n.deleted && noteText(n).toLowerCase().includes(q)).sort((a, b) => b.updated - a.updated).slice(0, 40);
  const es = S.events.filter(e => [e.title, e.location, e.notes].join(' ').toLowerCase().includes(q)).sort((a, b) => b.start.localeCompare(a.start)).slice(0, 40);
  if (!rs.length && !ns.length && !es.length) return `<div class="empty">No results for “${esc(raw.trim())}”</div>`;
  let h = '';
  if (es.length) h += sh2('Events') + `<div class="group">${es.map(e => `<button class="row" data-act="openEvent" data-id="${e.id}"><span class="dot" style="background:${calColor(e.calId)}"></span><div class="grow"><div class="rt">${hl(e.title, q)}</div><div class="rm">${esc(evWhen(e))}${e.location ? ' · ' + esc(e.location) : ''}${e.repeat !== 'none' ? ' ' + ic('repeat', 'sm') : ''}</div></div></button>`).join('')}</div>`;
  if (rs.length) h += sh2('Reminders') + `<div class="group">${rs.map(r => remRow(r, { showList: true })).join('')}</div>`;
  if (ns.length) h += sh2('Notes') + `<div class="group">${ns.map(n => {
    const txt = noteText(n).replace(/\s+/g, ' '); const i = txt.toLowerCase().indexOf(q);
    const snip = txt.slice(Math.max(0, i - 30), i + 70);
    return `<button class="row nrow" data-act="openNote" data-id="${n.id}"><div class="grow"><div class="n1">${esc(noteTitle(n))}</div><div class="n2"><b>${esc(fmtStamp(n.updated))}</b>${hl(snip, q)}</div></div></button>`;
  }).join('')}</div>`;
  return h;
}
function qaHint() {
  const inp = $('#qa'), el = $('#qaHint');
  if (!inp || !el) return;
  const v = inp.value;
  if (!v.trim() || ui.qaType === 'note') { el.innerHTML = ''; return; }
  const p = parseNL(v);
  const bits = [];
  if (p.date) bits.push(ic('cal', 'sm') + ' ' + esc(fmtDay(p.date)));
  if (p.time) bits.push(ic('clock', 'sm') + ' ' + esc(fmtTime(p.time)) + (p.end ? '–' + esc(fmtTime(p.end)) : ''));
  if (p.repeat !== 'none') bits.push(ic('repeat', 'sm') + ' ' + esc(repLabel(p.repeat)));
  p.tags.forEach(t => bits.push('#' + esc(t)));
  if (p.priority) bits.push('!'.repeat(p.priority) + ' priority');
  el.innerHTML = bits.length ? `<span>“${esc(p.title || v)}”</span>${bits.map(b => `<span>${b}</span>`).join('')}` : '';
}

// ---------------------------------------------------------------- REMINDERS
function vReminders() {
  const top = ui.rem[ui.rem.length - 1];
  return top ? vRemList(top) : vRemRoot();
}
function remCounts() {
  const t = todayStr(), open = S.reminders.filter(r => !r.done);
  return { today: open.filter(r => r.due && r.due <= t).length, scheduled: open.filter(r => r.due).length, all: open.length, flagged: open.filter(r => r.flagged).length, done: S.reminders.filter(r => r.done).length };
}
function vRemRoot() {
  const c = remCounts();
  let h = nav({ title: 'Lists', right: `<button class="ib" data-act="newRem" aria-label="New reminder">${ic('plus')}</button>` });
  h += `<div class="content"><h1 class="lt">Reminders</h1><div class="searchbar" data-act="goSearch">${ic('search')}<input placeholder="Search" readonly></div><div class="tiles">`;
  const tiles = [['today', 'Today', COLORS.blue, 'calToday'], ['scheduled', 'Scheduled', COLORS.red, 'cal'], ['all', 'All', '#5a5a5f', 'tray'], ['flagged', 'Flagged', COLORS.orange, 'flagF'], ['done', 'Completed', '#8e8e93', 'check']];
  h += tiles.map(([k, l, color, icn], i) => `<button class="tile ${i === 4 ? 'wide' : ''}" data-act="openList" data-id="${k}"><span class="ti" style="background:${color}">${ic(icn)}</span><span class="tc">${k === 'done' ? '' : c[k]}</span><span class="tn">${l}</span></button>`).join('');
  h += `</div>${sh2('My Lists')}<div class="group">`;
  h += S.lists.map(l => swipeRow(`<div class="row" data-act="openList" data-id="${l.id}" style="--inset:58px;cursor:pointer"><span class="li" style="background:${col(l.color)}">${esc(l.icon || '')}</span><span class="grow">${esc(l.name)}</span><span class="cnt">${S.reminders.filter(r => r.listId === l.id && !r.done).length}</span>${ic('chevR', 'chev')}</div>`,
    [{ label: 'Edit', cls: 'gray', act: 'editList', id: l.id }, { label: 'Delete', cls: 'red', act: 'delList', id: l.id }])).join('');
  h += `</div>`;
  const tags = [...new Set(S.reminders.filter(r => !r.done).flatMap(r => r.tags || []))].sort();
  if (tags.length) h += sh2('Tags') + `<div class="chips">${tags.map(t => `<button data-act="openTag" data-id="${esc(t)}">#${esc(t)}</button>`).join('')}</div>`;
  h += `<button class="addbtn" data-act="newList">${ic('plus')} Add List</button></div>`;
  return h;
}
function addRowHTML(a) {
  return `<div class="row addrow" style="--inset:52px"><span class="chk ghost"></span><input class="f newrem" data-list="${a.list}" data-due="${a.due || ''}" data-flag="${a.flagged ? 1 : ''}" placeholder="New Reminder" enterkeyhint="done" autocomplete="off"></div>`;
}
function vRemList(top) {
  const t = todayStr(), id = top.list, def = S.settings.defList;
  const V = r => ui.showDone || vis(r);
  let title, color, groups = [], smart = true;
  if (top.tag) {
    title = '#' + top.tag; color = 'var(--accent)';
    groups = [{ items: S.reminders.filter(r => V(r) && (r.tags || []).includes(top.tag)).sort(remSort), add: { list: def } }];
  } else if (id === 'today') {
    title = 'Today'; color = COLORS.blue;
    const items = S.reminders.filter(r => V(r) && r.due && r.due <= t).sort(remSort);
    const od = items.filter(r => r.due < t), td = items.filter(r => r.due === t);
    if (od.length) groups.push({ label: 'Overdue', cls: 'red', items: od });
    groups.push({ label: od.length ? 'Today' : '', items: td, add: { list: def, due: t } });
  } else if (id === 'scheduled') {
    title = 'Scheduled'; color = COLORS.red;
    const items = S.reminders.filter(r => V(r) && r.due).sort(remSort);
    const by = {};
    items.forEach(r => (by[r.due] ||= []).push(r));
    groups = Object.keys(by).sort().map(d => ({ label: fmtDay(d), cls: d < t ? 'red' : '', items: by[d], add: d >= t ? { list: def, due: d } : null }));
    if (!by[t]) groups.unshift({ label: 'Today', items: [], add: { list: def, due: t } });
    groups.sort((a, b) => (a.add?.due || '0').localeCompare(b.add?.due || '0'));
  } else if (id === 'all') {
    title = 'All'; color = 'var(--text)';
    groups = S.lists.map(l => ({ label: l.name, color: col(l.color), items: S.reminders.filter(r => r.listId === l.id && V(r)).sort(remSort), add: { list: l.id } }));
  } else if (id === 'flagged') {
    title = 'Flagged'; color = COLORS.orange;
    groups = [{ items: S.reminders.filter(r => r.flagged && V(r)).sort(remSort), add: { list: def, flagged: true } }];
  } else if (id === 'done') {
    title = 'Completed'; color = '#8e8e93';
    const items = S.reminders.filter(r => r.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
    const by = new Map();
    items.forEach(r => { const k = r.doneAt ? fmtDay(ymd(new Date(r.doneAt))) : 'Earlier'; if (!by.has(k)) by.set(k, []); by.get(k).push(r); });
    groups = [...by].map(([k, v]) => ({ label: k, items: v }));
  } else {
    const l = listById(id);
    if (!l) { ui.rem.pop(); return vRemRoot(); }
    smart = false; title = l.name; color = col(l.color);
    groups = [{ items: S.reminders.filter(r => r.listId === id && V(r)).sort(remSort), add: { list: id } }];
  }
  let h = nav({ left: backBtn('Lists'), title, right: `<button class="ib" data-act="listMenu" aria-label="List options">${ic('more')}</button>` });
  h += `<div class="content"><h1 class="lt" style="color:${color}">${esc(title)}</h1>`;
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  groups.forEach(g => {
    if (!g.items.length && !g.add) return;
    if (g.label) h += `<div class="sh2"><h2 class="${g.cls || ''}" style="${g.color ? 'color:' + g.color : ''}">${esc(g.label)}</h2></div>`;
    h += `<div class="group">${g.items.map(r => remRow(r, { showList: smart && id !== 'all' })).join('')}${g.add ? addRowHTML(g.add) : ''}</div>`;
  });
  if (!total && id === 'done') h += `<div class="empty">No completed reminders</div>`;
  else if (!total) h += `<div class="empty">No reminders${ui.showDone ? '' : ' — tap “New Reminder” to add one'}</div>`;
  h += `</div>`;
  return h;
}
function addReminder(text, listId, due, keepTitle) {
  const p = parseNL(text);
  const r = mkRem({ title: keepTitle ? text.trim() : (p.title || text.trim()), listId: listId || S.settings.defList, due: p.date || due || null, time: p.time, repeat: p.repeat, priority: p.priority, tags: p.tags });
  if (!r.due) { r.time = null; r.repeat = 'none'; }
  S.reminders.push(r);
  save();
  return r;
}
function inlineAdd(t, refocus) {
  const v = t.value.trim();
  t.value = '';
  if (!v) return;
  const r = addReminder(v, t.dataset.list, t.dataset.due || null);
  if (t.dataset.flag) r.flagged = true;
  const key = `.newrem[data-list="${t.dataset.list}"][data-due="${t.dataset.due}"]`;
  render();
  if (refocus) { const n = $(key); if (n) n.focus(); }
}
function toggleRem(id) {
  flushEditor();
  const r = remById(id);
  if (!r) return;
  if (!r.done && r.repeat && r.repeat !== 'none' && r.due) {
    S.reminders.push(Object.assign(clone(r), { id: uid(), done: true, doneAt: Date.now(), repeat: 'none' }));
    r.due = nextDate(r.due, r.repeat);
    (r.subtasks || []).forEach(s => s.done = false);
    toast(`Done. Next one: ${fmtDay(r.due)}`);
  } else {
    r.done = !r.done;
    r.doneAt = r.done ? Date.now() : null;
    if (r.done) { ui.justDone.add(id); setTimeout(() => { ui.justDone.delete(id); safeRender(); }, 1600); }
  }
  syncNoteLi(r);
  save();
  refresh();
}
function delRem(id) {
  const undo = snapshot();
  S.reminders = S.reminders.filter(r => r.id !== id);
  save(); refresh();
  toast('Reminder deleted', undo);
}

// ---------------------------------------------------------------- reminder detail sheet
function remSheet(r, isNew) {
  const d = clone(r);
  d.tagsText = (r.tags || []).map(t => '#' + t).join(' ');
  openSheet({ kind: 'rem', title: isNew ? 'New Reminder' : 'Details', doneLabel: isNew ? 'Add' : 'Done', d, r, isNew, focus: isNew ? '[data-bind=title]' : null, body: remBody, commit: commitRem });
}
function remBody(o) {
  const d = o.d, c = listColor(d.listId);
  const note = d.noteId && noteById(d.noteId), ev = d.eventId && evById(d.eventId);
  return `
  <div class="group"><div class="row"><input class="f big" data-bind="title" placeholder="Title" value="${esc(d.title)}" enterkeyhint="done"></div>
    <div class="row"><textarea class="f" data-bind="notes" placeholder="Notes">${esc(d.notes)}</textarea></div>
    <div class="row"><input class="f" data-bind="url" placeholder="URL" inputmode="url" value="${esc(d.url)}" autocomplete="off"></div></div>
  <div class="group">
    <div class="row" style="--inset:58px">${ricon('cal', COLORS.red)}<div class="grow">Date${d.due ? `<div class="rm" style="color:var(--accent)">${esc(fmtDay(d.due))}</div>` : ''}</div><input type="checkbox" class="tg" data-act="remDateTg" ${d.due ? 'checked' : ''} aria-label="Date"></div>
    ${d.due ? `<div class="row"><input type="date" class="f dt wide" data-bind="due" data-re value="${d.due}"></div>` : ''}
    <div class="row" style="--inset:58px">${ricon('clock', COLORS.blue)}<div class="grow">Time${d.time ? `<div class="rm" style="color:var(--accent)">${esc(fmtTime(d.time))}</div>` : ''}</div><input type="checkbox" class="tg" data-act="remTimeTg" ${d.time ? 'checked' : ''} aria-label="Time"></div>
    ${d.time ? `<div class="row"><input type="time" class="f dt wide" data-bind="time" data-re value="${d.time}"></div>` : ''}
    ${d.due ? `<div class="row" style="--inset:58px">${ricon('repeat', '#8e8e93')}<span class="grow">Repeat</span><select class="f sel" data-bind="repeat">${REPEATS.map(([v, l]) => `<option value="${v}" ${d.repeat === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>` : ''}
  </div>
  <div class="group">
    <div class="row" style="--inset:58px">${ricon('tag', '#8e8e93')}<input class="f" data-bind="tagsText" placeholder="Tags, e.g. #home #urgent" value="${esc(d.tagsText)}" autocomplete="off"></div>
    <div class="row" style="--inset:58px">${ricon('flagF', COLORS.orange)}<span class="grow">Flag</span><input type="checkbox" class="tg" data-bind="flagged" ${d.flagged ? 'checked' : ''} aria-label="Flag"></div>
    <div class="row" style="--inset:58px">${ricon('star', COLORS.red)}<span class="grow">Priority</span><select class="f sel" data-bind="priority" data-num>${PRIOS.map(([v, l]) => `<option value="${v}" ${+d.priority === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div class="row" style="--inset:58px"><span class="li" style="background:${c}">${esc(listById(d.listId)?.icon || '')}</span><span class="grow">List</span><select class="f sel" data-bind="listId" data-re>${S.lists.map(l => `<option value="${l.id}" ${d.listId === l.id ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select></div>
  </div>
  <div class="gl">Subtasks</div>
  <div class="group">${(d.subtasks || []).map((s, i) => `<div class="row" style="--inset:52px"><button class="chk ${s.done ? 'on' : ''}" style="--c:${c}" data-act="subTg" data-i="${i}" aria-label="Done"></button><input class="f" data-sub="${i}" value="${esc(s.title)}"><button class="ib" style="height:30px;color:var(--sub)" data-act="subDel" data-i="${i}" aria-label="Remove">${ic('x')}</button></div>`).join('')}
    <div class="row addrow" style="--inset:52px"><span class="chk ghost"></span><input class="f" id="subNew" placeholder="Add subtask" enterkeyhint="done" autocomplete="off"></div></div>
  <div class="gl">Connected</div>
  <div class="group">
    <button class="row btn-row" data-act="remNote" style="--inset:58px">${ricon('note', '#e0a100')}<span class="grow">${note ? 'Open note: ' + esc(noteTitle(note)) : 'Create a linked note'}</span>${ic('chevR', 'chev')}</button>
    ${ev ? `<button class="row btn-row" data-act="openEvent" data-id="${ev.id}" style="--inset:58px">${ricon('cal', COLORS.red)}<span class="grow">Event: ${esc(ev.title)}</span>${ic('chevR', 'chev')}</button>` : ''}
    ${d.due ? `<button class="row btn-row" data-act="remCal" style="--inset:58px">${ricon('calToday', COLORS.red)}<span class="grow">Show in Calendar</span>${ic('chevR', 'chev')}</button>
    <button class="row btn-row" data-act="remIcs" style="--inset:58px">${ricon('bell', COLORS.orange)}<span class="grow">Add alert to Apple Calendar</span></button>` : ''}
  </div>
  ${o.isNew ? '' : `<div class="group"><button class="row danger" data-act="remDel">Delete Reminder</button></div>`}`;
}
function commitRem(o) {
  const d = o.d, r = o.r;
  const nw = $('#subNew');
  if (nw && nw.value.trim()) { d.subtasks = [...(d.subtasks || []), { id: uid(), title: nw.value.trim(), done: false }]; nw.value = ''; }
  if (o.isNew && !String(d.title || '').trim()) return null;
  const tags = String(d.tagsText || '').split(/[\s,]+/).map(t => t.replace(/^#/, '')).filter(Boolean);
  Object.assign(r, {
    title: String(d.title || '').trim() || 'New Reminder', notes: d.notes || '', url: (d.url || '').trim(), due: d.due || null, time: d.due ? (d.time || null) : null,
    repeat: d.due ? (d.repeat || 'none') : 'none', flagged: !!d.flagged, priority: +d.priority || 0, listId: d.listId, tags,
    subtasks: (d.subtasks || []).filter(s => s.title.trim()), noteId: d.noteId || null, eventId: d.eventId || null, updated: Date.now(),
  });
  if (o.isNew) { S.reminders.push(r); o.isNew = false; }
  syncNoteLi(r);
  save();
  return r;
}
function newRem(extra = {}) {
  let listId = S.settings.defList;
  const top = ui.rem[ui.rem.length - 1];
  if (ui.tab === 'reminders' && top && listById(top.list)) listId = top.list;
  remSheet(mkRem(Object.assign({ listId }, extra)), true);
}

// ---------------------------------------------------------------- NOTES
function vNotes() {
  const top = ui.notes[ui.notes.length - 1];
  if (!top) return vNotesRoot();
  if (top.note) return vNoteEdit(top);
  return vNoteList(top);
}
function folderLabel(f) { if (f === 'all') return 'All Notes'; if (f === 'trash') return 'Recently Deleted'; return folderById(f)?.name || 'Notes'; }
function notesIn(f) {
  if (f === 'trash') return S.notes.filter(n => n.deleted);
  return S.notes.filter(n => !n.deleted && (f === 'all' || n.folderId === f));
}
function vNotesRoot() {
  let h = nav({ title: 'Folders', right: `<button class="ib" data-act="newNote" aria-label="New note">${ic('compose')}</button>` });
  h += `<div class="content"><h1 class="lt">Folders</h1><div class="searchbar" data-act="goSearch">${ic('search')}<input placeholder="Search" readonly></div><div class="group">`;
  h += `<div class="row" data-act="openFolder" data-id="all" style="--inset:52px;cursor:pointer"><span class="fold">${ic('folder')}</span><span class="grow">All Notes</span><span class="cnt">${notesIn('all').length}</span>${ic('chevR', 'chev')}</div>`;
  h += S.folders.map(f => swipeRow(`<div class="row" data-act="openFolder" data-id="${f.id}" style="--inset:52px;cursor:pointer"><span class="fold">${ic('folder')}</span><span class="grow">${esc(f.name)}</span><span class="cnt">${notesIn(f.id).length}</span>${ic('chevR', 'chev')}</div>`,
    [{ label: 'Rename', cls: 'gray', act: 'renameFolder', id: f.id }, { label: 'Delete', cls: 'red', act: 'delFolder', id: f.id }])).join('');
  const tr = notesIn('trash').length;
  if (tr) h += `<div class="row" data-act="openFolder" data-id="trash" style="--inset:52px;cursor:pointer"><span class="fold">${ic('trash')}</span><span class="grow">Recently Deleted</span><span class="cnt">${tr}</span>${ic('chevR', 'chev')}</div>`;
  h += `</div>`;
  const tags = [...new Set(S.notes.filter(n => !n.deleted).flatMap(n => (noteText(n).match(/(?:^|\s)#([\p{L}\p{N}_-]+)/gu) || []).map(x => x.trim().slice(1))))].sort();
  if (tags.length) h += sh2('Tags') + `<div class="chips">${tags.map(t => `<button data-act="noteTag" data-id="${esc(t)}">#${esc(t)}</button>`).join('')}</div>`;
  h += `<button class="addbtn" data-act="newFolder">${ic('plus')} New Folder</button></div>`;
  return h;
}
function noteListHTML(f) {
  const q = ui.noteQ.trim().toLowerCase();
  let notes = notesIn(f);
  if (q) notes = notes.filter(n => noteText(n).toLowerCase().includes(q));
  notes.sort((a, b) => (f === 'trash' ? (b.deleted - a.deleted) : b.updated - a.updated));
  if (!notes.length) return `<div class="empty">${q ? 'No matching notes' : f === 'trash' ? 'Nothing here' : 'No notes yet — tap ✎ to write one'}</div>`;
  const inTrash = f === 'trash';
  let h = '';
  const pinned = inTrash ? [] : notes.filter(n => n.pinned), rest = inTrash ? notes : notes.filter(n => !n.pinned);
  if (pinned.length) h += sh2('Pinned') + `<div class="group">${pinned.map(n => noteRow(n)).join('')}</div>`;
  const t0 = pYMD(todayStr()).getTime(), groups = new Map();
  rest.forEach(n => {
    const age = t0 - n.updated; let k;
    if (n.updated >= t0) k = 'Today'; else if (age < 7 * 864e5) k = 'Previous 7 Days'; else if (age < 30 * 864e5) k = 'Previous 30 Days';
    else { const d = new Date(n.updated); k = d.toLocaleDateString([], d.getFullYear() === new Date().getFullYear() ? { month: 'long' } : { month: 'long', year: 'numeric' }); }
    if (!groups.has(k)) groups.set(k, []); groups.get(k).push(n);
  });
  groups.forEach((v, k) => { h += sh2(k) + `<div class="group">${v.map(n => noteRow(n, inTrash)).join('')}</div>`; });
  h += `<div class="foot">${notes.length} note${notes.length === 1 ? '' : 's'}${inTrash ? ' · deleted forever after 30 days' : ''}</div>`;
  return h;
}
function vNoteList(top) {
  const f = top.folder, name = folderLabel(f);
  const right = f === 'trash'
    ? (notesIn('trash').length ? `<button class="tbtn" data-act="emptyTrash">Delete All</button>` : '')
    : `<button class="ib" data-act="newNote" aria-label="New note">${ic('compose')}</button>`;
  let h = nav({ left: backBtn('Folders'), title: name, right });
  h += `<div class="content"><h1 class="lt">${esc(name)}</h1><div class="searchbar">${ic('search')}<input id="nq" type="search" placeholder="Search" value="${esc(ui.noteQ)}" autocomplete="off"></div><div id="nlist">${noteListHTML(f)}</div></div>`;
  return h;
}
function toolbarHTML() {
  const b = (v, inner, label, cls = '') => `<button class="${cls}" data-act="fmt" data-v="${v}" aria-label="${label}">${inner}</button>`;
  return `<div class="tb">${b('check', ic('checklist'), 'Checklist')}${b('img', ic('image'), 'Add photo')}${b('torem', ic('remTab') + ' To Reminders', 'Send checklist to Reminders', 'acc')}${b('toevent', ic('cal') + ' Event', 'Make an event from this note', 'acc')}<span class="sep"></span>
    ${b('h1', 'Title', 'Title')}${b('h2', 'Heading', 'Heading')}${b('body', 'Body', 'Body text')}<span class="sep"></span>
    ${b('bold', '<b>B</b>', 'Bold')}${b('italic', '<i style="font-family:Georgia,serif">I</i>', 'Italic')}${b('underline', '<u>U</u>', 'Underline')}${b('strikeThrough', '<s>S</s>', 'Strikethrough')}<span class="sep"></span>
    ${b('ul', ic('bullets'), 'Bulleted list')}${b('ol', '1.', 'Numbered list')}</div>`;
}
function linksHTML(n) {
  const evs = S.events.filter(e => e.noteId === n.id);
  const rs = S.reminders.filter(r => r.noteId === n.id && (vis(r) || !r.repeat || r.repeat === 'none')).filter((r, i, a) => !r.done || a.length < 12);
  if (!evs.length && !rs.length) return '<div id="nlinks"></div>';
  return `<div class="links" id="nlinks">${evs.map(e => `<button class="chip" data-act="openEvent" data-id="${e.id}">${ic('cal', 'sm')} ${esc(e.title || 'Event')} · ${esc(evWhen(e))}</button>`).join('')}${rs.map(r => `<span class="chip"><button class="chk sm ${r.done ? 'on' : ''}" style="--c:${listColor(r.listId)}" data-act="toggleRem" data-id="${r.id}" aria-label="Done"></button><button data-act="openRem" data-id="${r.id}">${esc(r.title)}${r.due ? ' · ' + esc(fmtDay(r.due)) : ''}</button></span>`).join('')}</div>`;
}
function vNoteEdit(top) {
  const n = noteById(top.note);
  if (!n) { ui.notes.pop(); return vNotes(); }
  const prev = ui.notes[ui.notes.length - 2];
  const right = n.deleted
    ? `<button class="tbtn" data-act="restoreNote" data-id="${n.id}">Recover</button>`
    : `<button class="ib" data-act="shareNote" aria-label="Share">${ic('share')}</button><button class="ib" data-act="noteMenu" aria-label="More">${ic('more')}</button>`;
  let h = nav({ left: backBtn(folderLabel(prev ? prev.folder : 'all')), right, small: true, extra: n.deleted ? '' : toolbarHTML() });
  h += `<div class="content"><div class="ndate">${esc(fmtFull(n.updated))}</div>${linksHTML(n)}<div class="editor" id="ed" data-id="${n.id}" contenteditable="${n.deleted ? 'false' : 'true'}" data-ph="Start typing…" spellcheck="true">${n.html}</div></div>`;
  return h;
}
let edLast = null, edT = null, edRange = null, edFocusEnd = false;
function mountEditor() {
  const ed = $('#ed');
  if (!ed) { edLast = null; return; }
  edLast = ed.innerHTML;
  if (edFocusEnd) {
    edFocusEnd = false;
    ed.focus();
    const r = document.createRange(); r.selectNodeContents(ed); r.collapse(false);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  }
}
function flushEditor() {
  const ed = $('#ed');
  if (!ed) return;
  clearTimeout(edT);
  const n = noteById(ed.dataset.id);
  if (!n || n.deleted) return;
  const html = ed.innerHTML;
  if (html === edLast) return;
  edLast = html;
  n.html = html;
  n.updated = Date.now();
  ed.querySelectorAll('li[data-rid]').forEach(li => {
    const r = remById(li.dataset.rid);
    if (!r) { li.removeAttribute('data-rid'); return; }
    const t = li.textContent.trim();
    if (t && r.title !== t) r.title = t;
    const c = li.classList.contains('checked');
    if (r.done !== c) { r.done = c; r.doneAt = c ? Date.now() : null; }
  });
  n.html = ed.innerHTML;
  edLast = n.html;
  save();
}
function edInput() {
  const ed = $('#ed');
  if (!ed) return;
  ed.querySelectorAll('ul.checklist li.checked').forEach(li => { if (!li.textContent.trim()) li.classList.remove('checked'); });
  const seen = new Set();
  ed.querySelectorAll('li[data-rid]').forEach(li => { if (seen.has(li.dataset.rid)) li.removeAttribute('data-rid'); else seen.add(li.dataset.rid); });
  if (ed.firstChild && ed.firstChild.nodeType === 3 && ed.firstChild.textContent.trim()) document.execCommand('formatBlock', false, '<div>');
  clearTimeout(edT);
  edT = setTimeout(flushEditor, 450);
}
function syncNoteLi(r) {
  if (!r.noteId) return;
  const n = noteById(r.noteId);
  if (!n || !n.html.includes(r.id)) return;
  const ed = $('#ed');
  const live = ed && ed.dataset.id === n.id;
  const root = live ? ed : (() => { const d = document.createElement('div'); d.innerHTML = n.html; return d; })();
  const li = root.querySelector(`li[data-rid="${r.id}"]`);
  if (!li) return;
  li.classList.toggle('checked', !!r.done);
  if (r.title && li.textContent.trim() !== r.title) li.textContent = r.title;
  n.html = root.innerHTML;
  n.updated = Date.now();
  if (live) edLast = n.html;
}
function selClosest(sel) {
  const s = getSelection();
  if (!s.rangeCount) return null;
  let n = s.anchorNode;
  if (n && n.nodeType === 3) n = n.parentElement;
  const el = n && n.closest ? n.closest(sel) : null;
  return el && $('#ed') && $('#ed').contains(el) ? el : null;
}
function restoreRange() {
  const ed = $('#ed');
  if (!ed) return;
  const s = getSelection();
  if (edRange && ed.contains(edRange.startContainer)) { s.removeAllRanges(); s.addRange(edRange); }
  else { const r = document.createRange(); r.selectNodeContents(ed); r.collapse(false); s.removeAllRanges(); s.addRange(r); }
}
const exec = (c, v = null) => document.execCommand(c, false, v);
function curNote() { const top = ui.notes[ui.notes.length - 1]; return top && top.note ? noteById(top.note) : null; }
function newNote(folderId, html, focus = true) {
  const top = ui.notes[ui.notes.length - 1];
  if (!folderId) folderId = (ui.tab === 'notes' && top && top.folder && folderById(top.folder)) ? top.folder : S.settings.defFolder;
  const n = { id: uid(), folderId, html: html || '<div><br></div>', pinned: false, created: Date.now(), updated: Date.now() };
  S.notes.push(n);
  save();
  goNote(n.id, focus);
  return n;
}
function goNote(id, focus) {
  const n = noteById(id);
  if (!n) return;
  if (SH) closeSheet();
  ui.tab = 'notes';
  ui.noteQ = '';
  ui.notes = [{ folder: n.deleted ? 'trash' : (n.folderId || 'all') }, { note: id }];
  edFocusEnd = !!focus;
  render();
}
function delNote(id) {
  const n = noteById(id);
  if (!n) return;
  const undo = snapshot();
  n.deleted = Date.now();
  n.pinned = false;
  save();
  toast('Moved to Recently Deleted', undo);
}
function noteToRem() {
  flushEditor();
  const ed = $('#ed'), n = curNote();
  if (!ed || !n) return;
  const lis = [...ed.querySelectorAll('ul.checklist > li:not(.checked)')].filter(li => li.textContent.trim() && !(li.dataset.rid && remById(li.dataset.rid)));
  if (!lis.length) { toast('Make a checklist first. Unticked items become reminders.'); return; }
  actionSheet(`Send ${lis.length} unticked item${lis.length === 1 ? '' : 's'} to which list?`, S.lists.map(l => ({
    label: `${l.icon || ''} ${l.name}`, fn: () => {
      lis.forEach(li => { const r = addReminder(li.textContent.trim(), l.id, null, true); r.noteId = n.id; li.dataset.rid = r.id; });
      edLast = null; flushEditor();
      toast(`${lis.length} added to ${l.name}`);
      render();
    },
  })));
}
function noteToEvent() {
  flushEditor();
  const n = curNote();
  if (!n) return;
  newEvent(ui.cal.sel >= todayStr() ? ui.cal.sel : todayStr(), null, { title: noteTitle(n), noteId: n.id });
}
function readImage(file) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const max = 1400, k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('bad image')); };
    img.src = url;
  });
}
function insertImg(src) {
  const ed = $('#ed');
  if (!ed) return;
  ed.focus();
  restoreRange();
  exec('insertHTML', `<img src="${src}" alt=""><div><br></div>`);
  edInput();
  flushEditor();
}

// ---------------------------------------------------------------- CALENDAR
function vCalendar() {
  const c = ui.cal, v = c.view;
  const seg = `<div class="seg">${[['month', 'Month'], ['day', 'Day'], ['list', 'List']].map(([k, l]) => `<button class="${v === k ? 'on' : ''}" data-act="calView" data-v="${k}">${l}</button>`).join('')}</div>`;
  const [y, m] = c.month.split('-').map(Number);
  const mName = new Date(y, m - 1, 1).toLocaleDateString([], { month: 'long' });
  const day = v === 'day' ? dayViewHTML() : null;
  let h = nav({ left: `<button class="tbtn" data-act="calToday">Today</button>`, title: v === 'month' ? `${mName} ${y}` : '', small: v === 'day', extra: day ? day[0] : '', right: `${seg}<button class="ib" data-act="newEvent" data-d="${c.sel}" aria-label="New event">${ic('plus')}</button>` });
  h += `<div class="content">`;
  if (v === 'month') h += monthHTML(y, m, mName);
  else if (day) h += day[1];
  else h += listViewHTML();
  return h + `</div>`;
}
function weekStartOf(d) { const ws = +S.settings.weekStart; return addDays(d, -((d.getDay() - ws + 7) % 7)); }
function dayMap(from, to) {
  const m = {};
  const get = ds => m[ds] || (m[ds] = { cols: [], rem: 0 });
  eventsBetween(from, to).forEach(o => {
    let d = new Date(o.start); d.setHours(0, 0, 0, 0);
    if (d < from) d = new Date(from);
    const endMs = Math.max(o.end.getTime() - 1, o.start.getTime());
    const cc = calColor(o.ev.calId);
    while (d.getTime() <= endMs && d < to) { const g = get(ymd(d)); if (!g.cols.includes(cc)) g.cols.push(cc); d = addDays(d, 1); }
  });
  if (S.settings.remOnCal) S.reminders.forEach(r => { if (r.due && !r.done) { const dd = pYMD(r.due); if (dd >= from && dd < to) get(r.due).rem++; } });
  return m;
}
function monthHTML(y, m, mName) {
  const c = ui.cal, t = todayStr();
  const first = new Date(y, m - 1, 1), gStart = weekStartOf(first);
  const weeks = Math.ceil((dayDiff(ymd(new Date(y, m, 0)), ymd(gStart)) + 1) / 7);
  const gEnd = addDays(gStart, weeks * 7);
  const map = dayMap(gStart, gEnd);
  let h = `<div class="calhead"><h1>${esc(mName)} <span>${y}</span></h1><div style="display:flex"><button class="ib" data-act="calPrev" aria-label="Previous month">${ic('chevL')}</button><button class="ib" data-act="calNext" aria-label="Next month">${ic('chevR')}</button></div></div>`;
  h += `<div class="wdays">${[0, 1, 2, 3, 4, 5, 6].map(i => `<span>${esc(addDays(gStart, i).toLocaleDateString([], { weekday: 'narrow' }))}</span>`).join('')}</div>`;
  h += `<div class="mgrid cswipe" data-step="month">`;
  for (let i = 0; i < weeks * 7; i++) {
    const d = addDays(gStart, i), ds = ymd(d), g = map[ds];
    const dots = g ? g.cols.slice(0, 3).map(cc => `<i style="background:${cc}"></i>`).join('') + (g.rem ? '<i class="r"></i>' : '') : '';
    h += `<button class="dc ${d.getMonth() !== m - 1 ? 'om' : ''} ${ds === t ? 'td' : ''} ${ds === c.sel ? 'sel' : ''}" data-act="selDay" data-d="${ds}" aria-label="${esc(fmtLong(ds))}"><span class="dn">${d.getDate()}</span><span class="dots">${dots}</span></button>`;
  }
  h += `</div><div class="dayh ${c.sel === t ? 'today' : ''}">${esc(fmtLong(c.sel))}${c.sel === t ? ' · Today' : ''}</div>`;
  h += dayAgenda(c.sel, { allRems: true, emptyText: `No events · <button style="color:var(--accent)" data-act="newEvent" data-d="${c.sel}">Add one</button>` });
  return h;
}
function dayViewHTML() {
  const c = ui.cal, t = todayStr(), sel = c.sel, ws = weekStartOf(pYMD(sel));
  let top = `<div class="wstrip cswipe" data-step="week">${[0, 1, 2, 3, 4, 5, 6].map(i => { const d = addDays(ws, i), ds = ymd(d); return `<button class="${ds === t ? 'td' : ''} ${ds === sel ? 'sel' : ''}" data-act="selDay" data-d="${ds}" data-stay="1"><span>${esc(d.toLocaleDateString([], { weekday: 'narrow' }))}</span><span class="dn">${d.getDate()}</span></button>`; }).join('')}</div>`;
  top += `<div class="daytitle">${esc(pYMD(sel).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}</div>`;
  let h = '';
  const occ = occOnDay(sel);
  const allDay = occ.filter(o => evTimes(o, sel)[0] === 'all-day');
  const untimed = S.settings.remOnCal ? S.reminders.filter(r => r.due === sel && !r.time) : [];
  if (allDay.length || untimed.length) {
    top += `<div class="allday">${allDay.map(o => `<button class="adchip" style="--c:${calColor(o.ev.calId)}" data-act="openEvent" data-id="${o.ev.id}" data-occ="${ymd(o.start)}">${esc(o.ev.title || 'Event')}</button>`).join('')}${untimed.map(r => `<span class="chip"><button class="chk sm ${r.done ? 'on' : ''}" style="--c:${listColor(r.listId)}" data-act="toggleRem" data-id="${r.id}" aria-label="Done"></button><button data-act="openRem" data-id="${r.id}">${esc(r.title)}</button></span>`).join('')}</div>`;
  }
  h += `<div class="tl-wrap cswipe" data-step="day">${timelineHTML(sel, occ.filter(o => !allDay.includes(o)))}</div>`;
  return [top, h];
}
function timelineHTML(ds, occ) {
  const H = 56, day0 = pYMD(ds), day1 = addDays(day0, 1);
  const items = occ.map(o => {
    const s = Math.max(o.start, day0), e = Math.min(Math.max(o.end, o.start.getTime() + 15 * 6e4), day1);
    return { o, top: (s - day0) / 36e5 * H, h: Math.max((e - s) / 36e5 * H, 22) };
  }).sort((a, b) => a.top - b.top || b.h - a.h);
  const clusters = []; let cur = [], curEnd = -1;
  items.forEach(it => { if (cur.length && it.top >= curEnd) { clusters.push(cur); cur = []; curEnd = -1; } cur.push(it); curEnd = Math.max(curEnd, it.top + it.h); });
  if (cur.length) clusters.push(cur);
  clusters.forEach(cl => { const cols = []; cl.forEach(it => { let i = cols.findIndex(end => end <= it.top + .5); if (i < 0) { i = cols.length; cols.push(0); } cols[i] = it.top + it.h; it.col = i; }); cl.forEach(it => it.n = cols.length); });
  let h = `<div class="tl" data-act="tlTap" data-d="${ds}">`;
  for (let i = 0; i < 24; i++) h += `<div class="hr" style="top:${i * H}px"><span>${i === 0 ? '' : esc(fmtHour(i))}</span></div>`;
  items.forEach(it => {
    const ev = it.o.ev;
    h += `<button class="ev" data-act="openEvent" data-id="${ev.id}" data-occ="${ymd(it.o.start)}" style="--c:${calColor(ev.calId)};top:${it.top}px;height:${it.h - 2}px;left:calc(58px + (100% - 60px) * ${it.col} / ${it.n});width:calc((100% - 60px) / ${it.n} - 3px)"><b>${esc(ev.title || 'Event')}</b>${it.h > 38 ? `<small>${esc(fmtTime(hm(it.o.start)))}${ev.location ? ' · ' + esc(ev.location) : ''}</small>` : ''}</button>`;
  });
  if (S.settings.remOnCal) S.reminders.filter(r => r.due === ds && r.time).forEach(r => {
    const [hh, mm] = r.time.split(':').map(Number);
    h += `<div class="tlrem" style="top:${(hh + mm / 60) * H - 12}px"><button class="chk sm ${r.done ? 'on' : ''}" style="--c:${listColor(r.listId)}" data-act="toggleRem" data-id="${r.id}" aria-label="Done"></button><span data-act="openRem" data-id="${r.id}">${esc(r.title)}</span></div>`;
  });
  if (ds === todayStr()) { const n = new Date(); h += `<div class="nowline" style="top:${(n.getHours() + n.getMinutes() / 60) * H}px"></div>`; }
  return h + `</div>`;
}
function listViewHTML() {
  const t = todayStr();
  let h = `<h1 class="lt">Upcoming</h1>`, any = false;
  for (let i = 0; i < 90; i++) {
    const ds = ymd(addDays(new Date(), i));
    const a = dayAgenda(ds, { empty: false });
    if (!a) continue;
    any = true;
    h += `<div class="dayh ${ds === t ? 'today' : ''}">${esc(fmtDay(ds))}${i > 1 && i < 7 ? '' : ' · ' + esc(pYMD(ds).toLocaleDateString([], { day: 'numeric', month: 'short' }))}</div>${a}`;
  }
  if (!any) h += `<div class="empty">Nothing in the next 90 days.</div>`;
  return h;
}
function calShift(dir, step) {
  const c = ui.cal;
  if (step === 'month' || c.view === 'month' && !step) {
    const [y, m] = c.month.split('-').map(Number);
    const d = new Date(y, m - 1 + dir, 1);
    c.month = ymd(d).slice(0, 7);
    c.sel = c.month === todayStr().slice(0, 7) ? todayStr() : ymd(d);
  } else if (step === 'week') { c.sel = ymd(addDays(pYMD(c.sel), 7 * dir)); c.month = c.sel.slice(0, 7); }
  else if (step === 'day') { c.sel = ymd(addDays(pYMD(c.sel), dir)); c.month = c.sel.slice(0, 7); }
  render();
}
function goCal(ds, view) {
  if (SH) closeSheet();
  ui.tab = 'calendar';
  ui.cal.sel = ds;
  ui.cal.month = ds.slice(0, 7);
  if (view) ui.cal.view = view;
  render();
}

// ---------------------------------------------------------------- event sheet
function newEvent(date, time, extra = {}) {
  date = date || todayStr();
  let s;
  if (time) s = toDT(date, time);
  else { const n = new Date(); s = toDT(date, `${pad(Math.min(n.getHours() + 1, 23))}:00`); }
  const e = new Date(s.getTime() + 36e5);
  const ev = Object.assign({ id: uid(), title: '', location: '', allDay: false, start: dtStr(s), end: dtStr(e), repeat: 'none', repeatUntil: '', calId: S.settings.defCal, alert: '', url: '', notes: '', noteId: null, exdates: [], created: Date.now() }, extra);
  eventSheet(ev, true);
}
function eventSheet(ev, isNew, occ) {
  const d = clone(ev);
  d.sDate = ev.start.slice(0, 10);
  d.sTime = ev.allDay ? '09:00' : ev.start.slice(11, 16);
  d.eDate = (ev.end || ev.start).slice(0, 10);
  d.eTime = ev.allDay ? '10:00' : (ev.end || ev.start).slice(11, 16);
  d._dur = ev.allDay ? 36e5 : Math.max(0, evEndDate(ev) - evStartDate(ev));
  d._days = dayDiff(d.eDate, d.sDate);
  openSheet({
    kind: 'event', title: isNew ? 'New Event' : 'Event', doneLabel: isNew ? 'Add' : 'Done', d, ev, isNew, occ,
    focus: isNew && !ev.title ? '[data-bind=title]' : null, body: evBody, commit: commitEvent,
    onBind: (k, isChange) => {
      if (!isChange) return;
      if (k === 'sDate' || k === 'sTime') {
        if (d.allDay) d.eDate = ymd(addDays(pYMD(d.sDate), Math.max(0, d._days)));
        else { const e = new Date(toDT(d.sDate, d.sTime).getTime() + d._dur); d.eDate = ymd(e); d.eTime = hm(e); }
      } else if (k === 'eDate' || k === 'eTime') {
        const s = toDT(d.sDate, d.allDay ? null : d.sTime), e = toDT(d.eDate, d.allDay ? null : d.eTime);
        if (e < s) { d.eDate = d.sDate; if (!d.allDay) d.eTime = d.sTime; }
        d._dur = Math.max(0, toDT(d.eDate, d.allDay ? null : d.eTime) - s);
        d._days = dayDiff(d.eDate, d.sDate);
      }
      rerenderSheet();
    },
  });
}
function selRow(label, key, opts, val, extra = '') {
  return `<div class="row"><span class="grow">${label}</span><select class="f sel" data-bind="${key}" ${extra}>${opts.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(val) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>`;
}
function evBody(o) {
  const d = o.d;
  const note = d.noteId && noteById(d.noteId);
  const rems = S.reminders.filter(r => r.eventId === d.id);
  return `
  <div class="group"><div class="row"><input class="f big" data-bind="title" placeholder="Title" value="${esc(d.title)}" enterkeyhint="done"></div>
    <div class="row"><input class="f" data-bind="location" placeholder="Location or video call" value="${esc(d.location)}" autocomplete="off"></div></div>
  <div class="group">
    <div class="row"><span class="grow">All-day</span><input type="checkbox" class="tg" data-bind="allDay" data-re ${d.allDay ? 'checked' : ''} aria-label="All-day"></div>
    <div class="row dtrow"><span class="grow">Starts</span><input type="date" class="f dt" data-bind="sDate" value="${d.sDate}">${d.allDay ? '' : `<input type="time" class="f dt" data-bind="sTime" value="${d.sTime}" style="min-width:92px">`}</div>
    <div class="row dtrow"><span class="grow">Ends</span><input type="date" class="f dt" data-bind="eDate" value="${d.eDate}">${d.allDay ? '' : `<input type="time" class="f dt" data-bind="eTime" value="${d.eTime}" style="min-width:92px">`}</div>
  </div>
  <div class="group">${selRow('Repeat', 'repeat', REPEATS, d.repeat, 'data-re')}
    ${d.repeat !== 'none' ? `<div class="row"><span class="grow">End Repeat</span><input type="date" class="f dt" data-bind="repeatUntil" value="${d.repeatUntil || ''}"></div>` : ''}</div>
  <div class="group">
    <div class="row"><span class="dot" style="background:${calColor(d.calId)}"></span><span class="grow">Calendar</span><select class="f sel" data-bind="calId" data-re>${S.calendars.map(c => `<option value="${c.id}" ${d.calId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
    ${selRow('Alert', 'alert', ALERTS, d.alert ?? '')}</div>
  <div class="group"><div class="row"><input class="f" data-bind="url" placeholder="URL" inputmode="url" value="${esc(d.url)}" autocomplete="off"></div>
    <div class="row"><textarea class="f" data-bind="notes" placeholder="Notes">${esc(d.notes)}</textarea></div></div>
  <div class="gl">Connected</div>
  <div class="group">
    <button class="row btn-row" data-act="evNote" style="--inset:58px">${ricon('note', '#e0a100')}<span class="grow">${note ? 'Open note: ' + esc(noteTitle(note)) : 'Create meeting notes'}</span>${ic('chevR', 'chev')}</button>
    ${rems.map(r => remRow(r, { noSwipe: true })).join('')}
    <button class="row btn-row" data-act="evRem" style="--inset:58px">${ricon('remTab', COLORS.blue)}<span class="grow">Add a reminder for this</span></button>
    <button class="row btn-row" data-act="evIcs" style="--inset:58px">${ricon('bell', COLORS.red)}<span class="grow">Add to Apple Calendar (for alerts)</span></button>
  </div>
  ${o.isNew ? '' : `<div class="group"><button class="row danger" data-act="evDel">Delete Event</button></div>`}`;
}
function commitEvent(o) {
  const d = o.d, ev = o.ev;
  let start, end;
  if (d.allDay) { start = d.sDate; end = d.eDate < d.sDate ? d.sDate : d.eDate; }
  else { const s = toDT(d.sDate, d.sTime), e = toDT(d.eDate, d.eTime); start = dtStr(s); end = dtStr(e < s ? s : e); }
  Object.assign(ev, {
    title: String(d.title || '').trim() || 'New Event', location: d.location || '', allDay: !!d.allDay, start, end, repeat: d.repeat || 'none',
    repeatUntil: d.repeat !== 'none' ? (d.repeatUntil || '') : '', calId: d.calId, alert: d.alert ?? '', url: (d.url || '').trim(), notes: d.notes || '', noteId: d.noteId || null, updated: Date.now(),
  });
  if (o.isNew) { S.events.push(ev); o.isNew = false; }
  save();
  return ev;
}

// ---------------------------------------------------------------- list / calendar editor sheets
function listSheet(l, isNew, kind = 'list', after = null) {
  const d = clone(l);
  const word = kind === 'cal' ? 'Calendar' : 'List';
  openSheet({
    kind: 'listed', title: (isNew ? 'New ' : 'Edit ') + word, doneLabel: isNew ? 'Add' : 'Done', d, after, focus: isNew ? '[data-bind=name]' : null,
    body: () => `<div class="group"><div class="lhead">${kind === 'list' ? `<span class="li big" style="background:${col(d.color)}">${esc(d.icon || '')}</span>` : `<span class="li big" style="background:${col(d.color)}"></span>`}<input class="f big" data-bind="name" placeholder="${word} Name" value="${esc(d.name)}" autocomplete="off" enterkeyhint="done"></div></div>
      <div class="group"><div class="swatches">${Object.keys(COLORS).map(c => `<button class="${d.color === c ? 'on' : ''}" style="background:${COLORS[c]}" data-act="pickColor" data-v="${c}" aria-label="${c}"></button>`).join('')}</div></div>
      ${kind === 'list' ? `<div class="group"><div class="swatches icons">${LIST_ICONS.map(i => `<button class="${d.icon === i ? 'on' : ''}" data-act="pickIcon" data-v="${i}">${i}</button>`).join('')}</div></div>` : ''}
      ${!isNew && kind === 'cal' && S.calendars.length > 1 ? `<div class="group"><button class="row danger" data-act="delCal" data-id="${d.id}">Delete Calendar</button></div>` : ''}`,
    commit: () => {
      d.name = String(d.name || '').trim() || word;
      Object.assign(l, d);
      if (isNew) { (kind === 'cal' ? S.calendars : S.lists).push(l); isNew = false; }
      save();
      return l;
    },
  });
}
function promptSheet(title, value, placeholder, cb) {
  const d = { v: value || '' };
  openSheet({ kind: 'prompt', title, d, focus: '[data-bind=v]', body: () => `<div class="group" style="margin-top:8px"><div class="row"><input class="f" data-bind="v" placeholder="${esc(placeholder)}" value="${esc(d.v)}" autocomplete="off" enterkeyhint="done"></div></div>`, commit: () => { const v = d.v.trim(); if (v) cb(v); return true; } });
}

// ---------------------------------------------------------------- settings
function settingsSheet() {
  const s = S.settings;
  openSheet({
    kind: 'settings', title: 'Settings', noCancel: true, d: s,
    onBind: () => { applyTheme(); save(); render(); },
    commit: () => true,
    body: () => `
    <div class="gl">Appearance</div><div class="group"><div class="row"><div class="seg full">${['auto', 'light', 'dark'].map(k => `<button class="${s.theme === k ? 'on' : ''}" data-act="setTheme" data-v="${k}">${cap(k)}</button>`).join('')}</div></div></div>
    <div class="gl">Calendar</div><div class="group">
      ${selRow('Week starts on', 'weekStart', [[1, 'Monday'], [0, 'Sunday']], s.weekStart, 'data-num')}
      <div class="row"><span class="grow">Show reminders in calendar</span><input type="checkbox" class="tg" data-bind="remOnCal" ${s.remOnCal ? 'checked' : ''} aria-label="Show reminders in calendar"></div>
      ${selRow('New events go to', 'defCal', S.calendars.map(c => [c.id, c.name]), s.defCal)}</div>
    <div class="gl">Calendars</div><div class="group">
      ${S.calendars.map(c => `<div class="row" style="--inset:40px"><span class="dot" style="background:${col(c.color)}"></span><button class="grow" style="text-align:left" data-act="editCal" data-id="${c.id}">${esc(c.name)} <span style="color:var(--sub);font-size:14px">· edit</span></button><input type="checkbox" class="tg" data-act="calVis" data-id="${c.id}" ${c.visible !== false ? 'checked' : ''} aria-label="Show ${esc(c.name)}"></div>`).join('')}
      <button class="row btn-row" data-act="newCal">${ic('plus')} Add Calendar</button></div>
    <div class="gl">Reminders and Notes</div><div class="group">
      ${selRow('New reminders go to', 'defList', S.lists.map(l => [l.id, l.name]), s.defList)}
      ${selRow('New notes go to', 'defFolder', S.folders.map(f => [f.id, f.name]), s.defFolder)}</div>
    <div class="gl">Alerts</div><div class="group">
      <button class="row btn-row" data-act="notifPerm">Allow notifications</button>
      <button class="row btn-row" data-act="icsAll">Add everything to Apple Calendar</button></div>
    <div class="gfoot">Trio alerts you while it is open. For alerts when it is closed, use “Add to Apple Calendar” on an event or reminder.</div>
    <div class="gl">Backup</div><div class="group">
      <button class="row btn-row" data-act="exportBak">Export backup file</button>
      <button class="row btn-row" data-act="importBak">Restore from backup file</button>
      <button class="row danger" data-act="eraseAll">Erase all data</button></div>
    <div class="gfoot">Your data is stored only on this device. Export a backup now and then (save it to Files or iCloud Drive).</div>
    <div class="gfoot" style="text-align:center;margin-top:8px">Trio 1.0 · ${S.reminders.length} reminders · ${S.notes.filter(n => !n.deleted).length} notes · ${S.events.length} events</div>`,
  });
}
function applyTheme() {
  const t = S.settings.theme;
  if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
}

// ---------------------------------------------------------------- .ics export (alerts through Apple Calendar)
const icsEsc = s => String(s || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
const icsDT = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
const icsUTC = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
const icsD = s => s.slice(0, 10).replace(/-/g, '');
const RR = { daily: 'FREQ=DAILY', weekdays: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', weekly: 'FREQ=WEEKLY', fortnightly: 'FREQ=WEEKLY;INTERVAL=2', monthly: 'FREQ=MONTHLY', yearly: 'FREQ=YEARLY' };
function icsEvent(ev) {
  const L = ['BEGIN:VEVENT', `UID:${ev.id}@trio.app`, `DTSTAMP:${icsUTC(new Date())}`, `SUMMARY:${icsEsc(ev.title)}`];
  if (ev.allDay) L.push(`DTSTART;VALUE=DATE:${icsD(ev.start)}`, `DTEND;VALUE=DATE:${icsD(ymd(addDays(pYMD((ev.end || ev.start).slice(0, 10)), 1)))}`);
  else L.push(`DTSTART:${icsDT(evStartDate(ev))}`, `DTEND:${icsDT(evEndDate(ev))}`);
  if (ev.location) L.push(`LOCATION:${icsEsc(ev.location)}`);
  if (ev.notes) L.push(`DESCRIPTION:${icsEsc(ev.notes)}`);
  if (ev.url) L.push(`URL:${ev.url}`);
  if (ev.repeat && RR[ev.repeat]) L.push(`RRULE:${RR[ev.repeat]}${ev.repeatUntil ? `;UNTIL=${icsD(ev.repeatUntil)}T235959` : ''}`);
  (ev.exdates || []).forEach(x => L.push(ev.allDay ? `EXDATE;VALUE=DATE:${icsD(x)}` : `EXDATE:${icsDT(toDT(x, ev.start.slice(11, 16)))}`));
  if (ev.alert !== '' && ev.alert != null) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(ev.title)}`, `TRIGGER:-PT${+ev.alert}M`, 'END:VALARM');
  L.push('END:VEVENT');
  return L;
}
function icsRem(r) {
  if (!r.due) return [];
  const L = ['BEGIN:VEVENT', `UID:${r.id}@trio.app`, `DTSTAMP:${icsUTC(new Date())}`, `SUMMARY:${icsEsc('☑ ' + r.title)}`];
  if (r.time) { const s = toDT(r.due, r.time); L.push(`DTSTART:${icsDT(s)}`, `DTEND:${icsDT(new Date(s.getTime() + 15 * 6e4))}`); }
  else L.push(`DTSTART;VALUE=DATE:${icsD(r.due)}`, `DTEND;VALUE=DATE:${icsD(ymd(addDays(pYMD(r.due), 1)))}`);
  if (r.notes) L.push(`DESCRIPTION:${icsEsc(r.notes)}`);
  if (r.repeat && RR[r.repeat]) L.push(`RRULE:${RR[r.repeat]}`);
  L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(r.title)}`, r.time ? 'TRIGGER:PT0M' : 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT');
  return L;
}
function downloadFile(name, text, type) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
function shareIcs(name, lines) {
  if (!lines.length) { toast('Nothing with a date to add'); return; }
  const text = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Trio//EN', 'CALSCALE:GREGORIAN', ...lines, 'END:VCALENDAR'].join('\r\n');
  downloadFile(name.replace(/[^\w\- ]+/g, '').trim().slice(0, 40) + '.ics', text, 'text/calendar');
  toast('Open the file to add it to Apple Calendar');
}

// ---------------------------------------------------------------- sheets, action sheets, toast
let SH = null;
function openSheet(o) {
  SH = o;
  const el = $('#sheet');
  el.innerHTML = `<div class="sh-back" data-act="sheetCancel"></div><div class="sh" role="dialog" aria-label="${esc(o.title)}"><div class="sh-h">${o.noCancel ? '<span></span>' : '<button data-act="sheetCancel">Cancel</button>'}<div class="sh-t">${esc(o.title)}</div><button class="b" data-act="sheetDone">${esc(o.doneLabel || 'Done')}</button></div><div class="sh-b">${o.body(o)}</div></div>`;
  el.classList.add('open');
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('in')));
  if (o.focus) { const f = $(o.focus, el); if (f) { f.focus({ preventScroll: true }); } }
}
function rerenderSheet() {
  if (!SH) return;
  const b = $('#sheet .sh-b');
  if (!b) return;
  const st = b.scrollTop;
  b.innerHTML = SH.body(SH);
  b.scrollTop = st;
}
function closeSheet() {
  const el = $('#sheet');
  el.classList.remove('in');
  SH = null;
  if (document.activeElement && el.contains(document.activeElement)) document.activeElement.blur();
  setTimeout(() => { if (!SH) { el.classList.remove('open'); el.innerHTML = ''; } }, 320);
}
function sheetCommit() { return SH && SH.commit ? SH.commit(SH) : null; }
function sheetDone() {
  if (!SH) return;
  const after = SH.after;
  sheetCommit();
  closeSheet();
  save();
  render();
  if (after) after();
}
let AS = null;
function actionSheet(title, items) {
  AS = items;
  const el = $('#asheet');
  el.innerHTML = `<div class="as-back" data-act="asClose"></div><div class="as"><div class="as-g">${title ? `<div class="as-t">${esc(title)}</div>` : ''}${items.map((it, i) => `<button class="${it.cls || ''}" data-act="asPick" data-i="${i}">${esc(it.label)}</button>`).join('')}</div><button class="as-c" data-act="asClose">Cancel</button></div>`;
  el.classList.add('open');
}
function asClose() { const el = $('#asheet'); el.classList.remove('open'); el.innerHTML = ''; AS = null; }
let toastT = null, UNDO = null;
function toast(msg, undo) {
  const el = $('#toast');
  el.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button data-act="undo">Undo</button>' : ''}`;
  UNDO = undo || null;
  el.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => { el.classList.remove('on'); UNDO = null; }, undo ? 5000 : 2600);
}
function snapshot() { flushEditor(); const s = JSON.stringify(S); return () => { S = JSON.parse(s); save(); refresh(); }; }

// ---------------------------------------------------------------- actions
const A = {
  tab(el) {
    const t = el.dataset.tab;
    if (SH) closeSheet();
    if (t === ui.tab) { if (t === 'reminders') ui.rem = []; if (t === 'notes') { ui.notes = []; ui.noteQ = ''; } if (t === 'today') ui.q = ''; if (t === 'calendar') { ui.cal.sel = todayStr(); ui.cal.month = ui.cal.sel.slice(0, 7); } }
    flushEditor();
    ui.tab = t;
    render();
  },
  back() {
    if (ui.tab === 'reminders') { ui.rem.pop(); ui.showDone = false; }
    else if (ui.tab === 'notes') {
      flushEditor();
      const top = ui.notes.pop();
      if (top && top.note) { const n = noteById(top.note); if (n && !n.deleted && noteBlank(n)) { S.notes = S.notes.filter(x => x !== n); save(); } }
      else ui.noteQ = '';
    }
    render();
  },
  settings: settingsSheet,
  hideInstall() { S.settings.hideInstall = true; save(); render(); },
  goSearch() { ui.tab = 'today'; render(); const q = $('#q'); if (q) q.focus(); },
  goNotes() { ui.tab = 'notes'; ui.notes = [{ folder: 'all' }]; render(); },
  goCal(el) { goCal(el.dataset.d || todayStr(), el.dataset.v); },
  qaType(el) {
    ui.qaType = el.dataset.v;
    $$('.qa-types button').forEach(b => b.classList.toggle('on', b === el));
    const q = $('#qa'); if (q) q.placeholder = QA_PH[ui.qaType];
    qaHint();
  },
  qaAdd() {
    const inp = $('#qa');
    const v = inp ? inp.value.trim() : '';
    if (!v) { if (inp) inp.focus(); return; }
    inp.value = '';
    if (ui.qaType === 'note') { newNote(S.settings.defFolder, `<div>${esc(v)}</div><div><br></div>`, true); return; }
    const p = parseNL(v);
    if (ui.qaType === 'reminder') {
      const r = addReminder(v);
      toast(`Added to ${listById(r.listId)?.name || 'Reminders'}${r.due ? ' · ' + fmtDay(r.due) + (r.time ? ' ' + fmtTime(r.time) : '') : ''}`);
    } else {
      const date = p.date || todayStr();
      const ev = { id: uid(), title: p.title || v, location: '', allDay: !p.time, repeat: p.repeat, repeatUntil: '', calId: S.settings.defCal, alert: p.time ? '15' : '', url: '', notes: '', noteId: null, exdates: [], created: Date.now() };
      if (p.time) {
        const s = toDT(date, p.time);
        let e = p.end ? toDT(date, p.end) : new Date(s.getTime() + 36e5);
        if (e <= s) e = new Date(e.getTime() + 864e5);
        ev.start = dtStr(s); ev.end = dtStr(e);
      } else { ev.start = date; ev.end = date; }
      S.events.push(ev);
      save();
      toast(`Event added · ${fmtDay(date)}${p.time ? ' ' + fmtTime(p.time) : ''}`);
    }
    render();
  },
  // reminders
  openListTab(el) { ui.tab = 'reminders'; ui.rem = [{ list: el.dataset.id }]; render(); },
  openList(el) { ui.rem.push({ list: el.dataset.id }); ui.showDone = false; render(); },
  openTag(el) { ui.rem.push({ tag: el.dataset.id }); render(); },
  newList() { const l = { id: uid(), name: '', color: 'blue', icon: '📋' }; listSheet(l, true, 'list'); },
  editList(el) { const l = listById(el.dataset.id || ui.rem[ui.rem.length - 1]?.list); if (l) listSheet(l, false, 'list'); },
  delList(el) {
    const l = listById(el.dataset.id || ui.rem[ui.rem.length - 1]?.list);
    if (!l) return;
    if (S.lists.length <= 1) { toast('You need at least one list'); return; }
    const n = S.reminders.filter(r => r.listId === l.id).length;
    actionSheet(`Delete “${l.name}”${n ? ` and its ${n} reminder${n === 1 ? '' : 's'}` : ''}?`, [{
      label: 'Delete List', cls: 'red', fn: () => {
        const undo = snapshot();
        S.lists = S.lists.filter(x => x !== l);
        S.reminders = S.reminders.filter(r => r.listId !== l.id);
        normalize(S);
        if (ui.rem.length && ui.rem[ui.rem.length - 1].list === l.id) ui.rem.pop();
        save(); render(); toast('List deleted', undo);
      },
    }]);
  },
  listMenu() {
    const top = ui.rem[ui.rem.length - 1];
    const items = [];
    if (top.list !== 'done') items.push({ label: ui.showDone ? 'Hide Completed' : 'Show Completed', fn: () => { ui.showDone = !ui.showDone; render(); } });
    if (listById(top.list)) {
      items.push({ label: 'Edit Name & Look', fn: () => A.editList({ dataset: {} }) });
      items.push({ label: 'Add List to Apple Calendar', fn: () => shareIcs(listById(top.list).name, S.reminders.filter(r => r.listId === top.list && !r.done).flatMap(icsRem)) });
      items.push({ label: 'Delete List', cls: 'red', fn: () => A.delList({ dataset: {} }) });
    }
    const doneN = S.reminders.filter(r => r.done && (top.list === 'done' || r.listId === top.list)).length;
    if (doneN) items.push({ label: `Clear ${doneN} Completed`, cls: 'red', fn: () => { const undo = snapshot(); S.reminders = S.reminders.filter(r => !(r.done && (top.list === 'done' || r.listId === top.list))); save(); render(); toast('Cleared', undo); } });
    actionSheet('', items);
  },
  newRem() { newRem(); },
  toggleRem(el) { toggleRem(el.dataset.id); },
  openRem(el) {
    const r = remById(el.dataset.id);
    if (!r) return;
    if (SH) sheetCommit();
    remSheet(r, false);
  },
  flagRem(el) { const r = remById(el.dataset.id); if (r) { r.flagged = !r.flagged; save(); render(); } },
  delRem(el) { delRem(el.dataset.id); },
  remDateTg(el) { const d = SH.d; if (el.checked) d.due = d.due || todayStr(); else { d.due = null; d.time = null; d.repeat = 'none'; } rerenderSheet(); },
  remTimeTg(el) { const d = SH.d; if (el.checked) { d.time = d.time || `${pad(Math.min(new Date().getHours() + 1, 23))}:00`; d.due = d.due || todayStr(); } else d.time = null; rerenderSheet(); },
  subTg(el) { const s = SH.d.subtasks[+el.dataset.i]; s.done = !s.done; rerenderSheet(); },
  subDel(el) { SH.d.subtasks.splice(+el.dataset.i, 1); rerenderSheet(); },
  remNote() {
    const o = SH, r = sheetCommit();
    if (!r) { toast('Give the reminder a title first'); return; }
    if (r.noteId && noteById(r.noteId)) { goNote(r.noteId); return; }
    const n = { id: uid(), folderId: S.settings.defFolder, html: `<div>${esc(r.title)}</div><div><br></div>`, pinned: false, created: Date.now(), updated: Date.now() };
    S.notes.push(n);
    r.noteId = n.id;
    o.d.noteId = n.id;
    save();
    goNote(n.id, true);
  },
  remCal() { const r = sheetCommit(); if (r && r.due) goCal(r.due, 'month'); },
  remIcs() { const r = sheetCommit(); if (r) shareIcs(r.title, icsRem(r)); },
  remDel() { const id = SH.r.id; closeSheet(); delRem(id); },
  // notes
  openFolder(el) { ui.notes.push({ folder: el.dataset.id }); ui.noteQ = ''; render(); },
  noteTag(el) { ui.notes.push({ folder: 'all' }); ui.noteQ = '#' + el.dataset.id; render(); },
  newFolder() { promptSheet('New Folder', '', 'Folder name', v => { S.folders.push({ id: uid(), name: v }); save(); }); },
  renameFolder(el) { const f = folderById(el.dataset.id); if (f) promptSheet('Rename Folder', f.name, 'Folder name', v => { f.name = v; save(); }); },
  delFolder(el) {
    const f = folderById(el.dataset.id);
    if (!f) return;
    if (S.folders.length <= 1) { toast('You need at least one folder'); return; }
    const n = notesIn(f.id).length;
    actionSheet(`Delete “${f.name}”?${n ? ` Its ${n} note${n === 1 ? '' : 's'} will go to Recently Deleted.` : ''}`, [{
      label: 'Delete Folder', cls: 'red', fn: () => {
        const undo = snapshot();
        S.notes.forEach(x => { if (x.folderId === f.id && !x.deleted) { x.deleted = Date.now(); x.folderId = null; } });
        S.folders = S.folders.filter(x => x !== f);
        normalize(S);
        S.notes.forEach(x => { if (!x.folderId) x.folderId = S.settings.defFolder; });
        save(); render(); toast('Folder deleted', undo);
      },
    }]);
  },
  openNote(el) { const n = noteById(el.dataset.id); if (!n) return; if (ui.tab !== 'notes') { goNote(n.id); return; } ui.notes.push({ note: n.id }); render(); },
  newNote() { newNote(); },
  pinNote(el) { const n = noteById(el.dataset.id); if (n) { n.pinned = !n.pinned; save(); render(); } },
  delNote(el) { delNote(el.dataset.id); const top = ui.notes[ui.notes.length - 1]; if (top && top.note === el.dataset.id) ui.notes.pop(); render(); },
  restoreNote(el) {
    const n = noteById(el.dataset.id);
    if (!n) return;
    n.deleted = null;
    if (!folderById(n.folderId)) n.folderId = S.settings.defFolder;
    save();
    toast(`Recovered to ${folderLabel(n.folderId)}`);
    const top = ui.notes[ui.notes.length - 1];
    if (top && top.note === n.id) ui.notes = [{ folder: n.folderId }, { note: n.id }];
    render();
  },
  purgeNote(el) {
    actionSheet('This note will be deleted forever.', [{ label: 'Delete Note', cls: 'red', fn: () => { S.notes = S.notes.filter(n => n.id !== el.dataset.id); save(); render(); } }]);
  },
  emptyTrash() {
    const n = notesIn('trash').length;
    actionSheet(`Delete ${n} note${n === 1 ? '' : 's'} forever? This can't be undone.`, [{ label: 'Delete All', cls: 'red', fn: () => { S.notes = S.notes.filter(x => !x.deleted); save(); render(); } }]);
  },
  noteMenu() {
    const n = curNote();
    if (!n) return;
    actionSheet('', [
      { label: n.pinned ? 'Unpin Note' : 'Pin Note', fn: () => { n.pinned = !n.pinned; save(); render(); } },
      { label: 'Move to Folder…', fn: () => actionSheet('Move to', S.folders.map(f => ({ label: f.name + (f.id === n.folderId ? ' ✓' : ''), fn: () => { n.folderId = f.id; ui.notes[0] = { folder: f.id }; save(); toast(`Moved to ${f.name}`); render(); } }))) },
      { label: 'Make an Event from This Note', fn: noteToEvent },
      { label: 'Send Checklist to Reminders', fn: noteToRem },
      { label: 'Delete Note', cls: 'red', fn: () => { delNote(n.id); ui.notes.pop(); render(); } },
    ]);
  },
  async shareNote() {
    flushEditor();
    const n = curNote();
    if (!n) return;
    const text = noteText(n).replace(/\n{3,}/g, '\n\n').trim();
    if (navigator.share) { try { await navigator.share({ title: noteTitle(n), text }); } catch (e) { } return; }
    try { await navigator.clipboard.writeText(text); toast('Copied to clipboard'); } catch (e) { toast('Could not share'); }
  },
  fmt(el) {
    const v = el.dataset.v, ed = $('#ed');
    if (!ed) return;
    if (v === 'img') { $('#imgIn').click(); return; }
    if (v === 'torem') { noteToRem(); return; }
    if (v === 'toevent') { noteToEvent(); return; }
    if (document.activeElement !== ed) { ed.focus(); restoreRange(); }
    if (v === 'h1') exec('formatBlock', '<h1>');
    else if (v === 'h2') exec('formatBlock', '<h2>');
    else if (v === 'body') exec('formatBlock', '<div>');
    else if (v === 'ul') { const u = selClosest('ul'); if (u && u.classList.contains('checklist')) u.classList.remove('checklist'); else exec('insertUnorderedList'); }
    else if (v === 'ol') exec('insertOrderedList');
    else if (v === 'check') {
      const u = selClosest('ul');
      if (u && u.classList.contains('checklist')) exec('insertUnorderedList');
      else if (u) u.classList.add('checklist');
      else { exec('insertUnorderedList'); const u2 = selClosest('ul'); if (u2) u2.classList.add('checklist'); }
    } else exec(v);
    edInput();
  },
  // calendar
  selDay(el) {
    const d = el.dataset.d;
    if (ui.cal.view === 'month' && ui.cal.sel === d && !el.dataset.stay) { ui.cal.view = 'day'; }
    ui.cal.sel = d;
    ui.cal.month = d.slice(0, 7);
    render();
  },
  calPrev() { calShift(-1, ui.cal.view === 'day' ? 'day' : 'month'); },
  calNext() { calShift(1, ui.cal.view === 'day' ? 'day' : 'month'); },
  calToday() { ui.cal.sel = todayStr(); ui.cal.month = ui.cal.sel.slice(0, 7); render(); const c = $('#main .content'); if (c && ui.cal.view !== 'month') { c.dataset.key = ''; firstScroll(c); } },
  calView(el) { ui.cal.view = el.dataset.v; render(); },
  newEvent(el) { newEvent(el.dataset.d || (ui.tab === 'calendar' ? ui.cal.sel : todayStr())); },
  openEvent(el) {
    const ev = evById(el.dataset.id);
    if (!ev) return;
    if (SH) sheetCommit();
    eventSheet(ev, false, el.dataset.occ || null);
  },
  tlTap(el, e) {
    const y = e.clientY - el.getBoundingClientRect().top;
    const half = Math.max(0, Math.min(47, Math.floor(y / 28)));
    newEvent(el.dataset.d, `${pad(Math.floor(half / 2))}:${half % 2 ? '30' : '00'}`);
  },
  evNote() {
    const o = SH, ev = sheetCommit();
    if (!ev) return;
    if (ev.noteId && noteById(ev.noteId)) { goNote(ev.noteId); return; }
    const when = ev.allDay ? fmtLong(ev.start.slice(0, 10)) : `${fmtLong(ev.start.slice(0, 10))}, ${fmtTime(ev.start.slice(11, 16))}`;
    const n = { id: uid(), folderId: S.settings.defFolder, pinned: false, created: Date.now(), updated: Date.now(),
      html: `<div>${esc(ev.title)}</div><div>${esc(when)}${ev.location ? ' · ' + esc(ev.location) : ''}</div><div><br></div><h2>Agenda</h2><ul><li><br></li></ul><h2>Notes</h2><div><br></div><h2>Action items</h2><ul class="checklist"><li><br></li></ul>` };
    S.notes.push(n);
    ev.noteId = n.id;
    o.d.noteId = n.id;
    save();
    goNote(n.id, true);
  },
  evRem() {
    const ev = sheetCommit();
    if (!ev) return;
    remSheet(mkRem({ title: ev.title, due: ev.start.slice(0, 10), time: ev.allDay ? null : null, eventId: ev.id, noteId: ev.noteId || null }), true);
  },
  evIcs() { const ev = sheetCommit(); if (ev) shareIcs(ev.title, icsEvent(ev)); },
  evDel() {
    const o = SH, ev = o.ev;
    const kill = () => { const undo = snapshot(); S.events = S.events.filter(x => x !== ev); S.reminders.forEach(r => { if (r.eventId === ev.id) r.eventId = null; }); closeSheet(); save(); render(); toast('Event deleted', undo); };
    if (ev.repeat && ev.repeat !== 'none' && o.occ) {
      actionSheet('This is a repeating event.', [
        { label: 'Delete This Event Only', cls: 'red', fn: () => { const undo = snapshot(); ev.exdates = [...(ev.exdates || []), o.occ]; closeSheet(); save(); render(); toast('Event deleted', undo); } },
        { label: 'Delete All Future Events', cls: 'red', fn: () => { const undo = snapshot(); if (o.occ <= ev.start.slice(0, 10)) { S.events = S.events.filter(x => x !== ev); } else { ev.repeatUntil = ymd(addDays(pYMD(o.occ), -1)); } closeSheet(); save(); render(); toast('Events deleted', undo); } },
      ]);
    } else actionSheet('Delete this event?', [{ label: 'Delete Event', cls: 'red', fn: kill }]);
  },
  // editors & settings
  pickColor(el) { SH.d.color = el.dataset.v; rerenderSheet(); },
  pickIcon(el) { SH.d.icon = el.dataset.v; rerenderSheet(); },
  setTheme(el) { S.settings.theme = el.dataset.v; applyTheme(); save(); rerenderSheet(); render(); },
  calVis(el) { const c = calById(el.dataset.id); if (c) { c.visible = el.checked; save(); render(); } },
  editCal(el) { const c = calById(el.dataset.id); if (c) listSheet(c, false, 'cal', settingsSheet); },
  newCal() { listSheet({ id: uid(), name: '', color: 'purple', visible: true }, true, 'cal', settingsSheet); },
  delCal(el) {
    const c = calById(el.dataset.id);
    if (!c || S.calendars.length <= 1) return;
    const n = S.events.filter(e => e.calId === c.id).length;
    actionSheet(`Delete “${c.name}”${n ? ` and its ${n} event${n === 1 ? '' : 's'}` : ''}?`, [{
      label: 'Delete Calendar', cls: 'red', fn: () => {
        const undo = snapshot();
        S.calendars = S.calendars.filter(x => x !== c);
        S.events = S.events.filter(e => e.calId !== c.id);
        normalize(S); closeSheet(); save(); render(); toast('Calendar deleted', undo);
        setTimeout(settingsSheet, 340);
      },
    }]);
  },
  notifPerm() {
    if (!('Notification' in window)) { toast(isIOS && !standalone ? 'Add Trio to your Home Screen first' : 'Notifications not supported here'); return; }
    Notification.requestPermission().then(p => toast(p === 'granted' ? 'Notifications on' : 'Notifications are off'));
  },
  icsAll() { shareIcs('Trio', [...S.events.flatMap(icsEvent), ...S.reminders.filter(r => !r.done && r.due).flatMap(icsRem)]); },
  exportBak() { flushEditor(); downloadFile(`trio-backup-${todayStr()}.json`, JSON.stringify(S), 'application/json'); toast('Backup saved'); },
  importBak() { $('#bakIn').click(); },
  eraseAll() {
    actionSheet('Erase every reminder, note and event on this device?', [{ label: 'Erase All Data', cls: 'red', fn: () => { S = normalize(seed(false)); closeSheet(); ui.rem = []; ui.notes = []; save(); applyTheme(); render(); toast('All data erased'); } }]);
  },
  // shell
  sheetCancel() { if (SH && SH.kind === 'settings') { sheetDone(); return; } closeSheet(); render(); },
  sheetDone,
  asPick(el) { const it = AS && AS[+el.dataset.i]; asClose(); if (it) it.fn(); },
  asClose,
  undo() { const u = UNDO; UNDO = null; $('#toast').classList.remove('on'); if (u) u(); },
};

// ---------------------------------------------------------------- event wiring
function closeSwipes(except) { $$('.sw.open').forEach(r => { if (r !== except) { r.classList.remove('open'); const f = $('.swf', r); if (f) f.style.transform = ''; } }); }
document.addEventListener('click', e => {
  // checklist ticks inside the note editor
  const li = e.target.closest && e.target.closest('#ed ul.checklist > li');
  if (li && li.isContentEditable) {
    const r = li.getBoundingClientRect();
    if (e.clientX - r.left < 30) {
      e.preventDefault();
      li.classList.toggle('checked');
      edLast = null;
      flushEditor();
      const n = curNote();
      const nl = $('#nlinks');
      if (n && nl) nl.outerHTML = linksHTML(n);
      return;
    }
  }
  const open = $('.sw.open');
  if (open && !e.target.closest('.swa')) { closeSwipes(); if (e.target.closest('.sw')) { e.preventDefault(); return; } }
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = A[el.dataset.act];
  if (fn) { if (el.closest('.swa')) closeSwipes(); fn(el, e); }
});
// keep the text selection when tapping the note toolbar
document.addEventListener('mousedown', e => { if (e.target.closest('.tb')) e.preventDefault(); });
document.addEventListener('selectionchange', () => {
  const ed = $('#ed'), s = getSelection();
  if (ed && s.rangeCount && ed.contains(s.anchorNode)) edRange = s.getRangeAt(0).cloneRange();
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'ed') { edInput(); return; }
  if (t.id === 'q') { ui.q = t.value; $('#results').innerHTML = searchHTML(ui.q); $('#dash').hidden = !!ui.q.trim(); return; }
  if (t.id === 'nq') { ui.noteQ = t.value; const top = ui.notes[ui.notes.length - 1]; $('#nlist').innerHTML = noteListHTML(top.folder); return; }
  if (t.id === 'qa') { qaHint(); return; }
  if (SH && t.dataset && t.dataset.bind) { bind(t, false); return; }
  if (SH && t.dataset && t.dataset.sub != null) SH.d.subtasks[+t.dataset.sub].title = t.value;
});
document.addEventListener('change', e => { const t = e.target; if (SH && t.dataset && t.dataset.bind) bind(t, true); });
function bind(t, isChange) {
  const k = t.dataset.bind;
  let v = t.type === 'checkbox' ? t.checked : t.value;
  if (t.dataset.num != null) v = +v;
  SH.d[k] = v;
  if (SH.onBind) SH.onBind(k, isChange);
  if (isChange && t.dataset.re != null) rerenderSheet();
}
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if ($('#asheet.open')) asClose(); else if (SH) A.sheetCancel(); return; }
  if (e.key !== 'Enter' || e.isComposing) return;
  const t = e.target;
  if (t.id === 'qa') { e.preventDefault(); A.qaAdd(); }
  else if (t.classList && t.classList.contains('newrem')) { e.preventDefault(); inlineAdd(t, true); }
  else if (t.id === 'subNew') {
    e.preventDefault();
    if (t.value.trim()) { SH.d.subtasks = [...(SH.d.subtasks || []), { id: uid(), title: t.value.trim(), done: false }]; rerenderSheet(); const n = $('#subNew'); if (n) n.focus(); }
  } else if (SH && SH.kind === 'prompt' && t.dataset.bind) { e.preventDefault(); sheetDone(); }
  else if (t.matches && t.matches('#sheet input.f')) { e.preventDefault(); t.blur(); }
  else if (t.id === 'q' || t.id === 'nq') t.blur();
});
document.addEventListener('focusout', e => {
  const t = e.target;
  if (t.classList && t.classList.contains('newrem') && t.value.trim()) inlineAdd(t, false);
  if (t.id === 'ed') flushEditor();
});
document.addEventListener('paste', e => {
  if (!e.target.closest || !e.target.closest('#ed')) return;
  e.preventDefault();
  const f = [...(e.clipboardData?.files || [])].find(x => x.type.startsWith('image/'));
  if (f) { readImage(f).then(insertImg).catch(() => toast("Couldn't paste that image")); return; }
  const text = e.clipboardData.getData('text/plain');
  if (text) exec('insertText', text);
});
$('#imgIn').addEventListener('change', async e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try { insertImg(await readImage(f)); } catch (err) { toast("Couldn't add that photo"); }
});
$('#bakIn').addEventListener('change', async e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    if (!data || !Array.isArray(data.reminders) || !Array.isArray(data.notes) || !Array.isArray(data.events)) throw new Error('bad');
    actionSheet(`Replace everything with this backup? (${data.reminders.length} reminders, ${data.notes.length} notes, ${data.events.length} events)`, [{
      label: 'Restore Backup', cls: 'red', fn: () => { const undo = snapshot(); S = normalize(data); closeSheet(); ui.rem = []; ui.notes = []; save(); applyTheme(); render(); toast('Backup restored', undo); },
    }]);
  } catch (err) { toast("That file isn't a Trio backup"); }
});

// swipe-to-reveal on rows
let sw = null;
document.addEventListener('touchstart', e => {
  const f = e.target.closest && e.target.closest('.swf');
  if (f) { const t = e.touches[0]; sw = { f, row: f.parentElement, x: t.clientX, y: t.clientY, dx: 0, w: f.previousElementSibling.offsetWidth, open: f.parentElement.classList.contains('open'), dir: null }; }
  const g = e.target.closest && e.target.closest('.cswipe');
  cs = g ? { x: e.touches[0].clientX, y: e.touches[0].clientY, step: g.dataset.step, t: Date.now() } : null;
}, { passive: true });
document.addEventListener('touchmove', e => {
  if (!sw) return;
  const t = e.touches[0], dx = t.clientX - sw.x, dy = t.clientY - sw.y;
  if (!sw.dir && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) sw.dir = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v';
  if (sw.dir !== 'h') return;
  const x = Math.min(0, Math.max(-sw.w - 40, (sw.open ? -sw.w : 0) + dx));
  sw.f.style.transition = 'none';
  sw.f.style.transform = `translateX(${x}px)`;
  sw.dx = x;
}, { passive: true });
let cs = null;
document.addEventListener('touchend', e => {
  if (sw) {
    if (sw.dir === 'h') {
      const open = sw.dx < -sw.w / 2;
      sw.f.style.transition = '';
      sw.f.style.transform = open ? `translateX(${-sw.w}px)` : '';
      sw.row.classList.toggle('open', open);
      if (open) closeSwipes(sw.row);
    }
    sw = null;
  }
  if (cs) {
    const t = e.changedTouches[0], dx = t.clientX - cs.x, dy = t.clientY - cs.y;
    const step = cs.step; cs = null;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.6) calShift(dx < 0 ? 1 : -1, step);
  }
});

// ---------------------------------------------------------------- alerts while open
let lastTick = Date.now();
function notify(title, body) {
  toast(`🔔 ${title}${body ? ' · ' + body : ''}`);
  if ('Notification' in window && Notification.permission === 'granted' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.ready.then(reg => reg.showNotification(title, { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' })).catch(() => { });
  }
}
function tick() {
  if (!S) return;
  const now = Date.now();
  S.reminders.forEach(r => {
    if (r.done || !r.due || !r.time) return;
    const t = toDT(r.due, r.time).getTime();
    if (t > lastTick && t <= now) notify(r.title, 'Reminder');
  });
  eventsBetween(new Date(lastTick - 864e5), new Date(now + 2 * 864e5)).forEach(o => {
    if (o.ev.alert === '' || o.ev.alert == null) return;
    const t = o.start.getTime() - (+o.ev.alert) * 6e4;
    if (t > lastTick && t <= now) notify(o.ev.title, o.ev.allDay ? 'Today' : fmtTime(hm(o.start)));
  });
  lastTick = now;
}

// ---------------------------------------------------------------- start
function buildTabbar() {
  const d = new Date().getDate();
  const calIcon = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M16 3v4M8 3v4"/><text x="12" y="18.2" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor" stroke="none" font-family="-apple-system,Segoe UI,sans-serif">${d}</text></svg>`;
  $('.tabbar').innerHTML = [['today', 'Today', ic('sun')], ['reminders', 'Reminders', ic('remTab')], ['notes', 'Notes', ic('note')], ['calendar', 'Calendar', calIcon]]
    .map(([k, l, i]) => `<button class="tab" data-act="tab" data-tab="${k}">${i}<span>${l}</span></button>`).join('');
}
(async function init() {
  await DB.open();
  let raw = await DB.get('state');
  if (!raw) { try { raw = localStorage.getItem('trio-state'); } catch (e) { } }
  try { S = raw ? JSON.parse(raw) : null; } catch (e) { S = null; }
  if (!S) S = seed(true);
  normalize(S);
  purgeTrash();
  applyTheme();
  buildTabbar();
  render();
  save();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
  setInterval(tick, 20000);
  let lastDay = todayStr();
  setInterval(() => { if (todayStr() !== lastDay) { lastDay = todayStr(); buildTabbar(); } safeRender(); }, 60000);
})();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { flushEditor(); persist(); } else { tick(); safeRender(); } });
window.addEventListener('pagehide', () => { flushEditor(); persist(); });
