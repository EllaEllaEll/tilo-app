import * as db from './db.js';
import {esc} from './views.js';
import {NUTR, total, describe, fmt, targetFor, plantShare, num, makeEntry, nutrient} from './calc.js';
import {RULES, parseAI, isDay} from './validate.js';
const MEALS = ['Сніданок','Обід','Вечеря','Перекус'];
const LABEL = {kcal:'Ккал', p:'Білки, г', f:'Жири, г', c:'Вуглеводи, г', fib:'Клітковина, г', veg:'Овочі та фрукти, г'};
const STATES = {asis:'як є', raw:'сирий', cooked:'готовий'};
const GROUPS = {unknown:'невідомо', veg:'овочі, фрукти, ягоди', mixed:'складна страва (вказати частку)', excluded:'не зараховується: сир, олія, горіхи, насіння, крупи, крохмалисті коренеплоди, інше'};
const today = () => new Date().toLocaleDateString('sv');
let day = today(), form = null, data = {products: [], diary: []};
export const busy = () => !!form;
export const reset = () => form = null;
export const setDay = v => { if (isDay(v)) { day = v; form = null; } };
export const filter = q => document.querySelectorAll('[data-q]').forEach(b => b.hidden = !b.dataset.q.includes(q.toLowerCase()));

const btn = (act, text, extra = '', cls = '') => `<button class="${cls}" data-food="${act}" ${extra}>${text}</button>`;
const field = (id, label, value, type = 'text') => `<label>${label}<input id="${id}" type="${type}" ${type === 'text' ? '' : 'step="60"'} value="${esc(value)}"></label>`;
const decimal = (id, label, v) => `<label>${label}<input id="${id}" inputmode="decimal" value="${esc(v)}"></label>`;
const select = (id, label, options, v) => `<label>${label}<select id="${id}">${Object.entries(options).map(([k, t]) => `<option value="${k}" ${String(v) === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
const line = e => `${fmt(nutrient(e, 'kcal'), 'kcal')} ккал · Б ${fmt(nutrient(e, 'p'))} · Ж ${fmt(nutrient(e, 'f'))} · В ${fmt(nutrient(e, 'c'))} · Кл ${fmt(nutrient(e, 'fib'))}`;

function summary(list, target) {
  return [...NUTR, 'veg'].map(k => {
    const goal = target[k], {sum, value, note} = describe(list, k, goal);
    const head = k === 'kcal' ? `<svg class="ring" viewBox="0 0 120 120" role="img" aria-label="Калорії"><circle cx="60" cy="60" r="52"/><circle class="v" cx="60" cy="60" r="52" transform="rotate(-90 60 60)" stroke-dasharray="${goal ? Math.min((sum || 0) / goal, 1) * 326.7 : 0} 327"/><text x="60" y="68">${value}</text></svg>` : '';
    return `${head}<p>${LABEL[k]}: <b>${value}</b> / ${goal ?? 'норму не задано'}</p><p class="mute">${note}</p>${k !== 'kcal' && goal ? `<progress class="bar-${k}" max="${goal}" value="${sum || 0}" aria-label="${LABEL[k]}"></progress>` : ''}`;
  }).join('');
}

function picker() {
  const recent = [...data.diary].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map(e => e.productId);
  const rank = p => { const i = recent.indexOf(p.id); return i < 0 ? 1e9 : i; };
  const list = [...data.products].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, 'uk'));
  return `<input id="search" placeholder="Пошук продукту" aria-label="Пошук продукту">${list.map(p => btn('pick', `${esc(p.name)} <span class="mute">${esc(p.brand)} · ${STATES[p.state]}${recent.includes(p.id) ? ' · нещодавній' : ''}</span>`, `data-id="${esc(p.id)}" data-q="${esc((p.name + ' ' + p.brand).toLowerCase())}"`, 'item')).join('') || '<p class="mute">База порожня. Створи продукт у розділі «Продукти».</p>'}`;
}

function prompt_(text) {
  return `Порахуй їжу. Опис: ${text || '(дивись фото етикетки)'}
Поверни лише JSON: {"items":[{"name":"","brand":"","state":"raw|cooked|asis","grams":їстівна вага або null,"per100":{"kcal":,"p":,"f":,"c":,"fib":},"group":"veg|excluded|mixed|unknown","plant":відсоток для mixed або null,"source":""}],"questions":[]}
Правила: пріоритет джерел: етикетка, моя картка, бренд, USDA. Невідомий показник — null, не 0. Нічого не вигадуй. Якщо бракує ваги чи стану — до 3 питань у questions (тоді items може бути порожнім). veg — лише овочі, зелень, фрукти, ягоди; сир, олія, горіхи, насіння, крупи, крохмалисті коренеплоди — excluded.
Мої картки (на 100 г): ${JSON.stringify(data.products.slice(0, 40).map(({name, brand, state, per100}) => ({name, brand, state, per100})))}`;
}

