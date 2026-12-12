import * as db from './db.js';
import * as backup from './backup.js';
import {TABS, FIELDS, settingsView} from './views.js';
import * as food from './food.js';
import {inRange} from './validate.js';
const channel = 'BroadcastChannel' in self ? new BroadcastChannel('tilo:' + location.pathname) : null;
const changed = () => channel?.postMessage('changed');
TABS[2].view = food.view;
const $ = s => document.querySelector(s);
const state = {tab: 0, sub: 0, settings: {id: 'main', theme: 'auto'}, target: {}, pending: null};
const today = () => new Date().toLocaleDateString('sv');
function toast(text) {
  $('#toast').textContent = text; $('#toast').hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => $('#toast').hidden = true, 4000);
}
const current = list => list.filter(t => t.id <= today()).sort((a, b) => a.id.localeCompare(b.id)).at(-1) || {};
async function load() {
  state.settings = await db.get('settings', 'main') || {id: 'main', theme: 'auto'};
  state.targets = await db.all('targets'); state.target = current(state.targets);
  state.products = await db.all('products'); state.diary = await db.all('diary');
}
async function render() {
  const settingsOpen = state.tab === 'settings', t = TABS[state.tab];
  document.documentElement.dataset.theme = state.settings.theme;
  $('#title').textContent = settingsOpen ? 'Налаштування' : t.name;
  $('#date').textContent = new Date().toLocaleDateString('uk-UA', {weekday: 'long', day: 'numeric', month: 'long'});
  const stale = Date.now() - (Date.parse(state.settings.lastExport || state.settings.since) || Date.now()) > 7 * 864e5;
  $('#view').innerHTML = settingsOpen ? settingsView(state) : t.view({...state, stale});
  $('#nav').innerHTML = TABS.map((x, i) => `<button data-tab="${i}" class="${i === state.tab ? 'act' : ''}"><span>${x.icon}</span>${x.name}</button>`).join('');
  if (settingsOpen) $('#persist').textContent = await navigator.storage?.persisted?.() ? 'Браузер надав постійне сховище.' : 'Постійне сховище не гарантоване. Роби резервні копії.';
}
async function saveSettings(change) {
  await db.patch('settings', list => ({...(list.find(x => x.id === 'main') || {id: 'main', theme: 'auto'}), ...change}));
  await load(); changed();
}
const actions = {
  async export() {
    await backup.download(await backup.snapshot());
    await saveSettings({lastExport: new Date().toISOString()});
  },
  async undo() {
    const copy = await db.lastBackup();
    if (!copy) return toast('Копії до імпорту ще немає');
    if (!confirm('Замінити поточні записи копією, зробленою перед останнім імпортом?')) return;
    await backup.restore(copy, true); changed(); await load(); await render(); toast('Копію відновлено');
  },
  merge: () => importPending(false),
  replace: () => importPending(true)
};
async function importPending(replace) {
  if (!state.pending) return;
  if (replace && !confirm('Замінити всі записи даними з файлу?')) return;
  if (replace) {
    const copy = await backup.snapshot();
    await backup.download(copy, 'tilo-before-import').catch(() => {});
  }
  await backup.restore(state.pending, replace);
  state.pending = null; changed(); await load(); await render(); toast('Імпортовано');
}
const fail = e => { if (e.name !== 'AbortError') toast('Не вдалося: ' + (e.name === 'QuotaExceededError' ? 'на пристрої бракує місця' : e.name === 'SyntaxError' ? 'файл не є коректним JSON' : e.message)); };
if (channel) channel.onmessage = () => {
  // Не перемальовуємо, поки людина вводить значення або підтверджує імпорт.
  if (!state.pending && !food.busy() && !document.activeElement?.matches('input,select')) load().then(render).catch(fail);
};
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.food) return food.action(d).then(async saved => { if (saved) { await load(); changed(); toast('Збережено ✓'); } await render(); }).catch(fail);
  if (d.tab || d.sub || b.id === 'gear') food.reset();
  if (b.id === 'gear' || d.go) state.tab = 'settings';
  else if (d.tab) { state.tab = +d.tab; state.sub = 0; }
  else if (d.sub) state.sub = +d.sub;
  else return actions[d.act]?.().catch(fail);
  render().catch(fail);
});
document.addEventListener('input', e => { if (e.target.id === 'search') food.filter(e.target.value); });
document.addEventListener('change', async e => {
  const el = e.target;
  if (el.dataset.day !== undefined) { food.setDay(el.value); return render().catch(fail); }
  try {
    if (el.id === 'file' && el.files[0]) {
      state.pending = null; $('#choice').hidden = true;
      state.pending = backup.validate(JSON.parse(await el.files[0].text()));
      $('#summary').textContent = 'Записів у файлі: ' + Object.values(state.pending.data).flat().length;
      $('#choice').hidden = false;
    } else if (el.dataset.set) {
      await saveSettings({[el.dataset.set]: el.value.trim()});
      document.documentElement.dataset.theme = state.settings.theme; toast('Збережено ✓');
    } else if (el.dataset.target) {
      const key = el.dataset.target, value = el.value === '' ? null : Number(el.value);
      if (!el.validity.valid || !inRange(key, value)) return toast('Значення поза допустимими межами');
      await db.patch('targets', list => {
        const base = current(list), next = {id: today()};
        for (const [k] of FIELDS) next[k] = base[k] ?? null;
        next[key] = value;
        return next;
      });
      await load(); changed(); toast('Збережено ✓');
    }
  } catch (err) { fail(err); }
});
(async () => {
  await load();
  if (!state.settings.since) await saveSettings({since: new Date().toISOString()});
  await render();
  await navigator.storage?.persist?.();
  const reg = await navigator.serviceWorker?.register('sw.js');
  const notice = () => toast('Є оновлення: закрий усі вікна застосунку й відкрий знову');
  if (reg?.waiting) notice();
  reg?.addEventListener('updatefound', () => {
    const w = reg.installing;
    w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) notice(); });
  });
})().catch(fail);
