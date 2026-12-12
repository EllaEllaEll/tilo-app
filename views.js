// Екрани чотирьох вкладок. Кожен отримує ctx і повертає HTML.
import {LIMITS} from './schema.js';
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const FIELDS = [['kcal','Калорії, ккал'],['p','Білки, г'],['f','Жири, г'],['c','Вуглеводи, г'],['fib','Клітковина, г'],['veg','Овочі, фрукти, ягоди, г'],['steps','Кроки'],['sleep','Сон, год']];
const empty = (title, text) => `<section class="card"><h2>${title}</h2><p class="mute">${text}</p></section>`;
const seg = (list, sub) => `<div class="seg">${list.map((x, i) => `<button data-sub="${i}" class="${i === sub ? 'on' : ''}">${x[0]}</button>`).join('')}</div>${empty(...list[sub].slice(1))}`;
export const todayCard = (diary, day = new Date().toLocaleDateString('sv')) => {
  const n = diary.filter(e => e.date === day).length;
  return n ? empty('Їжа за сьогодні', `Записів у щоденнику: ${n}. Деталі — у вкладці «Харчування».`)
    : empty('Записів ще немає', 'Їжу вноси у вкладці «Харчування». Зведення дня додамо на етапі «Сьогодні».');
};
const later = 'Внесення записів додамо на наступному етапі.';

export const TABS = [
  {name: 'Сьогодні', icon: '◉', view: ({settings, target, stale, diary = []}) => `
    <h2>${/^[-–—\s]*$/.test(settings.name ?? '') ? 'Привіт!' : `Привіт, ${esc(settings.name)}`}</h2>
    <section class="card"><p class="mute">Норма на день</p>
      ${target.kcal != null ? `<p class="big">${esc(target.kcal)} ккал</p>` : '<p>Ще не задана</p><button class="primary" data-go="settings">Задати норми</button>'}
      ${FIELDS.slice(1).filter(([k]) => target[k] != null).map(([k, l]) => `<div class="metric m-${k}"><span>${l}</span><b>${esc(target[k])}</b></div>`).join('')}
    </section>
    ${todayCard(diary)}
    ${stale ? '<section class="card"><p>Резервної копії не було понад 7 днів.</p><button data-go="settings">Відкрити експорт</button></section>' : ''}`},
  {name: 'Тренування', icon: '◆', view: ({sub}) => seg([['План','Програми ще немає',later],['Прогрес','Даних про силу ще немає','Графіки зʼявляться після записаних тренувань.']], sub)},
  {name: 'Харчування', icon: '◒', view: ({sub}) => seg([['Щоденник','Щоденник порожній',later],['Звіти','Звітів ще немає','Потрібні записи в щоденнику.'],['Рецепти','Рецептів ще немає',later],['Продукти','База продуктів порожня',later]], sub)},
  {name: 'Тіло', icon: '◐', view: ({sub}) => seg([['Заміри і фото','Замірів ще немає',later],['Динаміка','Динаміки ще немає','Зʼявиться після кількох замірів.']], sub)}
];

export const settingsView = ({settings, target}) => `
  <section class="card"><h2>Особисте</h2>
    <label>Імʼя<input data-set="name" maxlength="100" value="${esc(settings.name)}"></label>
    <label>Тема<select data-set="theme">${[['auto','Як у системі'],['light','Світла'],['dark','Темна']].map(([v, l]) => `<option value="${v}" ${settings.theme === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label></section>
  <section class="card"><h2>Норми</h2><p class="mute">Зміни діють із сьогоднішнього дня, попередні значення зберігаються в історії.</p>
    ${FIELDS.map(([k, l]) => `<label>${l}<input type="number" inputmode="decimal" min="0" max="${LIMITS[k]}" step="any" data-target="${k}" value="${esc(target[k])}"></label>`).join('')}</section>
  <section class="card"><h2>Дані</h2><p class="mute">Файл не зашифрований. Зберігай його в приватному місці.</p>
    <div class="row"><button class="primary" data-act="export">Експортувати JSON</button><button data-act="undo">Повернути копію до імпорту</button></div>
    <label>Імпорт JSON<input type="file" accept=".json,application/json" id="file"></label>
    <div class="row" id="choice" hidden><p id="summary"></p><button data-act="merge">Обʼєднати</button><button data-act="replace">Замінити все</button></div>
    <p class="mute" id="persist"></p></section>`;