function formView() {
  const f = form, cancel = btn('cancel', 'Скасувати');
  if (f.type === 'add') return `<h2>${MEALS[f.meal]}: додати</h2>${f.product ? `<p>${esc(f.product.name)}</p>${decimal('grams', 'Їстівна вага, г', f.product.portion)}${field('time', 'Час', new Date().toTimeString().slice(0, 5), 'time')}<div class="row">${btn('add', 'Додати', '', 'primary')}${cancel}</div>` : picker() + cancel}`;
  if (f.type === 'edit') { const e = f.entry; return `<h2>${esc(e.name)}</h2>${decimal('grams', 'Їстівна вага, г', e.grams)}${field('time', 'Час', e.time, 'time')}${select('meal', 'Прийом', {...MEALS}, e.meal)}<p class="mute">Джерело: ${esc(e.source) || 'не вказано'}</p><div class="row">${btn('edit', 'Зберегти', '', 'primary')}${btn('delete', 'Видалити')}${cancel}</div>`; }
  if (f.type === 'product') { const p = f.product; return `<h2>Картка продукту</h2>${field('name', 'Назва', p.name)}${field('brand', 'Бренд', p.brand)}${NUTR.map(k => decimal(k, `${LABEL[k]} на 100 г`, p.per100?.[k])).join('')}${select('state', 'Вага', STATES, p.state)}${field('source', 'Джерело даних', p.source)}${decimal('portion', 'Стандартна порція, г', p.portion)}${select('group', 'Група', GROUPS, p.group || 'unknown')}${decimal('plant', 'Частка овочів і фруктів, % (для складної страви)', p.plant)}<div class="row">${btn('product', 'Зберегти', '', 'primary')}${p.id ? btn('delete', 'Видалити') : ''}${cancel}</div>`; }
  if (f.result && !f.result.items.length) return `<h2>Потрібні уточнення</h2>${f.result.questions.map(q => `<p>❓ ${esc(q)}</p>`).join('')}<p class="mute">Відповідай у тому самому чаті й встав нову відповідь.</p><div class="row">${btn('back', 'Назад до відповіді', '', 'primary')}${cancel}</div>`;
  if (!f.result) return `<h2>Через ШІ-чат</h2><p class="mute">Застосунок не підключений до ШІ: скопіюй запит, встав в окремий чат (фото етикетки додай там), поверни відповідь сюди.</p><label>Що зʼїдено<textarea id="text">${esc(f.text)}</textarea></label>${btn('copy', 'Скопіювати запит')}<label>Відповідь JSON<textarea id="json">${esc(f.json)}</textarea></label><div class="row">${btn('check', 'Перевірити', '', 'primary')}${cancel}</div>`;
  return `<h2>Перевір перед записом</h2>${f.result.questions.map(q => `<p>❓ ${esc(q)}</p>`).join('')}${f.result.items.map((x, i) => `<p><b>${esc(x.name)}</b> ${esc(x.brand)} · ${STATES[x.state]}</p><p class="mute">На 100 г: ${NUTR.map(k => `${LABEL[k]} ${fmt(x.per100[k], k)}`).join(' · ')}<br>Група: ${x.group === 'excluded' ? 'не зараховується' : GROUPS[x.group]}${x.group === 'mixed' ? ` (${x.plant ?? '?'}%)` : ''} · ${esc(x.source)}</p>${decimal('g' + i, 'Вага, г (порожньо — не додавати в щоденник)', x.grams)}`).join('')}${select('meal', 'Прийом', {...MEALS}, f.meal)}${field('time', 'Час', new Date().toTimeString().slice(0, 5), 'time')}<label><input type="checkbox" id="keep"> Зберегти картки в базу продуктів</label><div class="row">${btn('commit', 'Підтвердити', '', 'primary')}${btn('back', 'Назад')}${cancel}</div>`;
}

