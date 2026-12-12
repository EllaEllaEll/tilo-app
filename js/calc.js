export const NUTR = ['kcal','p','f','c','fib'];
export const nutrient = (e, k) => k === 'veg' ? (e.plant == null ? null : e.grams * e.plant / 100) : (e.per100[k] == null ? null : e.per100[k] * e.grams / 100);
// Невідоме не стає нулем: sum = null, якщо немає жодного значення; missing = скільки записів без нього.
export function total(list, k) {
  const known = list.map(e => nutrient(e, k)).filter(v => v !== null);
  return {sum: known.length || !list.length ? known.reduce((a, b) => a + b, 0) : null, missing: list.length - known.length};
}
export const fmt = (v, k) => v === null ? '—' : (k === 'kcal' || k === 'veg' ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString('uk-UA', {useGrouping: false});
export const targetFor = (targets, date) => targets.filter(t => t.id <= date).sort((a, b) => a.id.localeCompare(b.id)).at(-1) || {};
export const plantShare = (group, mixed) => ({veg: 100, excluded: 0, mixed, unknown: null})[group];
export const num = s => { s = String(s).trim().replace(',', '.'); if (!s) return null; const n = Number(s); if (!Number.isFinite(n)) throw new Error('Введи число'); return n; };
export const FOOD = ['name','brand','state','source','group','plant','per100'];
// Запис щоденника зберігає власну копію харчових даних продукту.
export const makeEntry = (product, extra) => ({...Object.fromEntries(FOOD.map(k => [k, structuredClone(product[k])])), productId: product.id ?? null, ...extra});
// Неповний підсумок — лише мінімально підтверджена кількість; залишок не рахується.
export function describe(list, k, goal) {
  const {sum, missing} = total(list, k), partial = missing > 0;
  const value = partial && sum !== null ? '≥ ' + fmt(sum, k) : fmt(sum, k);
  let note = '';
  if (goal != null && sum !== null) {
    if (sum > goal) note = `${partial ? 'щонайменше ' : ''}+${fmt(sum - goal, k)} понад норму`;
    else if (!partial) note = `ще ${fmt(goal - sum, k)}`;
  }
  if (partial) note = [note, `неповні дані, записів без показника: ${missing}`].filter(Boolean).join(' · ');
  return {sum, value, note, partial};
}
