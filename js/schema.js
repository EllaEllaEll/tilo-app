// Єдина модель даних. Кожен запис: {id, updatedAt, ...}
export const DB_NAME = 'tilo-app';
export const DB_VERSION = 1;      // структура IndexedDB
export const SCHEMA_VERSION = 2;  // формат записів і JSON
export const STORES = ['settings','targets','products','recipes','diary','programs','schedule','workoutLogs','body','daily','mood'];
// Нова версія = новий елемент у кінці масиву; старі не змінювати.
export const DB_MIGRATIONS = [
  db => [...STORES, 'backups'].forEach(s => db.createObjectStore(s, {keyPath: 'id'}))
];
// Міграції JSON: ключ N перетворює дані з версії N у N+1.
export const DATA_MIGRATIONS = {
  // v1 → v2: зʼявився формат продуктів і щоденника. У копіях v1 ці розділи порожні.
  1: data => {
    if (data.products?.length || data.diary?.length) throw new Error('Копія v1 не може містити продукти чи щоденник');
    return data;
  }
};
export const LIMITS = {kcal: 10000, p: 500, f: 500, c: 1500, fib: 200, veg: 5000, steps: 100000, sleep: 24};