export function view(ctx) {
  data = ctx;
  const seg = `<div class="seg">${['Щоденник','Звіти','Рецепти','Продукти'].map((t, i) => `<button data-sub="${i}" class="${i === ctx.sub ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  if (ctx.sub === 1 || ctx.sub === 2) return seg + '<section class="card"><p class="mute">Додамо на наступному етапі.</p></section>';
  if (form) return seg + `<section class="card">${formView()}</section>`;
  if (ctx.sub === 3) return seg + `<section class="card">${btn('new', '+ Новий продукт', '', 'primary')}${picker().replaceAll('data-food="pick"', 'data-food="open"')}</section>`;
  const list = ctx.diary.filter(e => e.date === day);
  return seg + `<div class="date">${btn('prev', '‹', 'aria-label="Попередній день"')}<input type="date" data-day value="${esc(day)}" aria-label="Дата">${btn('next', '›', 'aria-label="Наступний день"')}${btn('today', 'Сьогодні')}</div>
  <section class="card">${summary(list, targetFor(ctx.targets, day))}</section>${btn('ai', 'Через ШІ-чат', '', 'item')}
  ${MEALS.map((m, i) => { const items = list.filter(e => e.meal === i).sort((a, b) => a.time.localeCompare(b.time));
    return `<section class="card"><h2>${m}</h2>${items.map(e => btn('item', `${esc(e.time)} <b>${esc(e.name)}</b> · ${esc(e.grams)} г<br><span class="mute">${line(e)}</span>`, `data-id="${esc(e.id)}"`, 'item')).join('')}
    ${items.length ? `<p class="mute">Разом: ${NUTR.map(k => { const t = total(items, k); return `${LABEL[k]} ${t.missing && t.sum !== null ? '≥ ' : ''}${fmt(t.sum, k)}`; }).join(' · ')}</p>` : ''}${btn('start', '+ Додати', `data-meal="${i}"`)}</section>`; }).join('')}<p class="mute">≥ — неповні дані: мінімально підтверджена кількість; — означає «невідомо».</p>`;
}

const val = id => document.getElementById(id).value.trim();
const checked = (store, r) => { RULES[store]({...r, updatedAt: ''}); return [store, r]; };
const uid = () => crypto.randomUUID();
// Повертає true, якщо дані змінено.
export async function action({food: a, id, meal}) {
  if (a === 'prev' || a === 'next') { const d = new Date(day); d.setUTCDate(d.getUTCDate() + (a === 'next' ? 1 : -1)); day = d.toISOString().slice(0, 10); }
  else if (a === 'today') day = today();
  else if (a === 'start') form = {type: 'add', meal: +meal};
  else if (a === 'pick') form.product = data.products.find(p => p.id === id);
  else if (a === 'item') form = {type: 'edit', entry: data.diary.find(e => e.id === id)};
  else if (a === 'new') form = {type: 'product', product: {state: 'asis'}};
  else if (a === 'open') form = {type: 'product', product: data.products.find(p => p.id === id)};
  else if (a === 'ai') form = {type: 'ai', meal: 0};
  else if (a === 'cancel') form = null;
  else if (a === 'copy') { form.text = val('text'); form.json = document.getElementById('json').value; await navigator.clipboard.writeText(prompt_(form.text)); alert('Запит скопійовано'); return false; }
  else if (a === 'check') { form.text = document.getElementById('text').value; form.json = document.getElementById('json').value; form.result = parseAI(form.json); }
  else if (a === 'back') delete form.result;
  else {
    if (a === 'add') await db.save([checked('diary', makeEntry(form.product, {id: uid(), date: day, meal: form.meal, time: val('time'), grams: num(val('grams'))}))]);
    if (a === 'edit') { const patch = {grams: num(val('grams')), time: val('time'), meal: +val('meal')}; checked('diary', {...form.entry, ...patch}); await db.update('diary', form.entry.id, old => ({...old, ...patch})); }
    if (a === 'delete') { if (!confirm('Видалити?')) return false; await db.remove(form.type === 'edit' ? 'diary' : 'products', (form.entry || form.product).id); }
    if (a === 'product') {
      const group = val('group');
      const p = {id: form.product.id || uid(), name: val('name'), brand: val('brand'), state: val('state'), source: val('source'), portion: num(val('portion')), group,
        plant: plantShare(group, group === 'mixed' ? num(val('plant')) : null), per100: Object.fromEntries(NUTR.map(k => [k, num(val(k))]))};
      await db.save([checked('products', p)]);
    }
    if (a === 'commit') {
      const pairs = [], keep = document.getElementById('keep').checked;
      form.result.items.forEach((x, i) => {
        const {grams, ...card} = x, g = num(val('g' + i)), product = {...card, id: keep ? uid() : null, portion: g};
        if (keep) pairs.push(checked('products', product));
        if (g !== null) pairs.push(checked('diary', makeEntry(product, {id: uid(), date: day, meal: +val('meal'), time: val('time'), grams: g})));
      });
      if (!pairs.length) throw new Error('Вкажи вагу або познач збереження картки');
      await db.save(pairs);
    }
    form = null; return true;
  }
  return false;
}
