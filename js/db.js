// Адаптер сховища. Серверну БД можна підключити, повторивши ці функції.
import {DB_NAME, DB_VERSION, DB_MIGRATIONS, STORES} from './schema.js';
let opening;
const open = () => opening ||= new Promise((ok, fail) => {
  const r = indexedDB.open(DB_NAME, DB_VERSION);
  r.onupgradeneeded = e => DB_MIGRATIONS.slice(e.oldVersion).forEach(m => m(r.result, r.transaction));
  r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); location.reload(); }; ok(r.result); };
  r.onerror = () => { opening = null; fail(r.error); };
  r.onblocked = () => fail(new Error('Закрий інші вкладки застосунку'));
});
async function tx(stores, mode, work) {
  const db = await open();
  return new Promise((ok, fail) => {
    const t = db.transaction(stores, mode), out = work(t);
    t.oncomplete = () => ok(out?.result);
    t.onabort = t.onerror = () => fail(t.error || new Error('Помилка сховища'));
  });
}
export const get = (s, id) => tx(s, 'readonly', t => t.objectStore(s).get(id));
export const all = s => tx(s, 'readonly', t => t.objectStore(s).getAll());
const stamp = v => ({...v, updatedAt: new Date().toISOString()});
// Читання й запис в одній транзакції: інша вкладка не вклиниться між ними.
export const patch = (store, make) => tx(store, 'readwrite', t => {
  const os = t.objectStore(store), r = os.getAll();
  r.onsuccess = () => os.put(stamp(make(r.result)));
});
export const dump = async () => {
  const out = {};
  await tx(STORES, 'readonly', t => STORES.forEach(s => {
    const r = t.objectStore(s).getAll();
    r.onsuccess = () => out[s] = r.result;
  }));
  return out;
};
// Копія поточного стану та імпорт: одна транзакція, все або нічого.
export const importData = (data, replace, meta) => tx([...STORES, 'backups'], 'readwrite', t => {
  const current = {};
  let left = STORES.length;
  STORES.forEach(s => {
    const r = t.objectStore(s).getAll();
    r.onsuccess = () => { current[s] = r.result; if (!--left) apply(); };
  });
  function apply() {
    t.objectStore('backups').put({id: 'last', payload: {...meta, data: current}});
    for (const s of STORES) {
      const os = t.objectStore(s);
      if (replace) os.clear();
      const old = new Map(current[s].map(x => [x.id, x.updatedAt]));
      for (const x of data[s]) if (replace || !old.has(x.id) || x.updatedAt > old.get(x.id)) os.put(x);
    }
  }
});
export const lastBackup = async () => (await get('backups', 'last'))?.payload;
export const save = pairs => tx([...new Set(pairs.map(p => p[0]))], 'readwrite', t => pairs.forEach(([s, v]) => t.objectStore(s).put(stamp(v))));
export const remove = (s, id) => tx(s, 'readwrite', t => { t.objectStore(s).delete(id); });
// Не відновлює запис, видалений в іншій вкладці.
export const update = (s, id, make) => tx(s, 'readwrite', t => {
  const os = t.objectStore(s), r = os.get(id);
  r.onsuccess = () => r.result ? os.put(stamp(make(r.result))) : t.abort();
});
